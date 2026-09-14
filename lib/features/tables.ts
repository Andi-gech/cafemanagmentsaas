import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";

export type TableSection = "PATIO" | "INDOORS" | "VIP" | "ROOMS";
export type TableStatus = "VACANT" | "OCCUPIED" | "BILL_REQUESTED" | "SETTLED";

export interface RestaurantTable {
  id: string;
  organizationId: string;
  tableNumber: number;
  name: string;
  section: TableSection;
  capacity: number;
  status: TableStatus;
  activeOrderId?: string | null;
  currentSessionSecret: string; // Rotated upon payment or transfer for QR privacy
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Retrieve all tables for an organization
 */
export async function getTablesByOrg(organizationId: string): Promise<RestaurantTable[]> {
  const db = await getDb();
  const query = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const list = await db.collection("tables").find(query).sort({ tableNumber: 1 }).toArray();

  return list.map((item: any) => ({
    id: String(item.id || item._id),
    organizationId: String(item.organizationId),
    tableNumber: Number(item.tableNumber) || 0,
    name: item.name || `Table ${item.tableNumber}`,
    section: item.section || "INDOORS",
    capacity: Number(item.capacity) || 4,
    status: item.status || "VACANT",
    activeOrderId: item.activeOrderId ? String(item.activeOrderId) : null,
    currentSessionSecret: item.currentSessionSecret || randomUUID().slice(0, 8),
    createdAt: new Date(item.createdAt || Date.now()),
    updatedAt: new Date(item.updatedAt || Date.now()),
  }));
}

/**
 * Get a specific table by its number in an organization
 */
export async function getTableByNumber(organizationId: string, tableNumber: number): Promise<RestaurantTable | null> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { tableNumber: Number(tableNumber) },
    ],
  };

  const item = await db.collection("tables").findOne(query);
  if (!item) return null;

  return {
    id: String(item.id || item._id),
    organizationId: String(item.organizationId),
    tableNumber: Number(item.tableNumber) || 0,
    name: item.name || `Table ${item.tableNumber}`,
    section: item.section || "INDOORS",
    capacity: Number(item.capacity) || 4,
    status: item.status || "VACANT",
    activeOrderId: item.activeOrderId ? String(item.activeOrderId) : null,
    currentSessionSecret: item.currentSessionSecret || randomUUID().slice(0, 8),
    createdAt: new Date(item.createdAt || Date.now()),
    updatedAt: new Date(item.updatedAt || Date.now()),
  };
}

/**
 * Create a new table
 */
export async function createTable(data: {
  organizationId: string;
  tableNumber: number;
  name?: string;
  section?: TableSection;
  capacity?: number;
}): Promise<RestaurantTable> {
  const db = await getDb();
  const now = new Date();
  const id = randomUUID();

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    tableNumber: Number(data.tableNumber),
    name: data.name?.trim() || `Table ${data.tableNumber}`,
    section: data.section || "INDOORS",
    capacity: Number(data.capacity) || 4,
    status: "VACANT",
    activeOrderId: null,
    currentSessionSecret: randomUUID().slice(0, 8),
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("tables").insertOne(doc);
  return doc;
}

/**
 * Update an existing table
 */
export async function updateTable(
  organizationId: string,
  id: string,
  updates: Partial<Omit<RestaurantTable, "id" | "organizationId" | "createdAt">>
): Promise<RestaurantTable | null> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])] },
    ],
  };

  const payload: any = {
    ...updates,
    updatedAt: new Date(),
  };

  const res = await db.collection("tables").findOneAndUpdate(
    query,
    { $set: payload },
    { returnDocument: "after" }
  );

  if (!res) return null;
  return {
    id: String(res.id || res._id),
    organizationId: String(res.organizationId),
    tableNumber: Number(res.tableNumber),
    name: res.name,
    section: res.section,
    capacity: Number(res.capacity),
    status: res.status,
    activeOrderId: res.activeOrderId ? String(res.activeOrderId) : null,
    currentSessionSecret: res.currentSessionSecret,
    createdAt: new Date(res.createdAt),
    updatedAt: new Date(res.updatedAt),
  };
}

/**
 * Transfer an active order between tables (e.g. Patio rain move)
 */
export async function transferTableOrder(
  organizationId: string,
  fromTableId: string,
  toTableId: string
): Promise<{ success: boolean; error?: string }> {
  const db = await getDb();
  const now = new Date();

  const queryFrom = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id: fromTableId }, ...(ObjectId.isValid(fromTableId) ? [{ _id: new ObjectId(fromTableId) }] : [])] },
    ],
  };

  const queryTo = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id: toTableId }, ...(ObjectId.isValid(toTableId) ? [{ _id: new ObjectId(toTableId) }] : [])] },
    ],
  };

  const fromTable = await db.collection("tables").findOne(queryFrom);
  const toTable = await db.collection("tables").findOne(queryTo);

  if (!fromTable) return { success: false, error: "Source table not found" };
  if (!toTable) return { success: false, error: "Target table not found" };
  if (!fromTable.activeOrderId) return { success: false, error: "Source table has no active order" };
  if (toTable.status === "OCCUPIED" && toTable.activeOrderId) {
    return { success: false, error: "Target table is already occupied" };
  }

  const orderId = fromTable.activeOrderId;

  // 1. Update Order record
  await db.collection("orders").updateOne(
    { id: orderId },
    {
      $set: {
        tableId: toTable.id || toTable._id.toString(),
        tableNumber: toTable.tableNumber,
        updatedAt: now,
      },
      $push: {
        tableTransferHistory: {
          fromTable: fromTable.tableNumber,
          toTable: toTable.tableNumber,
          transferredAt: now,
        },
      } as any,
    }
  );

  // 2. Clear Source Table & regenerate session secret for privacy
  await db.collection("tables").updateOne(queryFrom, {
    $set: {
      status: "VACANT",
      activeOrderId: null,
      currentSessionSecret: randomUUID().slice(0, 8),
      updatedAt: now,
    },
  });

  // 3. Occupy Target Table
  await db.collection("tables").updateOne(queryTo, {
    $set: {
      status: "OCCUPIED",
      activeOrderId: orderId,
      updatedAt: now,
    },
  });

  return { success: true };
}

/**
 * Delete a table
 */
export async function deleteTableById(organizationId: string, id: string): Promise<boolean> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])] },
    ],
  };

  const res = await db.collection("tables").deleteOne(query);
  return res.deletedCount > 0;
}
