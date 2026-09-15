import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";
import { KitchenStation } from "./menu";
import { recordSystemActivity } from "@/lib/system-logger";

export type OrderStatus = "ACTIVE" | "PAID" | "CANCELLED";
export type OrderItemStatus = "SENT" | "COOKING" | "READY" | "SERVED";

export interface OrderItem {
  id: string;
  menuItemId: string;
  nameEn: string;
  nameAm?: string;
  priceETB: number;
  quantity: number;
  weightGrams?: number;
  station: KitchenStation;
  status: OrderItemStatus;
  notes?: string;
}

export type OrderType = "DINE_IN" | "ROOM_SERVICE" | "TAKEAWAY";

export interface RestaurantOrder {
  id: string;
  organizationId: string;
  orderNumber: number;
  orderType?: OrderType;
  roomNumber?: string;
  tableId: string;
  tableNumber: number;
  tableName: string;
  serverName: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotalETB: number;
  vatAmountETB: number;
  serviceChargeETB: number;
  tipAmountETB: number;
  totalETB: number;
  version: number;
  paymentMethod?: "CASH" | "TELEBIRR" | "CBE_BIRR" | "CHAPA_CARD" | "CHAPA" | "ROOM_CHARGE";
  txRef?: string;
  customerPhone?: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Get active orders for an organization, optionally filtered by kitchen station
 */
export async function getActiveOrdersByOrg(
  organizationId: string,
  options?: { station?: KitchenStation }
): Promise<RestaurantOrder[]> {
  const db = await getDb();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const query: any = {
    $and: [
      {
        $or: [
          { organizationId },
          ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
        ],
      },
      { status: "ACTIVE" },
      { createdAt: { $gte: todayStart } },
    ],
  };

  const list = await db.collection("orders").find(query).sort({ createdAt: -1 }).toArray();

  return list.map((item: any) => {
    let items = (item.items || []).map((it: any) => ({
      id: it.id || randomUUID(),
      menuItemId: it.menuItemId,
      nameEn: it.nameEn,
      nameAm: it.nameAm || "",
      priceETB: Number(it.priceETB) || 0,
      quantity: Number(it.quantity) || 1,
      weightGrams: it.weightGrams ? Number(it.weightGrams) : undefined,
      station: (it.station || "KITCHEN") as KitchenStation,
      status: (it.status || "SENT") as OrderItemStatus,
      notes: it.notes || "",
    }));

    if (options?.station) {
      items = items.filter((it: any) => it.station === options.station);
    }

    return {
      id: String(item.id || item._id),
      organizationId: String(item.organizationId),
      orderNumber: Number(item.orderNumber) || 1,
      orderType: item.orderType || "DINE_IN",
      roomNumber: item.roomNumber,
      tableId: String(item.tableId),
      tableNumber: Number(item.tableNumber) || 0,
      tableName: item.tableName || `Table ${item.tableNumber}`,
      serverName: item.serverName || "Staff",
      status: item.status || "ACTIVE",
      items,
      subtotalETB: Number(item.subtotalETB) || 0,
      vatAmountETB: Number(item.vatAmountETB) || 0,
      serviceChargeETB: Number(item.serviceChargeETB) || 0,
      tipAmountETB: Number(item.tipAmountETB) || 0,
      totalETB: Number(item.totalETB) || 0,
      version: Number(item.version) || 1,
      paymentMethod: item.paymentMethod,
      txRef: item.txRef,
      createdAt: new Date(item.createdAt || Date.now()),
      updatedAt: new Date(item.updatedAt || Date.now()),
    };
  });
}

/**
 * Get active order for a specific table
 */
export async function getActiveOrderByTable(
  organizationId: string,
  tableId: string
): Promise<RestaurantOrder | null> {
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
      { tableId },
      { status: "ACTIVE" },
      { createdAt: { $gte: todayStart } },
    ],
  };

  const item = await db.collection("orders").findOne(query);
  if (!item) return null;

    return {
      id: String(item.id || item._id),
      organizationId: String(item.organizationId),
      orderNumber: Number(item.orderNumber) || 1,
      orderType: item.orderType || "DINE_IN",
      roomNumber: item.roomNumber,
      tableId: String(item.tableId),
      tableNumber: Number(item.tableNumber) || 0,
      tableName: item.tableName || `Table ${item.tableNumber}`,
      serverName: item.serverName || "Staff",
      status: item.status || "ACTIVE",
      items: (item.items || []).map((it: any) => ({
        id: it.id || randomUUID(),
        menuItemId: it.menuItemId,
        nameEn: it.nameEn,
        nameAm: it.nameAm || "",
        priceETB: Number(it.priceETB) || 0,
        quantity: Number(it.quantity) || 1,
        weightGrams: it.weightGrams ? Number(it.weightGrams) : undefined,
        station: (it.station || "KITCHEN") as KitchenStation,
        status: (it.status || "SENT") as OrderItemStatus,
        notes: it.notes || "",
      })),
      subtotalETB: Number(item.subtotalETB) || 0,
      vatAmountETB: Number(item.vatAmountETB) || 0,
      serviceChargeETB: Number(item.serviceChargeETB) || 0,
      tipAmountETB: Number(item.tipAmountETB) || 0,
      totalETB: Number(item.totalETB) || 0,
      version: Number(item.version) || 1,
      paymentMethod: item.paymentMethod,
      txRef: item.txRef,
      createdAt: new Date(item.createdAt || Date.now()),
      updatedAt: new Date(item.updatedAt || Date.now()),
    };
}

/**
 * Create or append to a table's active order
 */
export async function createOrUpdateOrder(data: {
  organizationId: string;
  tableId: string;
  tableNumber: number;
  tableName: string;
  orderType?: OrderType;
  roomNumber?: string;
  serviceChargeRate?: number;
  serverName?: string;
  items: {
    menuItemId: string;
    nameEn: string;
    nameAm?: string;
    priceETB: number;
    quantity: number;
    weightGrams?: number;
    station: KitchenStation;
    notes?: string;
  }[];
}): Promise<RestaurantOrder> {
  const db = await getDb();
  const now = new Date();

  // Check if active order already exists for table
  const existing = await getActiveOrderByTable(data.organizationId, data.tableId);

  const formattedNewItems: OrderItem[] = data.items.map((it) => ({
    id: randomUUID(),
    menuItemId: it.menuItemId,
    nameEn: it.nameEn,
    nameAm: it.nameAm || "",
    priceETB: it.priceETB,
    quantity: it.quantity,
    weightGrams: it.weightGrams,
    station: it.station,
    status: "SENT",
    notes: it.notes || "",
  }));

  const orderType: OrderType = data.orderType || (data.roomNumber ? "ROOM_SERVICE" : "DINE_IN");
  const roomNumber = data.roomNumber || undefined;
  const serviceRate = data.serviceChargeRate !== undefined ? data.serviceChargeRate : 0.10; // 10% Hotel Service Charge

  if (existing) {
    const combinedItems = [...existing.items, ...formattedNewItems];
    const subtotal = combinedItems.reduce((acc, it) => acc + it.priceETB * it.quantity, 0);
    const vat = Math.round(subtotal * 0.15 * 100) / 100;
    const serviceCharge = Math.round(subtotal * serviceRate * 100) / 100;
    const total = subtotal + vat + serviceCharge;

    await db.collection("orders").updateOne(
      { id: existing.id },
      {
        $set: {
          items: combinedItems,
          subtotalETB: subtotal,
          vatAmountETB: vat,
          serviceChargeETB: serviceCharge,
          totalETB: total,
          orderType: existing.orderType || orderType,
          roomNumber: existing.roomNumber || roomNumber,
          updatedAt: now,
        },
        $inc: { version: 1 },
      }
    );

    return {
      ...existing,
      items: combinedItems,
      subtotalETB: subtotal,
      vatAmountETB: vat,
      serviceChargeETB: serviceCharge,
      totalETB: total,
      version: existing.version + 1,
      updatedAt: now,
    };
  }

  // Create brand new order - ticket number resets each calendar day so each day starts at #1
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const orderCountToday = await db.collection("orders").countDocuments({
    $or: [
      { organizationId: data.organizationId },
      ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : []),
    ],
    createdAt: { $gte: todayStart },
  });

  const id = randomUUID();
  const subtotal = formattedNewItems.reduce((acc, it) => acc + it.priceETB * it.quantity, 0);
  const vat = Math.round(subtotal * 0.15 * 100) / 100;
  const serviceCharge = Math.round(subtotal * serviceRate * 100) / 100;
  const total = subtotal + vat + serviceCharge;

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    orderNumber: orderCountToday + 1,
    orderType,
    roomNumber,
    tableId: data.tableId,
    tableNumber: data.tableNumber,
    tableName: data.tableName,
    serverName: data.serverName || "Staff",
    status: "ACTIVE",
    items: formattedNewItems,
    subtotalETB: subtotal,
    vatAmountETB: vat,
    serviceChargeETB: serviceCharge,
    tipAmountETB: 0,
    totalETB: total,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("orders").insertOne(doc);

  // Update table status to OCCUPIED
  await db.collection("tables").updateOne(
    {
      $and: [
        {
          $or: [
            { organizationId: data.organizationId },
            ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : []),
          ],
        },
        {
          $or: [
            { id: data.tableId },
            ...(ObjectId.isValid(data.tableId) ? [{ _id: new ObjectId(data.tableId) }] : []),
          ],
        },
      ],
    },
    {
      $set: {
        status: "OCCUPIED",
        activeOrderId: id,
        updatedAt: now,
      },
    }
  );

  recordSystemActivity({
    userId: data.serverName || "staff",
    userEmail: "pos@cafe.local",
    userName: data.serverName || "POS Staff",
    userRole: "server",
    organizationId: data.organizationId,
    module: "ORDERS",
    action: "ORDER_CREATED",
    method: "POST",
    path: "/api/orders",
    statusCode: 201,
    status: "SUCCESS",
    details: {
      orderId: id,
      orderNumber: doc.orderNumber,
      tableName: data.tableName,
      tableNumber: data.tableNumber,
      itemsCount: formattedNewItems.length,
      totalETB: total,
    },
  }).catch(() => {});

  return doc;
}

/**
 * Update an item's status on the Kitchen Display System (BUMP)
 */
export async function bumpOrderItemStatus(
  organizationId: string,
  orderId: string,
  itemId: string,
  newStatus: OrderItemStatus
): Promise<boolean> {
  const db = await getDb();
  const query = {
    $and: [
      {
        $or: [
          { organizationId },
          ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
        ],
      },
      { id: orderId },
      { "items.id": itemId },
    ],
  };

  const res = await db.collection("orders").updateOne(query, {
    $set: {
      "items.$.status": newStatus,
      updatedAt: new Date(),
    },
  });

  return res.modifiedCount > 0;
}

/**
 * Settle and close an order (Cash, Telebirr, etc.)
 */
export async function settleOrder(
  organizationId: string,
  orderId: string,
  payment: {
    method: "CASH" | "TELEBIRR" | "CBE_BIRR" | "CHAPA_CARD" | "CHAPA" | "ROOM_CHARGE";
    tipAmountETB?: number;
    txRef?: string;
    customerPhone?: string;
    settledBy?: string;
  }
): Promise<{ success: boolean; error?: string; order?: any }> {
  const db = await getDb();
  const now = new Date();

  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const query = {
    $and: [
      orgFilter,
      { id: orderId },
      { status: "ACTIVE" },
    ],
  };

  const order = await db.collection("orders").findOne(query);
  if (!order) return { success: false, error: "Active order not found" };

  // Look up active shift to link transaction directly to current till
  const activeShift: any = await db.collection("active_shifts").findOne(orgFilter, { sort: { openedAt: -1 } });

  const tip = Number(payment.tipAmountETB) || 0;
  const grandTotal = order.totalETB + tip;
  const txRef =
    payment.txRef ||
    (payment.method === "ROOM_CHARGE"
      ? `ROOM-${order.roomNumber || order.tableNumber || "TAB"}-${Date.now().toString().slice(-4)}`
      : `TX-${Date.now()}`);

  // 1. Mark Order as PAID and attach shift metadata
  await db.collection("orders").updateOne(query, {
    $set: {
      status: "PAID",
      tipAmountETB: tip,
      totalETB: grandTotal,
      paymentMethod: payment.method,
      customerPhone: payment.customerPhone || "",
      txRef,
      shiftId: activeShift ? (activeShift.id || activeShift._id.toString()) : null,
      shiftNumber: activeShift ? (Number(activeShift.shiftNumber) || 1) : null,
      settledBy: payment.settledBy || activeShift?.cashierName || "Staff",
      paidAt: now,
      updatedAt: now,
    },
  });

  // 2. Free up the table and rotate session secret
  await db.collection("tables").updateOne(
    {
      $and: [
        {
          $or: [
            { organizationId },
            ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
          ],
        },
        {
          $or: [
            { id: order.tableId },
            ...(ObjectId.isValid(order.tableId) ? [{ _id: new ObjectId(order.tableId) }] : []),
          ],
        },
      ],
    },
    {
      $set: {
        status: "VACANT",
        activeOrderId: null,
        currentSessionSecret: randomUUID().slice(0, 8),
        updatedAt: now,
      },
    }
  );

  return {
    success: true,
    order: {
      ...order,
      status: "PAID",
      tipAmountETB: tip,
      totalETB: grandTotal,
      paymentMethod: payment.method,
      customerPhone: payment.customerPhone || "",
      txRef,
      paidAt: now,
    },
  };
}
