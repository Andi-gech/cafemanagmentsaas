import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";

export type ServiceCallType =
  | "CALL_WAITER"
  | "EXTRA_INJERA"
  | "WATER_REFILL"
  | "CASH_BILL"
  | "CLEAN_TABLE";

export type ServiceCallStatus = "PENDING" | "ACKNOWLEDGED" | "COMPLETED";

export interface ServiceCall {
  id: string;
  organizationId: string;
  tableNumber: number;
  tableName: string;
  type: ServiceCallType;
  customNote?: string;
  status: ServiceCallStatus;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Dispatch a new customer service call from the table menu
 */
export async function createServiceCall(data: {
  organizationId: string;
  tableNumber: number;
  tableName?: string;
  type: ServiceCallType;
  customNote?: string;
}): Promise<ServiceCall> {
  const db = await getDb();
  const id = randomUUID();
  const now = new Date();

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    tableNumber: Number(data.tableNumber),
    tableName: data.tableName || `Table ${data.tableNumber}`,
    type: data.type,
    customNote: data.customNote || "",
    status: "PENDING",
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("service_calls").insertOne(doc);
  return doc;
}

/**
 * Get active pending service calls for an organization (for POS and waiter view)
 */
export async function getActiveServiceCalls(organizationId: string): Promise<ServiceCall[]> {
  const db = await getDb();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const query = {
    $and: [
      {
        $or: [
          { organizationId },
          ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
        ],
      },
      { status: { $in: ["PENDING", "ACKNOWLEDGED"] } },
      { createdAt: { $gte: todayStart } },
    ],
  };

  const docs = await db
    .collection("service_calls")
    .find(query)
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray();

  return docs.map((d: any) => ({
    id: d.id || d._id.toString(),
    organizationId: d.organizationId,
    tableNumber: Number(d.tableNumber),
    tableName: d.tableName,
    type: d.type,
    customNote: d.customNote,
    status: d.status,
    acknowledgedBy: d.acknowledgedBy,
    acknowledgedAt: d.acknowledgedAt ? new Date(d.acknowledgedAt) : undefined,
    createdAt: new Date(d.createdAt),
    updatedAt: new Date(d.updatedAt),
  }));
}

/**
 * Acknowledge or complete a service call
 */
export async function updateServiceCallStatus(
  organizationId: string,
  callId: string,
  status: ServiceCallStatus,
  staffName: string = "Staff"
): Promise<boolean> {
  const db = await getDb();
  const now = new Date();

  const res = await db.collection("service_calls").updateOne(
    {
      $and: [
        {
          $or: [
            { organizationId },
            ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
          ],
        },
        { id: callId },
      ],
    },
    {
      $set: {
        status,
        acknowledgedBy: staffName,
        acknowledgedAt: now,
        updatedAt: now,
      },
    }
  );

  return res.matchedCount > 0;
}
