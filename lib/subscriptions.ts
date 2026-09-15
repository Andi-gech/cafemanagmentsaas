import { getDb } from "@/lib/mongodb";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";

import { SUBSCRIPTION_CONFIG, PlanId } from "@/config/subscriptions";

export type PlanType = PlanId;
export type SubscriptionStatus = "active" | "expired" | "canceled" | "past_due";

export const DEFAULT_GRACE_PERIOD_DAYS = 5;

export interface EmergencyExtension {
  grantedAt: Date;
  grantedByAdminId: string;
  grantedByAdminEmail: string;
  days: number;
  reason: string;
  previousEndDate: Date;
  newEndDate: Date;
}

export interface Subscription {
  id: string;
  organizationId: string;
  userId: string;
  plan: PlanType;
  billingCycle: "monthly" | "yearly" | "none";
  status: SubscriptionStatus;
  allowedAccess: boolean; // Super admin manual override
  amount: number;
  currency: string;
  startDate: Date;
  endDate: Date;
  cancelAtPeriodEnd?: boolean;
  parentSubscriptionId?: string;
  inheritedFromOrgId?: string;
  isInherited?: boolean;
  gracePeriodDays?: number; // Configurable grace period in days
  gracePeriodEndsAt?: Date | null;
  emergencyExtension?: EmergencyExtension | null;
  createdAt: Date;
  updatedAt: Date;
}

export type BillingAccessState = "active" | "grace_period" | "expired" | "suspended" | "trial";

export interface SubscriptionBillingDetails {
  accessAllowed: boolean;
  billingState: BillingAccessState;
  isInGracePeriod: boolean;
  isEmergencyExtended: boolean;
  daysRemaining: number;
  graceDaysRemaining: number;
  gracePeriodEndsAt: Date | null;
  emergencyExtension: EmergencyExtension | null;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  organizationId: string;
  userId: string;
  userEmail?: string;
  plan: PlanType;
  billingCycle: "monthly" | "yearly" | "none";
  amount: number;
  currency: string;
  status: "paid" | "void" | "refunded";
  description: string;
  periodStart: Date;
  periodEnd: Date;
  createdAt: Date;
}

export const PLANS = SUBSCRIPTION_CONFIG.plans;

/**
 * Get subscription by organization ID
 */
export async function getSubscriptionByOrg(organizationId: string): Promise<Subscription | null> {
  const db = await getDb();
  const sub = await db.collection("subscriptions").findOne({ organizationId });
  if (!sub) return null;
  // Normalize currency — always ETB, never USD/$ from legacy data
  if (sub.currency !== "ETB") {
    await db.collection("subscriptions").updateOne({ _id: sub._id }, { $set: { currency: "ETB", updatedAt: new Date() } });
    sub.currency = "ETB";
  }
  return {
    ...sub,
    currency: "ETB",
    startDate: new Date(sub.startDate),
    endDate: new Date(sub.endDate),
    createdAt: new Date(sub.createdAt),
    updatedAt: new Date(sub.updatedAt),
  } as unknown as Subscription;
}

/**
 * Get subscription by user ID (fallback if no org selected)
 */
export async function getSubscriptionByUser(userId: string): Promise<Subscription | null> {
  const db = await getDb();
  const sub = await db.collection("subscriptions").findOne({ userId });
  if (!sub) return null;
  // Normalize currency — always ETB, never USD/$ from legacy data
  if (sub.currency !== "ETB") {
    await db.collection("subscriptions").updateOne({ _id: sub._id }, { $set: { currency: "ETB", updatedAt: new Date() } });
    sub.currency = "ETB";
  }
  return {
    ...sub,
    currency: "ETB",
    startDate: new Date(sub.startDate),
    endDate: new Date(sub.endDate),
    createdAt: new Date(sub.createdAt),
    updatedAt: new Date(sub.updatedAt),
  } as unknown as Subscription;
}

/**
 * Compute the exact operational billing state, remaining days, and grace period countdown
 */
export function getSubscriptionBillingState(sub: Subscription | null): SubscriptionBillingDetails {
  if (!sub || sub.allowedAccess === false) {
    return {
      accessAllowed: false,
      billingState: "suspended",
      isInGracePeriod: false,
      isEmergencyExtended: Boolean(sub?.emergencyExtension),
      daysRemaining: 0,
      graceDaysRemaining: 0,
      gracePeriodEndsAt: null,
      emergencyExtension: sub?.emergencyExtension || null,
    };
  }

  const now = new Date();

  // Free Tier
  if (sub.plan === "free") {
    const end = new Date(sub.endDate);
    const msDiff = end.getTime() - now.getTime();
    const daysRemaining = Math.ceil(msDiff / (1000 * 60 * 60 * 24));
    return {
      accessAllowed: sub.status === "active",
      billingState: sub.status === "active" ? "trial" : "expired",
      isInGracePeriod: false,
      isEmergencyExtended: Boolean(sub.emergencyExtension),
      daysRemaining: Math.max(0, daysRemaining),
      graceDaysRemaining: 0,
      gracePeriodEndsAt: null,
      emergencyExtension: sub.emergencyExtension || null,
    };
  }

  const end = new Date(sub.endDate);
  const msRemaining = end.getTime() - now.getTime();
  const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));

  // If still before period end
  if (now <= end) {
    return {
      accessAllowed: sub.status === "active",
      billingState: "active",
      isInGracePeriod: false,
      isEmergencyExtended: Boolean(sub.emergencyExtension),
      daysRemaining: Math.max(0, daysRemaining),
      graceDaysRemaining: sub.gracePeriodDays ?? DEFAULT_GRACE_PERIOD_DAYS,
      gracePeriodEndsAt: sub.gracePeriodEndsAt ? new Date(sub.gracePeriodEndsAt) : null,
      emergencyExtension: sub.emergencyExtension || null,
    };
  }

  // If after period end: check Grace Period
  const graceDays = sub.gracePeriodDays ?? DEFAULT_GRACE_PERIOD_DAYS;
  const graceEnd = sub.gracePeriodEndsAt
    ? new Date(sub.gracePeriodEndsAt)
    : new Date(end.getTime() + graceDays * 24 * 60 * 60 * 1000);

  const graceRemainingMs = graceEnd.getTime() - now.getTime();
  const graceDaysRemaining = Math.ceil(graceRemainingMs / (1000 * 60 * 60 * 24));

  if (now <= graceEnd && sub.status !== "canceled") {
    return {
      accessAllowed: true, // Service runs during Grace Period!
      billingState: "grace_period",
      isInGracePeriod: true,
      isEmergencyExtended: Boolean(sub.emergencyExtension),
      daysRemaining, // Negative number showing days overdue
      graceDaysRemaining: Math.max(0, graceDaysRemaining),
      gracePeriodEndsAt: graceEnd,
      emergencyExtension: sub.emergencyExtension || null,
    };
  }

  return {
    accessAllowed: false,
    billingState: "expired",
    isInGracePeriod: false,
    isEmergencyExtended: Boolean(sub.emergencyExtension),
    daysRemaining,
    graceDaysRemaining: 0,
    gracePeriodEndsAt: graceEnd,
    emergencyExtension: sub.emergencyExtension || null,
  };
}

/**
 * Check if subscription grants active access (including Grace Period safety buffer)
 */
export function isSubscriptionActive(sub: Subscription | null): boolean {
  if (!sub) return false;
  // If super admin explicitly disabled access
  if (sub.allowedAccess === false) return false;

  const now = new Date();
  // Free plan is always active unless explicitly revoked
  if (sub.plan === "free") {
    return sub.status === "active";
  }

  // Check normal period
  if (sub.status === "active" && new Date(sub.endDate) >= now) {
    return true;
  }

  // Check Grace Period buffer to prevent locking out live restaurants during dinner service
  const graceDays = sub.gracePeriodDays ?? DEFAULT_GRACE_PERIOD_DAYS;
  const graceEnd = sub.gracePeriodEndsAt
    ? new Date(sub.gracePeriodEndsAt)
    : new Date(new Date(sub.endDate).getTime() + graceDays * 24 * 60 * 60 * 1000);

  return now <= graceEnd && sub.status !== "canceled";
}

/**
 * Check if user is an owner of at least one organization with an active, unexpired Pro subscription
 */
/**
 * Query the active master Pro subscription owned by the user (prioritizing Yearly or furthest unexpired Pro)
 */
export async function getUserActiveMasterProSubscription(userId: string): Promise<Subscription | null> {
  if (!userId) return null;
  const db = await getDb();

  const userConditions: any[] = [{ userId }];
  if (ObjectId.isValid(userId)) {
    userConditions.push({ userId: new ObjectId(userId) });
  }

  // 1. Find all organizations owned by this user
  const ownedMembers = await db
    .collection("member")
    .find({
      $and: [{ $or: userConditions }, { role: "owner" }],
    })
    .project({ organizationId: 1 })
    .toArray();

  if (ownedMembers.length === 0) return null;

  const orgIds = Array.from(new Set(ownedMembers.map((m: any) => String(m.organizationId))));
  const orgObjectIds = orgIds
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const orgSearchConditions: any[] = [
    { organizationId: { $in: orgIds } },
    ...(orgObjectIds.length > 0 ? [{ organizationId: { $in: orgObjectIds } }] : []),
  ];

  const now = new Date();

  // 2. Query active Pro subscriptions for these organizations.
  const activeSubs = await db
    .collection("subscriptions")
    .find({
      $and: [
        { $or: orgSearchConditions },
        { plan: { $in: ["monthly", "yearly", "cafe", "hotel"] } },
        { status: "active" },
        { allowedAccess: { $ne: false } },
        { endDate: { $gte: now } },
      ],
    })
    .sort({ plan: -1, endDate: -1 })
    .toArray();

  if (activeSubs.length === 0) return null;

  // Prefer original master root subscription (not an inherited child) if available
  const masterSub = activeSubs.find((s) => !s.isInherited) || activeSubs[0];

  return {
    ...masterSub,
    startDate: new Date(masterSub.startDate),
    endDate: new Date(masterSub.endDate),
    createdAt: new Date(masterSub.createdAt),
    updatedAt: new Date(masterSub.updatedAt),
  } as unknown as Subscription;
}

/**
 * Check if user is an owner of at least one organization with an active, unexpired Pro subscription
 */
export async function userHasActiveProAccess(userId: string): Promise<boolean> {
  const masterSub = await getUserActiveMasterProSubscription(userId);
  return Boolean(masterSub);
}

/**
 * Create or update subscription
 */
export async function createOrUpdateSubscription({
  organizationId,
  userId,
  plan,
  billingCycle,
  allowedAccess = true,
  extendMonths = 0,
  extendYears = 0,
  customEndDate,
  parentSubscriptionId,
  inheritedFromOrgId,
  isInherited,
}: {
  organizationId: string;
  userId: string;
  plan: PlanType;
  billingCycle: "monthly" | "yearly" | "none";
  allowedAccess?: boolean;
  extendMonths?: number;
  extendYears?: number;
  customEndDate?: Date;
  parentSubscriptionId?: string;
  inheritedFromOrgId?: string;
  isInherited?: boolean;
}): Promise<Subscription> {
  const db = await getDb();
  const existing = await db.collection("subscriptions").findOne({ organizationId });

  const now = new Date();
  let endDate = customEndDate ? new Date(customEndDate) : new Date();

  if (!customEndDate) {
    if (extendMonths > 0) {
      const baseDate = existing && new Date(existing.endDate) > now ? new Date(existing.endDate) : now;
      endDate = new Date(baseDate);
      endDate.setMonth(endDate.getMonth() + extendMonths);
    } else if (extendYears > 0) {
      const baseDate = existing && new Date(existing.endDate) > now ? new Date(existing.endDate) : now;
      endDate = new Date(baseDate);
      endDate.setFullYear(endDate.getFullYear() + extendYears);
    } else if (plan === "monthly" || plan === "starter" || plan === "cafe" || plan === "hotel") {
      endDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    } else if (plan === "yearly") {
      endDate = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    } else {
      // Free 7-Day Trial
      endDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    }
  }

  const planDef = SUBSCRIPTION_CONFIG.plans[plan] || SUBSCRIPTION_CONFIG.plans.free;
  const amount = planDef.price;
  const currency = planDef.currency;

  const subData: Partial<Subscription> = {
    organizationId,
    userId,
    plan,
    billingCycle,
    status: "active",
    allowedAccess,
    amount,
    currency,
    startDate: existing ? new Date(existing.startDate) : now,
    endDate,
    ...(parentSubscriptionId ? { parentSubscriptionId } : {}),
    ...(inheritedFromOrgId ? { inheritedFromOrgId } : {}),
    ...(isInherited !== undefined ? { isInherited } : parentSubscriptionId ? { isInherited: true } : {}),
    updatedAt: now,
  };

  if (existing) {
    await db.collection("subscriptions").updateOne(
      { organizationId },
      { $set: subData }
    );
    return { ...existing, ...subData } as unknown as Subscription;
  } else {
    const newId = randomUUID();
    const newSub = {
      _id: newId,
      id: newId,
      ...subData,
      createdAt: now,
    } as Subscription;
    await db.collection("subscriptions").insertOne(newSub as any);
    return newSub;
  }
}

/**
 * Super Admin: Toggle access or update tenant subscription
 */
export async function adminUpdateTenantAccess({
  organizationId,
  allowedAccess,
  plan,
  extendDays,
  status,
}: {
  organizationId: string;
  allowedAccess?: boolean;
  plan?: PlanType;
  extendDays?: number;
  status?: SubscriptionStatus;
}): Promise<boolean> {
  const db = await getDb();
  const existing = await db.collection("subscriptions").findOne({ organizationId });

  const now = new Date();
  const updateFields: any = { updatedAt: now };

  if (typeof allowedAccess === "boolean") {
    updateFields.allowedAccess = allowedAccess;
  }

  if (plan) {
    updateFields.plan = plan;
    updateFields.billingCycle = plan === "yearly" ? "yearly" : plan === "monthly" ? "monthly" : "none";
    updateFields.amount = plan === "yearly" ? SUBSCRIPTION_CONFIG.plans.yearly.price : plan === "monthly" ? SUBSCRIPTION_CONFIG.plans.monthly.price : 0;
  }

  if (status) {
    updateFields.status = status;
  }

  if (extendDays && extendDays > 0) {
    const baseDate = existing && new Date(existing.endDate) > now ? new Date(existing.endDate) : now;
    const newEnd = new Date(baseDate.getTime() + extendDays * 24 * 60 * 60 * 1000);
    updateFields.endDate = newEnd;
    updateFields.status = "active";
  }

  if (existing) {
    await db.collection("subscriptions").updateOne({ organizationId }, { $set: updateFields });
  } else {
    // create if not exists
    const newId = randomUUID();
    await db.collection("subscriptions").insertOne({
      _id: newId as any,
      id: newId,
      organizationId,
      userId: "",
      plan: plan || "monthly",
      billingCycle: plan === "yearly" ? "yearly" : "monthly",
      status: status || "active",
      allowedAccess: typeof allowedAccess === "boolean" ? allowedAccess : true,
      amount: plan === "yearly" ? SUBSCRIPTION_CONFIG.plans.yearly.price : plan === "monthly" ? SUBSCRIPTION_CONFIG.plans.monthly.price : 0,
      currency: SUBSCRIPTION_CONFIG.defaultCurrency,
      startDate: now,
      endDate: new Date(now.getTime() + (extendDays || 30) * 24 * 60 * 60 * 1000),
      createdAt: now,
      updatedAt: now,
    });
  }

  return true;
}

/**
 * Super Admin: 1-Click Emergency Subscription Extension
 * Extends service duration, refreshes grace period, sets allowedAccess: true,
 * and records an auditable EmergencyExtension record on the subscription.
 */
export async function grantEmergencySubscriptionExtension({
  organizationId,
  adminId,
  adminEmail,
  days = 7,
  reason = "Operational service continuity extension",
}: {
  organizationId: string;
  adminId: string;
  adminEmail: string;
  days?: number;
  reason?: string;
}): Promise<{ success: boolean; subscription: Subscription; previousEndDate: Date; newEndDate: Date }> {
  const db = await getDb();
  const existing = await db.collection("subscriptions").findOne({ organizationId });
  const now = new Date();

  const previousEnd = existing ? new Date(existing.endDate) : now;
  const baseDate = previousEnd > now ? previousEnd : now;
  const newEndDate = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  const gracePeriodEndsAt = new Date(newEndDate.getTime() + DEFAULT_GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);

  const emergencyRecord: EmergencyExtension = {
    grantedAt: now,
    grantedByAdminId: adminId,
    grantedByAdminEmail: adminEmail,
    days,
    reason: reason.trim() || "Operational emergency extension",
    previousEndDate: previousEnd,
    newEndDate,
  };

  const updateFields = {
    endDate: newEndDate,
    gracePeriodEndsAt,
    gracePeriodDays: DEFAULT_GRACE_PERIOD_DAYS,
    status: "active" as SubscriptionStatus,
    allowedAccess: true,
    emergencyExtension: emergencyRecord,
    updatedAt: now,
  };

  if (existing) {
    await db.collection("subscriptions").updateOne({ organizationId }, { $set: updateFields });
    const updated = await db.collection("subscriptions").findOne({ organizationId });
    return {
      success: true,
      subscription: updated as any,
      previousEndDate: previousEnd,
      newEndDate,
    };
  } else {
    const newId = randomUUID();
    const newSubDoc = {
      _id: newId as any,
      id: newId,
      organizationId,
      userId: "",
      plan: "monthly" as PlanType,
      billingCycle: "monthly" as const,
      amount: SUBSCRIPTION_CONFIG.plans.cafe.price,
      currency: SUBSCRIPTION_CONFIG.defaultCurrency,
      startDate: now,
      ...updateFields,
      createdAt: now,
    };
    await db.collection("subscriptions").insertOne(newSubDoc);
    return {
      success: true,
      subscription: newSubDoc as any,
      previousEndDate: previousEnd,
      newEndDate,
    };
  }
}

/**
 * Auto-provision organization and initial subscription for user if none exists
 */
export async function autoProvisionOrgAndSubscription(
  userId: string,
  userName?: string,
  initialPlan: PlanType = "free"
) {
  const db = await getDb();

  // Check if member already has any org
  const queryConditions: any[] = [{ userId }];
  if (ObjectId.isValid(userId)) {
    queryConditions.push({ userId: new ObjectId(userId) });
  }
  const existingMember = await db.collection("member").findOne({ $or: queryConditions });
  if (existingMember) {
    // Check if subscription exists for this org
    const existingSub = await db.collection("subscriptions").findOne({
      organizationId: existingMember.organizationId,
    });
    if (!existingSub) {
      await createOrUpdateSubscription({
        organizationId: existingMember.organizationId,
        userId,
        plan: initialPlan,
        billingCycle: initialPlan === "yearly" ? "yearly" : initialPlan === "monthly" ? "monthly" : "none",
        allowedAccess: true,
      });
    }
    return existingMember.organizationId;
  }

  // Create new organization
  const orgId = randomUUID();
  const cleanName = (userName && userName.trim()) || "My Company";
  const baseSlug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 16) || "company";
  const slug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;

  const now = new Date();
  await db.collection("organization").insertOne({
    _id: orgId as any,
    id: orgId,
    name: cleanName.includes("Company") || cleanName.includes("Organization") ? cleanName : `${cleanName}'s Company`,
    slug,
    createdAt: now,
  });

  // Add member as owner
  const memberId = randomUUID();
  const memberUserId = ObjectId.isValid(userId) ? new ObjectId(userId) : userId;
  await db.collection("member").insertOne({
    _id: memberId as any,
    id: memberId,
    organizationId: orgId,
    userId: memberUserId,
    role: "owner",
    createdAt: now,
  });

  // Create initial subscription matching chosen upfront plan
  await createOrUpdateSubscription({
    organizationId: orgId,
    userId,
    plan: initialPlan,
    billingCycle: initialPlan === "yearly" ? "yearly" : initialPlan === "monthly" ? "monthly" : "none",
    allowedAccess: true,
  });

  return orgId;
}

/**
 * Enforce subscription seat limits (Free: 5 seats, Monthly/Yearly: unlimited)
 */
export async function checkMemberLimit(
  organizationId: string,
  options?: { excludeInvitationId?: string }
): Promise<{ allowed: boolean; max: number; current: number; reason?: string }> {
  const db = await getDb();
  const sub = await getSubscriptionByOrg(organizationId);
  const plan = sub?.plan || "free";

  const planDef = (SUBSCRIPTION_CONFIG.plans as any)[plan] || SUBSCRIPTION_CONFIG.plans.free;

  if (planDef.maxSeats === Infinity) {
    return { allowed: true, max: Infinity, current: 0 };
  }

  const max = planDef.maxSeats;
  const orgConditions: any[] = [{ organizationId }];
  if (ObjectId.isValid(organizationId)) {
    orgConditions.push({ organizationId: new ObjectId(organizationId) });
  }

  const pendingConditions: any[] = [
    { $or: orgConditions },
    { status: "pending" },
    { expiresAt: { $gt: new Date() } },
  ];

  if (options?.excludeInvitationId) {
    pendingConditions.push({ id: { $ne: options.excludeInvitationId } });
    if (ObjectId.isValid(options.excludeInvitationId)) {
      pendingConditions.push({ _id: { $ne: new ObjectId(options.excludeInvitationId) } });
    }
  }

  const [activeMembers, pendingInvites] = await Promise.all([
    db.collection("member").countDocuments({ $or: orgConditions }),
    db.collection("invitation").countDocuments({
      $and: pendingConditions,
    }),
  ]);

  const total = activeMembers + pendingInvites;
  if (total >= max) {
    return {
      allowed: false,
      max,
      current: total,
      reason: `You have reached the ${planDef.name} limit of ${max} team members (${activeMembers} active, ${pendingInvites} pending). Upgrade your plan to invite additional team members.`,
    };
  }

  return { allowed: true, max, current: total };
}

/**
 * Record an immutable invoice transaction in the ledger
 */
export async function recordInvoice({
  organizationId,
  userId,
  userEmail,
  plan,
  billingCycle,
  amount,
  currency,
  periodStart,
  periodEnd,
  description,
  status = "paid",
}: {
  organizationId: string;
  userId: string;
  userEmail?: string;
  plan: PlanType;
  billingCycle: "monthly" | "yearly" | "none";
  amount: number;
  currency: string;
  periodStart: Date;
  periodEnd: Date;
  description?: string;
  status?: "paid" | "void" | "refunded";
}): Promise<Invoice> {
  const db = await getDb();
  const count = await db.collection("invoices").countDocuments();
  const year = new Date().getFullYear();
  const invoiceNumber = `INV-${year}-${String(count + 1001).padStart(5, "0")}`;
  const now = new Date();
  const invoiceId = randomUUID();

  const planDef = SUBSCRIPTION_CONFIG.plans[plan] || SUBSCRIPTION_CONFIG.plans.free;
  const desc =
    description ||
    (plan === "yearly"
      ? `${planDef.name} Subscription (12 Months)`
      : plan === "monthly"
      ? `${planDef.name} Subscription (1 Month)`
      : `${planDef.name} (7-Day Trial)`);

  const invoice: Invoice = {
    id: invoiceId,
    invoiceNumber,
    organizationId,
    userId,
    userEmail: userEmail || "",
    plan,
    billingCycle,
    amount,
    currency,
    status,
    description: desc,
    periodStart: new Date(periodStart),
    periodEnd: new Date(periodEnd),
    createdAt: now,
  };

  await db.collection("invoices").insertOne({
    _id: invoiceId as any,
    ...invoice,
  });

  return invoice;
}

/**
 * Fetch all historical invoices for an organization, newest first
 */
export async function getInvoicesByOrg(organizationId: string): Promise<Invoice[]> {
  const db = await getDb();
  const orgConditions: any[] = [{ organizationId }];
  if (ObjectId.isValid(organizationId)) {
    orgConditions.push({ organizationId: new ObjectId(organizationId) });
  }

  const docs = await db
    .collection("invoices")
    .find({ $or: orgConditions })
    .sort({ createdAt: -1 })
    .toArray();

  return docs.map((doc: any) => ({
    id: String(doc.id || doc._id),
    invoiceNumber: doc.invoiceNumber || `INV-${String(doc.id || doc._id).slice(0, 8).toUpperCase()}`,
    organizationId: String(doc.organizationId),
    userId: String(doc.userId),
    userEmail: doc.userEmail || "",
    plan: doc.plan || "free",
    billingCycle: doc.billingCycle || "monthly",
    amount: typeof doc.amount === "number" ? doc.amount : 0,
    currency: doc.currency || SUBSCRIPTION_CONFIG.defaultCurrency,
    status: doc.status || "paid",
    description: doc.description || "Subscription Invoice",
    periodStart: new Date(doc.periodStart || doc.createdAt),
    periodEnd: new Date(doc.periodEnd || doc.createdAt),
    createdAt: new Date(doc.createdAt),
  }));
}

