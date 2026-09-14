import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";
import { getInternationalDayBounds, getInternationalTodayDateStr } from "@/lib/time";

export interface DailyMeatLog {
  id: string;
  organizationId: string;
  date: string; // YYYY-MM-DD
  meatType: "BEEF" | "GOAT" | "SHEEP";
  morningIntakeKg: number;
  soldKg: number;
  eveningRemainingKg: number;
  shrinkageKg: number; // positive = normal loss, negative/high = unaccounted shrinkage
  shrinkagePercent: number;
  notes?: string;
  recordedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Calculate total meat sold today from order tickets (Derek Tibs, Kitfo, Kurt, etc.)
 */
export async function calculateSoldMeatKgToday(
  organizationId: string,
  dateStr?: string
): Promise<number> {
  const db = await getDb();
  const bounds = getInternationalDayBounds(dateStr);
  const todayStart = bounds.start;
  const todayEnd = bounds.end;

  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const orders = await db
    .collection("orders")
    .find({
      ...orgFilter,
      createdAt: { $gte: todayStart, $lte: todayEnd },
    })
    .toArray();

  let totalKg = 0;

  for (const o of orders) {
    if (!o.items) continue;
    for (const it of o.items) {
      // If weightGrams is explicitly recorded
      if (it.weightGrams && it.weightGrams > 0) {
        totalKg += (it.weightGrams / 1000) * (it.quantity || 1);
      } else if (it.station === "BUTCHER" || it.nameEn?.toLowerCase().includes("tibs") || it.nameEn?.toLowerCase().includes("kitfo")) {
        // Standard portion estimate: 250 grams (0.25kg) per portion
        totalKg += 0.25 * (it.quantity || 1);
      }
    }
  }

  return Math.round(totalKg * 100) / 100;
}

/**
 * Record or update today's meat intake & evening count
 */
export async function saveDailyMeatLog(data: {
  organizationId: string;
  date?: string;
  meatType?: "BEEF" | "GOAT" | "SHEEP";
  morningIntakeKg: number;
  eveningRemainingKg?: number;
  notes?: string;
  recordedBy?: string;
}): Promise<DailyMeatLog> {
  const db = await getDb();
  const dateStr = data.date || getInternationalTodayDateStr();
  const now = new Date();
  const meatType = data.meatType || "BEEF";

  const soldKg = await calculateSoldMeatKgToday(data.organizationId, dateStr);
  const morningIntake = Math.max(0, Number(data.morningIntakeKg) || 0);
  const eveningRemaining = Math.max(0, Number(data.eveningRemainingKg) || 0);

  // Shrinkage = Morning Intake - Sold - Evening Remaining
  // Example: 40kg intake - 25kg sold - 12kg remaining = 3kg shrinkage (bone trimming, cooking loss, or unrecorded)
  const shrinkageKg = Math.round((morningIntake - soldKg - eveningRemaining) * 100) / 100;
  const shrinkagePercent = morningIntake > 0 ? Math.round((shrinkageKg / morningIntake) * 1000) / 10 : 0;

  const existing = await db.collection("meat_logs").findOne({
    organizationId: data.organizationId,
    date: dateStr,
    meatType,
  });

  if (existing) {
    await db.collection("meat_logs").updateOne(
      { _id: existing._id },
      {
        $set: {
          morningIntakeKg: morningIntake,
          soldKg,
          eveningRemainingKg: eveningRemaining,
          shrinkageKg,
          shrinkagePercent,
          notes: data.notes || existing.notes || "",
          updatedAt: now,
        },
      }
    );

    return {
      id: existing.id || existing._id.toString(),
      organizationId: data.organizationId,
      date: dateStr,
      meatType,
      morningIntakeKg: morningIntake,
      soldKg,
      eveningRemainingKg: eveningRemaining,
      shrinkageKg,
      shrinkagePercent,
      notes: data.notes || existing.notes,
      recordedBy: existing.recordedBy,
      createdAt: new Date(existing.createdAt),
      updatedAt: now,
    };
  }

  const id = randomUUID();
  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    date: dateStr,
    meatType,
    morningIntakeKg: morningIntake,
    soldKg,
    eveningRemainingKg: eveningRemaining,
    shrinkageKg,
    shrinkagePercent,
    notes: data.notes || "",
    recordedBy: data.recordedBy || "Butcher",
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("meat_logs").insertOne(doc);
  return doc;
}

/**
 * Get recent daily meat logs
 */
export async function getDailyMeatLogs(
  organizationId: string,
  limit: number = 14
): Promise<DailyMeatLog[]> {
  const db = await getDb();
  const query = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const docs = await db
    .collection("meat_logs")
    .find(query)
    .sort({ date: -1 })
    .limit(limit)
    .toArray();

  return docs.map((d: any) => ({
    id: d.id || d._id.toString(),
    organizationId: d.organizationId,
    date: d.date,
    meatType: d.meatType,
    morningIntakeKg: Number(d.morningIntakeKg) || 0,
    soldKg: Number(d.soldKg) || 0,
    eveningRemainingKg: Number(d.eveningRemainingKg) || 0,
    shrinkageKg: Number(d.shrinkageKg) || 0,
    shrinkagePercent: Number(d.shrinkagePercent) || 0,
    notes: d.notes,
    recordedBy: d.recordedBy,
    createdAt: new Date(d.createdAt),
    updatedAt: new Date(d.updatedAt),
  }));
}
