import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";
import { getInternationalTodayDateStr, getInternationalDayBounds } from "@/lib/time";

export type InventoryCategory =
  | "MEAT"
  | "DAIRY"
  | "COFFEE"
  | "COOKING_OIL"
  | "BEVERAGE"
  | "PRODUCE"
  | "OTHER";

export type InventoryUnit = "KG" | "LITERS" | "BOTTLES" | "PIECES" | "SACKS";

export type DamageReason =
  | "EXPIRED_SPOILED"
  | "COOKING_ERROR"
  | "DROPPED_BROKEN"
  | "POWER_OUTAGE"
  | "SUPPLIER_DEFECT"
  | "OTHER";

export interface InventoryItem {
  id: string;
  organizationId: string;
  name: string;
  category: InventoryCategory;
  unit: InventoryUnit;
  unitCostETB: number;
  currentStock: number;
  minAlertThreshold: number;
  isHighValue?: boolean; // Pareto 80/20 tag (Meat, Coffee, Milk, Oil, Injera, Beer)
  lastIntakeCostETB?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface InventoryIntakeRecord {
  id: string;
  organizationId: string;
  itemId: string;
  itemName: string;
  date: string; // YYYY-MM-DD
  quantity: number;
  unit: InventoryUnit;
  unitCostETB: number;
  totalCostETB: number;
  previousUnitCostETB: number;
  newUnitCostETB: number; // Moving Weighted Average Cost (WAC)
  supplierName?: string;
  invoiceNumber?: string;
  notes?: string;
  recordedBy: string;
  createdAt: Date;
}

export interface InventoryDamageRecord {
  id: string;
  organizationId: string;
  itemId: string;
  itemName: string;
  date: string; // YYYY-MM-DD
  quantity: number;
  unit: InventoryUnit;
  estimatedCostETB: number;
  reason: DamageReason;
  notes?: string;
  recordedBy: string;
  createdAt: Date;
}

export interface ClosingItemReport {
  itemId: string;
  itemName: string;
  category: InventoryCategory;
  unit: InventoryUnit;
  unitCostETB: number;
  openingStock: number;
  deliveryIntake: number;
  estimatedUsage: number;
  damagedQty: number;
  closingCountLeft: number;
  variance: number; // operational kitchen/bar physical usage
  usageCostETB?: number;
  lossETB: number; // strictly damaged/spoiled items loss
  // Theoretical vs Actual reconciliation
  theoreticalUsage?: number;
  unexplainedVariance?: number;
  unexplainedVarianceCostETB?: number;
}

export interface InventoryDailyClosing {
  id: string;
  organizationId: string;
  date: string; // YYYY-MM-DD
  closedBy: string;
  closedAt: Date;
  items: ClosingItemReport[];
  totalUsageCostETB?: number;
  totalLossETB: number;
  totalDamagedCostETB: number;
  totalTheoreticalCostETB?: number;
  totalUnexplainedVarianceCostETB?: number;
  notes?: string;
  status: "CLOSED";
  createdAt: Date;
}

/**
 * Retrieve all active inventory tracked items for an organization
 */
export async function getInventoryItems(organizationId: string): Promise<InventoryItem[]> {
  const db = await getDb();
  const query = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const docs = await db.collection("inventory_items").find(query).sort({ category: 1, name: 1 }).toArray();

  return docs.map((d: any) => ({
    id: String(d.id || d._id),
    organizationId: String(d.organizationId),
    name: d.name,
    category: d.category || "OTHER",
    unit: d.unit || "KG",
    unitCostETB: Number(d.unitCostETB) || 0,
    currentStock: Number(d.currentStock) || 0,
    minAlertThreshold: Number(d.minAlertThreshold) || 0,
    isHighValue: Boolean(d.isHighValue),
    lastIntakeCostETB: d.lastIntakeCostETB !== undefined ? Number(d.lastIntakeCostETB) : undefined,
    createdAt: new Date(d.createdAt || Date.now()),
    updatedAt: new Date(d.updatedAt || Date.now()),
  }));
}

/**
 * Create a new inventory item
 */
export async function createInventoryItem(data: {
  organizationId: string;
  name: string;
  category: InventoryCategory;
  unit: InventoryUnit;
  unitCostETB: number;
  currentStock?: number;
  minAlertThreshold?: number;
  isHighValue?: boolean;
}): Promise<InventoryItem> {
  const db = await getDb();
  const now = new Date();
  const id = randomUUID();

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    name: data.name.trim(),
    category: data.category,
    unit: data.unit,
    unitCostETB: Math.max(0, Number(data.unitCostETB) || 0),
    currentStock: Math.max(0, Number(data.currentStock) || 0),
    minAlertThreshold: Math.max(0, Number(data.minAlertThreshold) || 0),
    isHighValue: data.isHighValue !== undefined ? Boolean(data.isHighValue) : (data.category === "MEAT" || data.category === "DAIRY" || data.category === "COFFEE" || data.category === "COOKING_OIL"),
    lastIntakeCostETB: Math.max(0, Number(data.unitCostETB) || 0),
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("inventory_items").insertOne(doc);
  return doc;
}

/**
 * Update an existing inventory item
 */
export async function updateInventoryItem(
  organizationId: string,
  itemId: string,
  updates: Partial<Omit<InventoryItem, "id" | "organizationId" | "createdAt">>
): Promise<InventoryItem | null> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id: itemId }, ...(ObjectId.isValid(itemId) ? [{ _id: new ObjectId(itemId) }] : [])] },
    ],
  };

  const payload: any = {
    ...updates,
    updatedAt: new Date(),
  };

  const res = await db.collection("inventory_items").findOneAndUpdate(
    query,
    { $set: payload },
    { returnDocument: "after" }
  );

  if (!res) return null;
  return {
    id: String(res.id || res._id),
    organizationId: String(res.organizationId),
    name: res.name,
    category: res.category,
    unit: res.unit,
    unitCostETB: Number(res.unitCostETB) || 0,
    currentStock: Number(res.currentStock) || 0,
    minAlertThreshold: Number(res.minAlertThreshold) || 0,
    isHighValue: Boolean(res.isHighValue),
    lastIntakeCostETB: res.lastIntakeCostETB !== undefined ? Number(res.lastIntakeCostETB) : undefined,
    createdAt: new Date(res.createdAt),
    updatedAt: new Date(res.updatedAt),
  };
}

/**
 * Record a new inventory delivery intake and apply Moving Weighted Average Costing (WAC)
 * Formula: NewUnitCost = ((CurrentStock * CurrentUnitCost) + (IntakeQty * IntakeUnitCost)) / (CurrentStock + IntakeQty)
 */
export async function recordInventoryIntake(data: {
  organizationId: string;
  itemId: string;
  quantity: number;
  unitCostETB: number;
  supplierName?: string;
  invoiceNumber?: string;
  notes?: string;
  recordedBy?: string;
  date?: string;
}): Promise<{ intakeRecord: InventoryIntakeRecord; updatedItem: InventoryItem }> {
  const db = await getDb();
  const now = new Date();
  const id = randomUUID();
  const dateStr = data.date || getInternationalTodayDateStr();

  const orgQuery = {
    $or: [
      { organizationId: data.organizationId },
      ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : []),
    ],
  };

  const itemDoc = await db.collection("inventory_items").findOne({
    $and: [
      orgQuery,
      { $or: [{ id: data.itemId }, ...(ObjectId.isValid(data.itemId) ? [{ _id: new ObjectId(data.itemId) }] : [])] },
    ],
  });

  if (!itemDoc) {
    throw new Error("Inventory item not found");
  }

  const currentStock = Math.max(0, Number(itemDoc.currentStock) || 0);
  const currentUnitCost = Math.max(0, Number(itemDoc.unitCostETB) || 0);
  const intakeQty = Math.max(0, Number(data.quantity) || 0);
  const intakeUnitCost = Math.max(0, Number(data.unitCostETB) || 0);
  const totalCostETB = Math.round(intakeQty * intakeUnitCost * 100) / 100;

  // Moving Weighted Average Cost (WAC) calculation
  let newUnitCost = intakeUnitCost;
  const newStock = currentStock + intakeQty;
  if (newStock > 0) {
    newUnitCost = Math.round((((currentStock * currentUnitCost) + totalCostETB) / newStock) * 100) / 100;
  }

  const intakeRecord: InventoryIntakeRecord = {
    id,
    organizationId: data.organizationId,
    itemId: data.itemId,
    itemName: itemDoc.name,
    date: dateStr,
    quantity: intakeQty,
    unit: itemDoc.unit || "KG",
    unitCostETB: intakeUnitCost,
    totalCostETB,
    previousUnitCostETB: currentUnitCost,
    newUnitCostETB: newUnitCost,
    supplierName: data.supplierName?.trim() || "",
    invoiceNumber: data.invoiceNumber?.trim() || "",
    notes: data.notes?.trim() || "",
    recordedBy: data.recordedBy || "Manager",
    createdAt: now,
  };

  await db.collection("inventory_intakes").insertOne({
    _id: new ObjectId(),
    ...intakeRecord,
  });

  // Update inventory item stock and unit cost
  await db.collection("inventory_items").updateOne(
    { _id: itemDoc._id },
    {
      $set: {
        currentStock: newStock,
        unitCostETB: newUnitCost,
        lastIntakeCostETB: intakeUnitCost,
        updatedAt: now,
      },
    }
  );

  const updatedItem: InventoryItem = {
    id: String(itemDoc.id || itemDoc._id),
    organizationId: String(itemDoc.organizationId),
    name: itemDoc.name,
    category: itemDoc.category || "OTHER",
    unit: itemDoc.unit || "KG",
    unitCostETB: newUnitCost,
    currentStock: newStock,
    minAlertThreshold: Number(itemDoc.minAlertThreshold) || 0,
    isHighValue: Boolean(itemDoc.isHighValue),
    lastIntakeCostETB: intakeUnitCost,
    createdAt: new Date(itemDoc.createdAt),
    updatedAt: now,
  };

  return { intakeRecord, updatedItem };
}

/**
 * Retrieve delivery intake history records
 */
export async function getIntakeRecords(
  organizationId: string,
  options?: { date?: string; startDate?: string; endDate?: string; itemId?: string }
): Promise<InventoryIntakeRecord[]> {
  const db = await getDb();
  const query: any = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  if (options?.itemId) {
    query.itemId = options.itemId;
  }
  if (options?.date) {
    query.date = options.date;
  } else if (options?.startDate && options?.endDate) {
    query.date = { $gte: options.startDate, $lte: options.endDate };
  }

  const docs = await db.collection("inventory_intakes").find(query).sort({ createdAt: -1 }).toArray();
  return docs.map((d: any) => ({
    id: String(d.id || d._id),
    organizationId: String(d.organizationId),
    itemId: String(d.itemId),
    itemName: d.itemName,
    date: d.date,
    quantity: Number(d.quantity) || 0,
    unit: d.unit,
    unitCostETB: Number(d.unitCostETB) || 0,
    totalCostETB: Number(d.totalCostETB) || 0,
    previousUnitCostETB: Number(d.previousUnitCostETB) || 0,
    newUnitCostETB: Number(d.newUnitCostETB) || 0,
    supplierName: d.supplierName || "",
    invoiceNumber: d.invoiceNumber || "",
    notes: d.notes || "",
    recordedBy: d.recordedBy || "Manager",
    createdAt: new Date(d.createdAt),
  }));
}

/**
 * Delete an inventory item
 */
export async function deleteInventoryItem(organizationId: string, itemId: string): Promise<boolean> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id: itemId }, ...(ObjectId.isValid(itemId) ? [{ _id: new ObjectId(itemId) }] : [])] },
    ],
  };

  const res = await db.collection("inventory_items").deleteOne(query);
  return res.deletedCount > 0;
}

/**
 * Record damaged, spilled, or spoiled stock with reason code
 */
export async function recordDamagedStock(data: {
  organizationId: string;
  itemId: string;
  itemName: string;
  date?: string;
  quantity: number;
  unit: InventoryUnit;
  estimatedCostETB: number;
  reason: DamageReason;
  notes?: string;
  recordedBy: string;
}): Promise<InventoryDamageRecord> {
  const db = await getDb();
  const id = randomUUID();
  const now = new Date();
  const dateStr = data.date || getInternationalTodayDateStr();

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    itemId: data.itemId,
    itemName: data.itemName,
    date: dateStr,
    quantity: Math.max(0, Number(data.quantity) || 0),
    unit: data.unit,
    estimatedCostETB: Math.max(0, Number(data.estimatedCostETB) || 0),
    reason: data.reason,
    notes: data.notes?.trim() || "",
    recordedBy: data.recordedBy || "Manager",
    createdAt: now,
  };

  await db.collection("inventory_damages").insertOne(doc);

  // Automatically deduct damaged qty from current stock in inventory_items
  await db.collection("inventory_items").updateOne(
    {
      $and: [
        { $or: [{ organizationId: data.organizationId }, ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : [])] },
        { $or: [{ id: data.itemId }, ...(ObjectId.isValid(data.itemId) ? [{ _id: new ObjectId(data.itemId) }] : [])] },
      ],
    },
    {
      $inc: { currentStock: -Math.abs(Number(data.quantity) || 0) },
      $set: { updatedAt: now },
    }
  );

  return doc;
}

/**
 * Delete a damage record and restore deducted stock (revert action)
 */
export async function deleteDamagedStock(
  organizationId: string,
  damageId: string
): Promise<boolean> {
  const db = await getDb();
  const orgQuery = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const record = await db.collection("inventory_damages").findOne({
    $and: [
      orgQuery,
      { $or: [{ id: damageId }, ...(ObjectId.isValid(damageId) ? [{ _id: new ObjectId(damageId) }] : [])] },
    ],
  });

  if (!record) return false;

  await db.collection("inventory_damages").deleteOne({ _id: record._id });

  // Restore the stock
  const now = new Date();
  await db.collection("inventory_items").updateOne(
    {
      $and: [
        orgQuery,
        { $or: [{ id: record.itemId }, ...(ObjectId.isValid(record.itemId) ? [{ _id: new ObjectId(record.itemId) }] : [])] },
      ],
    },
    {
      $inc: { currentStock: Math.abs(Number(record.quantity) || 0) },
      $set: { updatedAt: now },
    }
  );

  return true;
}

/**
 * Retrieve damaged records for a date or date range
 */
export async function getDamagedRecords(
  organizationId: string,
  options?: { date?: string; startDate?: string; endDate?: string }
): Promise<InventoryDamageRecord[]> {
  const db = await getDb();
  const query: any = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  if (options?.date) {
    query.date = options.date;
  } else if (options?.startDate && options?.endDate) {
    query.date = { $gte: options.startDate, $lte: options.endDate };
  }

  const docs = await db.collection("inventory_damages").find(query).sort({ createdAt: -1 }).toArray();

  return docs.map((d: any) => ({
    id: String(d.id || d._id),
    organizationId: String(d.organizationId),
    itemId: String(d.itemId),
    itemName: d.itemName,
    date: d.date,
    quantity: Number(d.quantity) || 0,
    unit: d.unit,
    estimatedCostETB: Number(d.estimatedCostETB) || 0,
    reason: d.reason,
    notes: d.notes,
    recordedBy: d.recordedBy,
    createdAt: new Date(d.createdAt),
  }));
}

/**
 * Calculate Theoretical Depletion based on POS paid sales & Recipe BOMs
 */
export async function calculateTheoreticalDepletion(
  organizationId: string,
  options: {
    startDate?: Date;
    endDate?: Date;
    dateStr?: string;
  }
): Promise<{
  depletionMap: Map<string, { itemId: string; itemName: string; theoreticalQty: number; theoreticalCostETB: number; unit: string }>;
  totalTheoreticalCostETB: number;
  itemDepletions: Array<{ itemId: string; itemName: string; theoreticalQty: number; theoreticalCostETB: number; unit: string }>;
}> {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  let start: Date;
  let end: Date;
  if (options.startDate && options.endDate) {
    start = options.startDate;
    end = options.endDate;
  } else if (options.dateStr) {
    const b = getInternationalDayBounds(options.dateStr);
    start = b.start;
    end = b.end;
  } else {
    const b = getInternationalDayBounds();
    start = b.start;
    end = b.end;
  }

  const [inventoryItems, menuItems, paidOrders] = await Promise.all([
    db.collection("inventory_items").find(orgFilter).toArray(),
    db.collection("menu_items").find(orgFilter).toArray(),
    db.collection("orders").find({
      ...orgFilter,
      status: "PAID",
      $or: [
        { paidAt: { $gte: start, $lte: end } },
        { paidAt: { $exists: false }, createdAt: { $gte: start, $lte: end } },
      ],
    }).toArray(),
  ]);

  const invMap = new Map<string, any>();
  for (const inv of inventoryItems) {
    invMap.set(String(inv.id || inv._id), inv);
  }

  const menuMap = new Map<string, any>();
  for (const m of menuItems) {
    menuMap.set(String(m.id || m._id), m);
    if (m.nameEn) menuMap.set(m.nameEn.toLowerCase().trim(), m);
  }

  const depletionMap = new Map<string, { itemId: string; itemName: string; theoreticalQty: number; theoreticalCostETB: number; unit: string }>();

  const addDepletion = (invId: string, qty: number) => {
    const inv = invMap.get(invId);
    if (!inv || qty <= 0) return;
    const existing = depletionMap.get(invId) || {
      itemId: invId,
      itemName: inv.name,
      theoreticalQty: 0,
      theoreticalCostETB: 0,
      unit: inv.unit || "KG",
    };
    existing.theoreticalQty += qty;
    existing.theoreticalCostETB += qty * (Number(inv.unitCostETB) || 0);
    depletionMap.set(invId, existing);
  };

  for (const order of paidOrders) {
    if (!Array.isArray(order.items)) continue;
    for (const line of order.items) {
      const lineQty = Number(line.quantity) || 1;
      const menuItem = menuMap.get(String(line.menuItemId || line.id)) || (line.nameEn ? menuMap.get(line.nameEn.toLowerCase().trim()) : null);

      if (menuItem && Array.isArray(menuItem.recipe) && menuItem.recipe.length > 0) {
        for (const ing of menuItem.recipe) {
          if (ing.inventoryItemId) {
            addDepletion(String(ing.inventoryItemId), (Number(ing.quantity) || 0) * lineQty);
          }
        }
      } else {
        // Station heuristic fallback if recipe is not yet defined
        const cat = (menuItem?.category || line.category || "").toUpperCase();
        const station = (menuItem?.station || line.station || "").toUpperCase();
        const lineWeight = Number(line.weightKg) || 0;

        if (cat === "TIBS" || station === "BUTCHER" || lineWeight > 0) {
          const meatInv = inventoryItems.find((i: any) => i.category === "MEAT");
          if (meatInv) {
            const qtyUsed = lineWeight > 0 ? lineWeight * lineQty : 0.35 * lineQty;
            addDepletion(String(meatInv.id || meatInv._id), qtyUsed);
          }
        } else if (cat === "COFFEE" || (line.nameEn && line.nameEn.toLowerCase().includes("macchiato"))) {
          const coffeeInv = inventoryItems.find((i: any) => i.category === "COFFEE");
          if (coffeeInv) addDepletion(String(coffeeInv.id || coffeeInv._id), 0.018 * lineQty);
          if (line.nameEn && line.nameEn.toLowerCase().includes("macchiato")) {
            const milkInv = inventoryItems.find((i: any) => i.category === "DAIRY");
            if (milkInv) addDepletion(String(milkInv.id || milkInv._id), 0.12 * lineQty);
          }
        }
      }
    }
  }

  let totalTheoreticalCostETB = 0;
  const itemDepletions = Array.from(depletionMap.values()).map((d) => {
    d.theoreticalQty = Math.round(d.theoreticalQty * 1000) / 1000;
    d.theoreticalCostETB = Math.round(d.theoreticalCostETB * 100) / 100;
    totalTheoreticalCostETB += d.theoreticalCostETB;
    return d;
  });

  return {
    depletionMap,
    totalTheoreticalCostETB: Math.round(totalTheoreticalCostETB * 100) / 100,
    itemDepletions,
  };
}

/**
 * Submit End-of-Day Inventory Closing Report
 */
export async function submitDailyClosing(data: {
  organizationId: string;
  date: string;
  closedBy: string;
  items: {
    itemId: string;
    closingCountLeft: number;
    deliveryIntake?: number;
  }[];
  notes?: string;
}): Promise<InventoryDailyClosing> {
  const db = await getDb();
  const now = new Date();
  const id = randomUUID();

  // 1. Fetch current items, damaged logs, intake logs, and theoretical depletion for this date
  const [allItems, damagedToday, intakesToday, theoretical] = await Promise.all([
    getInventoryItems(data.organizationId),
    getDamagedRecords(data.organizationId, { date: data.date }),
    getIntakeRecords(data.organizationId, { date: data.date }),
    calculateTheoreticalDepletion(data.organizationId, { dateStr: data.date }),
  ]);

  const itemsMap = new Map(allItems.map((i) => [i.id, i]));
  const damagedMap = new Map<string, number>();
  for (const dmg of damagedToday) {
    damagedMap.set(dmg.itemId, (damagedMap.get(dmg.itemId) || 0) + dmg.quantity);
  }

  const intakeMap = new Map<string, number>();
  for (const rec of intakesToday) {
    intakeMap.set(rec.itemId, (intakeMap.get(rec.itemId) || 0) + rec.quantity);
  }

  let totalUsageCostETB = 0;
  let totalDamagedCostETB = 0;
  let totalTheoreticalCostETB = 0;
  let totalUnexplainedVarianceCostETB = 0;

  const itemReports: ClosingItemReport[] = [];

  for (const input of data.items) {
    const item = itemsMap.get(input.itemId);
    if (!item) continue;

    const openingStock = item.currentStock;
    const intakeFromLog = intakeMap.get(item.id) || 0;
    const deliveryIntake = input.deliveryIntake !== undefined && input.deliveryIntake !== null
      ? Math.max(0, Number(input.deliveryIntake) || 0)
      : intakeFromLog;
    const damagedQty = damagedMap.get(item.id) || 0;
    const closingCountLeft = Math.max(0, Number(input.closingCountLeft) || 0);

    // Operational Usage = (Opening + Intake - Damaged) - ClosingCountLeft
    const expectedRemaining = Math.max(0, openingStock + deliveryIntake - damagedQty);
    const operationalUsage = Math.max(0, Math.round((expectedRemaining - closingCountLeft) * 1000) / 1000);
    const usageCostETB = Math.round(operationalUsage * item.unitCostETB * 100) / 100;
    const damagedCost = Math.round(damagedQty * item.unitCostETB * 100) / 100;

    // Theoretical Usage from POS Sales
    const theo = theoretical.depletionMap.get(item.id);
    const theoreticalUsage = theo ? Math.round(theo.theoreticalQty * 1000) / 1000 : 0;
    const unexplainedVariance = Math.round((operationalUsage - theoreticalUsage) * 1000) / 1000;
    const unexplainedVarianceCostETB = Math.round(unexplainedVariance * item.unitCostETB * 100) / 100;

    totalUsageCostETB += usageCostETB;
    totalDamagedCostETB += damagedCost;
    totalTheoreticalCostETB += Math.round(theoreticalUsage * item.unitCostETB * 100) / 100;
    totalUnexplainedVarianceCostETB += unexplainedVarianceCostETB;

    itemReports.push({
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      unit: item.unit,
      unitCostETB: item.unitCostETB,
      openingStock,
      deliveryIntake,
      estimatedUsage: operationalUsage,
      damagedQty,
      closingCountLeft,
      variance: operationalUsage,
      usageCostETB,
      lossETB: damagedCost,
      theoreticalUsage,
      unexplainedVariance,
      unexplainedVarianceCostETB,
    });

    // Update the inventory item's current stock to the verified closingCountLeft for tomorrow!
    await updateInventoryItem(data.organizationId, item.id, {
      currentStock: closingCountLeft,
    });
  }

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    date: data.date,
    closedBy: data.closedBy,
    closedAt: now,
    items: itemReports,
    totalUsageCostETB: Math.round(totalUsageCostETB * 100) / 100,
    totalLossETB: Math.round(totalDamagedCostETB * 100) / 100, // Only declared damaged is loss
    totalDamagedCostETB: Math.round(totalDamagedCostETB * 100) / 100,
    totalTheoreticalCostETB: Math.round(totalTheoreticalCostETB * 100) / 100,
    totalUnexplainedVarianceCostETB: Math.round(totalUnexplainedVarianceCostETB * 100) / 100,
    notes: data.notes?.trim() || "",
    status: "CLOSED",
    createdAt: now,
  };

  // Upsert daily closing
  await db.collection("inventory_daily_closings").updateOne(
    { organizationId: data.organizationId, date: data.date },
    { $set: doc },
    { upsert: true }
  );

  return doc;
}

/**
 * Get closing report for a specific date
 */
export async function getDailyClosingRecord(
  organizationId: string,
  dateStr: string
): Promise<InventoryDailyClosing | null> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { date: dateStr },
    ],
  };

  const doc = await db.collection("inventory_daily_closings").findOne(query);
  if (!doc) return null;

  return {
    id: String(doc.id || doc._id),
    organizationId: String(doc.organizationId),
    date: doc.date,
    closedBy: doc.closedBy,
    closedAt: new Date(doc.closedAt),
    items: doc.items || [],
    totalUsageCostETB: Number(doc.totalUsageCostETB) || 0,
    totalLossETB: Number(doc.totalDamagedCostETB ?? doc.totalLossETB) || 0,
    totalDamagedCostETB: Number(doc.totalDamagedCostETB) || 0,
    totalTheoreticalCostETB: Number(doc.totalTheoreticalCostETB) || 0,
    totalUnexplainedVarianceCostETB: Number(doc.totalUnexplainedVarianceCostETB) || 0,
    notes: doc.notes,
    status: doc.status || "CLOSED",
    createdAt: new Date(doc.createdAt),
  };
}

/**
 * Aggregate executive inventory loss & spoilage summary for Owner Analytics
 */
export async function getInventoryLossAnalytics(
  organizationId: string,
  startDateStr: string,
  endDateStr: string
) {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const [damages, closings] = await Promise.all([
    getDamagedRecords(organizationId, { startDate: startDateStr, endDate: endDateStr }),
    db
      .collection("inventory_daily_closings")
      .find({
        ...orgFilter,
        date: { $gte: startDateStr, $lte: endDateStr },
      })
      .toArray(),
  ]);

  let totalUsageCostETB = 0;
  let totalDamagedCostETB = 0;

  const reasonBreakdown: Record<string, { count: number; costETB: number }> = {
    EXPIRED_SPOILED: { count: 0, costETB: 0 },
    COOKING_ERROR: { count: 0, costETB: 0 },
    DROPPED_BROKEN: { count: 0, costETB: 0 },
    POWER_OUTAGE: { count: 0, costETB: 0 },
    SUPPLIER_DEFECT: { count: 0, costETB: 0 },
    OTHER: { count: 0, costETB: 0 },
  };

  for (const dmg of damages) {
    const cost = Number(dmg.estimatedCostETB) || 0;
    totalDamagedCostETB += cost;
    const r = dmg.reason || "OTHER";
    if (!reasonBreakdown[r]) {
      reasonBreakdown[r] = { count: 0, costETB: 0 };
    }
    reasonBreakdown[r].count += 1;
    reasonBreakdown[r].costETB += cost;
  }

  for (const c of closings) {
    totalUsageCostETB += Number(c.totalUsageCostETB) || 0;
  }

  // Build daily trend map across continuous date range
  const dailyMap: Record<string, { date: string; damagedETB: number; varianceLossETB: number; totalLossETB: number; usageETB: number }> = {};
  try {
    const s = new Date(startDateStr + "T00:00:00Z");
    const e = new Date(endDateStr + "T00:00:00Z");
    if (!isNaN(s.getTime()) && !isNaN(e.getTime()) && s <= e) {
      const cur = new Date(s);
      while (cur <= e) {
        const dStr = cur.toISOString().slice(0, 10);
        dailyMap[dStr] = { date: dStr, damagedETB: 0, varianceLossETB: 0, totalLossETB: 0, usageETB: 0 };
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
    }
  } catch (err) {
    console.error("Error generating continuous date range:", err);
  }
  
  for (const dmg of damages) {
    const d = dmg.date || "Unknown";
    if (!dailyMap[d]) dailyMap[d] = { date: d, damagedETB: 0, varianceLossETB: 0, totalLossETB: 0, usageETB: 0 };
    dailyMap[d].damagedETB += Number(dmg.estimatedCostETB) || 0;
    dailyMap[d].totalLossETB += Number(dmg.estimatedCostETB) || 0; // True loss is strictly damage/spoilage
  }

  for (const c of closings) {
    const d = c.date || "Unknown";
    if (!dailyMap[d]) dailyMap[d] = { date: d, damagedETB: 0, varianceLossETB: 0, totalLossETB: 0, usageETB: 0 };
    dailyMap[d].usageETB += Number(c.totalUsageCostETB) || 0;
  }

  const dailyTrend = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));

  return {
    totalLossETB: Math.round(totalDamagedCostETB * 100) / 100, // strictly damaged loss
    totalUsageCostETB: Math.round(totalUsageCostETB * 100) / 100, // operational usage
    totalDamagedCostETB: Math.round(totalDamagedCostETB * 100) / 100,
    damagesCount: damages.length,
    closingsCount: closings.length,
    reasonBreakdown: Object.entries(reasonBreakdown).map(([reason, val]) => ({
      reason,
      count: val.count,
      costETB: Math.round(val.costETB * 100) / 100,
      percent: totalDamagedCostETB > 0 ? Math.round((val.costETB / totalDamagedCostETB) * 100) : 0,
    })),
    recentDamages: damages.slice(0, 8).map((d: any) => ({
      id: String(d.id || d._id),
      itemName: d.itemName,
      date: d.date,
      quantity: d.quantity,
      unit: d.unit,
      costETB: d.estimatedCostETB,
      reason: d.reason,
      notes: d.notes,
      recordedBy: d.recordedBy,
    })),
    dailyTrend,
  };
}
