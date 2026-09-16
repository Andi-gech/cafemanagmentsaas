import { getDb } from "@/lib/mongodb";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";

export * from "./lucky-spin-types";
import {
  LuckySpinConfig,
  LuckyPrize,
  LuckySpinCode,
  PrizeClaim,
  DEFAULT_LUCKY_PRIZES,
} from "./lucky-spin-types";

function generateCode(prefix: string): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = `${prefix}-`;
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Retrieves or initializes the organization's Lucky Spin configuration
 */
export async function getLuckySpinConfig(orgId: string): Promise<LuckySpinConfig> {
  const db = await getDb();
  const col = db.collection<LuckySpinConfig>("lucky_spin_configs");

  const filter: any = {
    $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) as any }] : [])],
  };

  let config = await col.findOne(filter);
  if (!config) {
    // Look up org slug
    const org = await db.collection("organization").findOne({
      $or: [{ id: orgId }, ...(ObjectId.isValid(orgId) ? [{ _id: new ObjectId(orgId) }] : [])],
    });

    const newConfig: LuckySpinConfig = {
      organizationId: orgId,
      organizationSlug: org?.slug || "cafe",
      enabled: true,
      minSpendETB: 1500, // Default 1500 ETB
      voucherExpiryDays: 7,
      prizes: DEFAULT_LUCKY_PRIZES,
      updatedAt: new Date(),
    };

    await col.insertOne(newConfig as any);
    return newConfig;
  }

  return config;
}

/**
 * Updates Lucky Spin configuration (threshold, prizes, enabled flag)
 */
export async function updateLuckySpinConfig(
  orgId: string,
  updates: Partial<LuckySpinConfig>
): Promise<LuckySpinConfig | null> {
  const db = await getDb();
  const col = db.collection<LuckySpinConfig>("lucky_spin_configs");

  const filter: any = {
    $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) as any }] : [])],
  };

  const cleanUpdates: any = {
    ...updates,
    updatedAt: new Date(),
  };
  delete cleanUpdates._id;
  delete cleanUpdates.organizationId;

  await col.updateOne(filter, { $set: cleanUpdates }, { upsert: true });
  return getLuckySpinConfig(orgId);
}

/**
 * Issues a new single-use Lucky Spin code for a bill >= threshold
 */
export async function issueSpinCode(params: {
  organizationId: string;
  billAmountETB: number;
  orderId?: string;
  tableNumber?: string;
  issuedByStaff?: string;
}): Promise<LuckySpinCode> {
  const db = await getDb();
  const config = await getLuckySpinConfig(params.organizationId);
  if (!config.enabled) {
    throw new Error("Lucky Spin is currently disabled by the manager.");
  }

  const col = db.collection<LuckySpinCode>("lucky_spin_codes");

  let code = generateCode("SPIN");
  while (await col.findOne({ code })) {
    code = generateCode("SPIN");
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + (config.voucherExpiryDays || 7) * 24 * 60 * 60 * 1000);

  const spinCodeDoc: LuckySpinCode = {
    id: randomUUID(),
    code,
    organizationId: params.organizationId,
    organizationSlug: config.organizationSlug,
    billAmountETB: params.billAmountETB,
    orderId: params.orderId,
    tableNumber: params.tableNumber,
    issuedByStaff: params.issuedByStaff || "POS Till",
    status: "ACTIVE",
    expiresAt,
    createdAt: now,
  };

  await col.insertOne(spinCodeDoc as any);
  return spinCodeDoc;
}

/**
 * Customer spins the wheel by entering their single-use code
 */
export async function executeSpin(params: {
  slug: string;
  code: string;
  clientIp?: string;
}): Promise<{
  success: boolean;
  prize?: LuckyPrize;
  claim?: PrizeClaim;
  error?: string;
}> {
  const cleanCode = (params.code || "").trim().toUpperCase();
  if (!cleanCode) {
    return { success: false, error: "Please enter a valid Spin Code." };
  }

  const db = await getDb();

  // Find org
  const org = await db.collection("organization").findOne({
    $or: [{ slug: params.slug.toLowerCase() }],
  });
  if (!org) {
    return { success: false, error: "Restaurant not found." };
  }

  const orgId = org.id || String(org._id);
  const config = await getLuckySpinConfig(orgId);
  if (!config.enabled) {
    return { success: false, error: "Lucky Spin is currently paused for this location." };
  }

  // Find the code
  const codeCol = db.collection<LuckySpinCode>("lucky_spin_codes");
  const spinDoc = await codeCol.findOne({
    code: cleanCode,
    $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) as any }] : [])],
  });

  if (!spinDoc) {
    return { success: false, error: "Invalid Lucky Spin code. Please check the code handed by your waiter." };
  }

  if (spinDoc.status === "SPUN") {
    return { success: false, error: "This Lucky Spin code has already been used!" };
  }

  if (new Date(spinDoc.expiresAt) < new Date() || spinDoc.status === "EXPIRED") {
    return { success: false, error: "This Lucky Spin code has expired." };
  }

  // Calculate winning prize using server-side weighted random
  const activePrizes = (config.prizes || []).filter((p) => p.active && p.weight > 0);
  if (activePrizes.length === 0) {
    return { success: false, error: "No active prizes available at the moment." };
  }

  const totalWeight = activePrizes.reduce((sum, p) => sum + p.weight, 0);
  let randomVal = Math.random() * totalWeight;
  let wonPrize: LuckyPrize = activePrizes[0];

  for (const p of activePrizes) {
    if (randomVal < p.weight) {
      wonPrize = p;
      break;
    }
    randomVal -= p.weight;
  }

  // Generate Prize Claim Voucher Code
  const claimsCol = db.collection<PrizeClaim>("lucky_spin_claims");
  let claimCode = generateCode("PRIZE");
  while (await claimsCol.findOne({ claimCode })) {
    claimCode = generateCode("PRIZE");
  }

  const now = new Date();
  const claimExpiresAt = new Date(now.getTime() + (config.voucherExpiryDays || 7) * 24 * 60 * 60 * 1000);

  const prizeClaimDoc: PrizeClaim = {
    id: randomUUID(),
    claimCode,
    spinCode: cleanCode,
    organizationId: orgId,
    organizationSlug: config.organizationSlug,
    prizeId: wonPrize.id,
    prizeTitle: wonPrize.title,
    prizeTitleAm: wonPrize.titleAm,
    prizeType: wonPrize.type,
    discountPercent: wonPrize.discountPercent,
    tableNumber: spinDoc.tableNumber,
    status: "UNCLAIMED",
    expiresAt: claimExpiresAt,
    createdAt: now,
  };

  await claimsCol.insertOne(prizeClaimDoc as any);

  // Mark spin code as SPUN
  await codeCol.updateOne(
    { _id: (spinDoc as any)._id },
    {
      $set: {
        status: "SPUN",
        spunAt: now,
        wonPrizeId: wonPrize.id,
        wonPrizeTitle: wonPrize.title,
        prizeClaimCode: claimCode,
      },
    }
  );

  return {
    success: true,
    prize: wonPrize,
    claim: prizeClaimDoc,
  };
}

/**
 * Staff verifies and redeems a prize claim voucher
 */
export async function redeemPrizeClaim(params: {
  organizationId: string;
  claimCode: string;
  staffId?: string;
  staffName?: string;
}): Promise<{ success: boolean; claim?: PrizeClaim; error?: string }> {
  const cleanCode = (params.claimCode || "").trim().toUpperCase();
  if (!cleanCode) {
    return { success: false, error: "Please enter a valid Prize Claim Code." };
  }

  const db = await getDb();
  const col = db.collection<PrizeClaim>("lucky_spin_claims");

  const filter: any = {
    claimCode: cleanCode,
    $or: [{ organizationId: params.organizationId }, ...(ObjectId.isValid(params.organizationId) ? [{ organizationId: new ObjectId(params.organizationId) as any }] : [])],
  };

  const claim = await col.findOne(filter);
  if (!claim) {
    return { success: false, error: "Voucher not found or belongs to another restaurant." };
  }

  if (claim.status === "REDEEMED") {
    return {
      success: false,
      error: `This voucher was already redeemed on ${new Date(claim.redeemedAt || "").toLocaleDateString()} by ${claim.redeemedByStaffName || "staff"}.`,
    };
  }

  if (new Date(claim.expiresAt) < new Date() || claim.status === "EXPIRED") {
    return { success: false, error: "This voucher has expired." };
  }

  const now = new Date();
  await col.updateOne(
    { _id: (claim as any)._id },
    {
      $set: {
        status: "REDEEMED",
        redeemedAt: now,
        redeemedByStaffId: params.staffId,
        redeemedByStaffName: params.staffName || "Staff Member",
      },
    }
  );

  return {
    success: true,
    claim: {
      ...claim,
      status: "REDEEMED",
      redeemedAt: now,
      redeemedByStaffName: params.staffName || "Staff Member",
    },
  };
}

/**
 * Returns audit and analytics on spin codes & claims
 */
export async function getLuckySpinAudit(orgId: string): Promise<{
  totalCodesIssued: number;
  totalCodesSpun: number;
  totalPrizesClaimed: number;
  recentCodes: LuckySpinCode[];
  recentClaims: PrizeClaim[];
}> {
  const db = await getDb();
  const codeCol = db.collection<LuckySpinCode>("lucky_spin_codes");
  const claimCol = db.collection<PrizeClaim>("lucky_spin_claims");

  const filter: any = {
    $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) as any }] : [])],
  };

  const [totalCodesIssued, totalCodesSpun, totalPrizesClaimed, recentCodes, recentClaims] =
    await Promise.all([
      codeCol.countDocuments(filter),
      codeCol.countDocuments({ ...filter, status: "SPUN" }),
      claimCol.countDocuments({ ...filter, status: "REDEEMED" }),
      codeCol.find(filter).sort({ createdAt: -1 }).limit(20).toArray(),
      claimCol.find(filter).sort({ createdAt: -1 }).limit(20).toArray(),
    ]);

  return {
    totalCodesIssued,
    totalCodesSpun,
    totalPrizesClaimed,
    recentCodes,
    recentClaims,
  };
}
