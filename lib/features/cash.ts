import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";
import {
  getInternationalDayBounds,
  getInternationalTimeInstance,
  toEthiopianTime,
} from "@/lib/time";
import { computeItemCost } from "@/lib/features/menu";
import { recordSystemActivity } from "@/lib/system-logger";

/** Get current date string (YYYY-MM-DD) in East Africa Time (UTC+3), independent of server timezone */
function getEATDateStr(now: Date = new Date()): string {
  const eatMs = now.getTime() + 3 * 60 * 60 * 1000;
  const eat = new Date(eatMs);
  return `${eat.getUTCFullYear()}-${String(eat.getUTCMonth() + 1).padStart(2, "0")}-${String(eat.getUTCDate()).padStart(2, "0")}`;
}

export type PettyCashCategory =
  | "CHARCOAL"
  | "LEMONS_ICE"
  | "DAIRY_MILK"
  | "CLEANING"
  | "SPICES"
  | "OTHER";

export type PettyCashNature = "INVENTORY_RESTOCK" | "OPERATING_EXPENSE";

export interface PettyCashOutflow {
  id: string;
  organizationId: string;
  amountETB: number;
  category: PettyCashCategory;
  nature: PettyCashNature;
  notes: string;
  recordedBy: string;
  createdAt: Date;
}

export interface ShiftZReport {
  id: string;
  organizationId: string;
  shiftNumber: number;
  cashierName: string;
  cashierRole?: string;
  openedAt: Date;
  closedAt: Date;
  durationMinutes?: number;
  openingFloatETB: number;
  cashSalesETB: number;
  telebirrSalesETB: number;
  chapaSalesETB: number;
  cbeBirrSalesETB?: number;
  roomChargeSalesETB?: number;
  totalSalesETB: number;
  pettyCashOutflowsETB: number;
  pettyCashRestockETB?: number;
  pettyCashOpexETB?: number;
  expectedCashETB: number;
  actualCashCountedETB: number;
  varianceETB: number; // positive = overage, negative = shortage
  // Financial intelligence: Cost & Profit
  cogsETB?: number;
  totalCostETB?: number;
  grossProfitETB?: number;
  netProfitETB?: number;
  profitMarginPercent?: number;
  ordersCount?: number;
  cafeSalesETB?: number;
  roomSalesETB?: number;
  // Denomination breakdown & cash drop
  cashDenominations?: {
    n200?: number;
    n100?: number;
    n50?: number;
    n10?: number;
    n5?: number;
    coins?: number;
  };
  retainedFloatETB?: number;
  safeDropETB?: number;
  unsettledOrdersCount?: number;
  unsettledOrdersAmountETB?: number;
  isAutoClosed?: boolean;
  notes?: string;
  createdAt: Date;
}

export interface VoidAuditLog {
  id: string;
  organizationId: string;
  orderId?: string;
  orderNumber?: number;
  tableNumber?: number;
  itemSummary: string;
  amountETB: number;
  reason: string;
  authorizedByManager: boolean;
  staffName: string;
  createdAt: Date;
}

/**
 * Record a petty cash outflow from the till
 */
export async function createPettyCashOutflow(data: {
  organizationId: string;
  amountETB: number;
  category: PettyCashCategory;
  nature?: PettyCashNature;
  notes: string;
  recordedBy?: string;
}): Promise<PettyCashOutflow> {
  const db = await getDb();
  const id = randomUUID();
  const now = new Date();

  // Automatic default nature based on category if not explicitly passed:
  // Restock: DAIRY_MILK, CHARCOAL, LEMONS_ICE, SPICES
  // OPEX: CLEANING, OTHER
  const defaultNature: PettyCashNature =
    data.category === "DAIRY_MILK" ||
    data.category === "CHARCOAL" ||
    data.category === "LEMONS_ICE" ||
    data.category === "SPICES"
      ? "INVENTORY_RESTOCK"
      : "OPERATING_EXPENSE";

  const nature = data.nature || defaultNature;

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    amountETB: Math.max(0, Number(data.amountETB) || 0),
    category: data.category,
    nature,
    notes: data.notes || "",
    recordedBy: data.recordedBy || "Cashier",
    createdAt: now,
  };

  await db.collection("petty_cash_outflows").insertOne(doc);

  recordSystemActivity({
    userId: data.recordedBy || "staff",
    userEmail: "cashier@cafe.local",
    userName: data.recordedBy || "Cashier",
    userRole: "cashier",
    organizationId: data.organizationId,
    module: "CASH_FLOW",
    action: "PETTY_CASH_OUTFLOW",
    method: "POST",
    path: "/api/cash/outflows",
    statusCode: 201,
    status: "SUCCESS",
    details: {
      outflowId: id,
      amountETB: doc.amountETB,
      category: doc.category,
      nature: doc.nature,
      notes: doc.notes,
    },
  }).catch(() => {});

  return doc;
}

/**
 * List petty cash outflows for today or a specific date/shift
 */
export async function getPettyCashOutflows(
  organizationId: string,
  options?: {
    dateStr?: string;
    todayOnly?: boolean;
    limit?: number;
  } | number
): Promise<PettyCashOutflow[]> {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const limit = typeof options === "number" ? options : options?.limit || 50;
  const query: any = { ...orgFilter };

  if (typeof options === "object") {
    if (options.dateStr) {
      const bounds = getInternationalDayBounds(options.dateStr);
      query.createdAt = { $gte: bounds.start, $lte: bounds.end };
    } else if (options.todayOnly) {
      const bounds = getInternationalDayBounds();
      query.createdAt = { $gte: bounds.start, $lte: bounds.end };
    }
  }

  const docs = await db
    .collection("petty_cash_outflows")
    .find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  return docs.map((d: any) => ({
    id: d.id || d._id.toString(),
    organizationId: d.organizationId,
    amountETB: Number(d.amountETB) || 0,
    category: d.category,
    nature: d.nature || "OPERATING_EXPENSE",
    notes: d.notes,
    recordedBy: d.recordedBy,
    createdAt: new Date(d.createdAt),
  }));
}

export function parseOperatingTime(timeStr: string = "07:00"): { hours: number; minutes: number } {
  const parts = (timeStr || "07:00").split(":").map(Number);
  const hours = isNaN(parts[0]) ? 7 : parts[0];
  const minutes = isNaN(parts[1]) ? 0 : parts[1];
  return { hours, minutes };
}

export async function getOrganizationOperatingHours(organizationId: string): Promise<{
  openingTime: string;
  closingTime: string;
}> {
  const db = await getDb();
  const org = await db.collection("organization").findOne({
    $or: [
      { id: organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ _id: new ObjectId(organizationId) }] : []),
    ],
  });

  const meta = org?.metadata || {};
  return {
    openingTime: meta.openingTime || "07:00",
    closingTime: meta.closingTime || "23:00",
  };
}

export interface ActiveShift {
  id: string;
  organizationId: string;
  shiftNumber: number;
  cashierName: string;
  cashierRole?: string;
  openingFloatETB: number;
  openedAt: Date;
  notes?: string;
  createdAt: Date;
}

/**
 * Check if an active shift is currently open for an organization.
 * Shifts do NOT auto-open; they must be explicitly opened by staff.
 */
export async function getActiveShift(organizationId: string): Promise<ActiveShift | null> {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const doc: any = await db.collection("active_shifts").findOne(orgFilter, { sort: { openedAt: -1 } });
  if (!doc) return null;

  return {
    id: doc.id || doc._id.toString(),
    organizationId: doc.organizationId,
    shiftNumber: Number(doc.shiftNumber) || 1,
    cashierName: doc.cashierName || "Cashier",
    cashierRole: doc.cashierRole || "Cashier",
    openingFloatETB: Number(doc.openingFloatETB) || 0,
    openedAt: new Date(doc.openedAt),
    notes: doc.notes || "",
    createdAt: new Date(doc.createdAt || doc.openedAt),
  };
}

/**
 * Explicitly open a new shift with an opening float and cashier name.
 * Prevents auto-opening; shift only runs when manually started.
 */
export async function openShift(data: {
  organizationId: string;
  cashierName?: string;
  cashierRole?: string;
  openingFloatETB: number;
  notes?: string;
}): Promise<ActiveShift> {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId: data.organizationId },
      ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : []),
    ],
  };

  // If already open, return the active shift
  const existing: any = await db.collection("active_shifts").findOne(orgFilter);
  if (existing) {
    return {
      id: existing.id || existing._id.toString(),
      organizationId: existing.organizationId,
      shiftNumber: Number(existing.shiftNumber) || 1,
      cashierName: existing.cashierName || "Cashier",
      cashierRole: existing.cashierRole || "Cashier",
      openingFloatETB: Number(existing.openingFloatETB) || 0,
      openedAt: new Date(existing.openedAt),
      notes: existing.notes || "",
      createdAt: new Date(existing.createdAt || existing.openedAt),
    };
  }

  const now = new Date();
  const todayBounds = getInternationalDayBounds(getEATDateStr(now));

  // Determine shift sequence number for today
  const countToday = await db.collection("shift_z_reports").countDocuments({
    ...orgFilter,
    createdAt: { $gte: todayBounds.start, $lte: todayBounds.end },
  });

  // If opening float was not specified or 0, check if previous closed shift left a retainedFloatETB
  let floatETB = Number(data.openingFloatETB);
  if (isNaN(floatETB) || floatETB <= 0) {
    const lastShift: any = await db.collection("shift_z_reports").findOne(
      { ...orgFilter, createdAt: { $gte: todayBounds.start, $lte: todayBounds.end } },
      { sort: { closedAt: -1 } }
    );
    if (lastShift && typeof lastShift.retainedFloatETB === "number" && lastShift.retainedFloatETB > 0) {
      floatETB = lastShift.retainedFloatETB;
    } else {
      floatETB = Math.max(0, floatETB || 0);
    }
  }

  const id = randomUUID();
  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    shiftNumber: countToday + 1,
    cashierName: data.cashierName || "Cashier",
    cashierRole: data.cashierRole || "Cashier",
    openingFloatETB: Math.max(0, floatETB),
    openedAt: now,
    notes: data.notes || "",
    createdAt: now,
  };

  await db.collection("active_shifts").insertOne(doc);
  return {
    ...doc,
    openedAt: now,
    createdAt: now,
  };
}

/**
 * Calculate live shift metrics (cash sales, telebirr, outflows) for drawer balancing
 * Automatically resets on each new calendar day and after any closed Shift Z-Report!
 */
export async function calculateCurrentShiftSummary(
  organizationId: string,
  options?:
    | {
        sinceDate?: Date;
        dateStr?: string; // YYYY-MM-DD
        skipAutoLifecycle?: boolean;
      }
    | Date
): Promise<{
  cashSalesETB: number;
  telebirrSalesETB: number;
  chapaSalesETB: number;
  cbeBirrSalesETB: number;
  roomChargeSalesETB: number;
  totalSalesETB: number;
  tenderBreakdown: {
    cash: number;
    telebirr: number;
    chapa: number;
    cbeBirr: number;
    roomCharge: number;
  };
  // Cost & Profit metrics
  cogsETB: number;
  totalCostETB: number;
  grossProfitETB: number;
  netProfitETB: number;
  profitMarginPercent: number;
  totalOrdersCount: number;
  avgTicketETB: number;
  durationMinutes: number;
  cafeSalesETB: number;
  cafeOrdersCount: number;
  cafeSharePercent: number;
  roomSalesETB: number;
  roomStaysCount: number;
  roomSharePercent: number;
  roomAccommodationSalesETB: number;
  roomServiceSalesETB: number;
  roomServiceOrdersCount: number;
  pettyCashOutflowsETB: number;
  pettyCashRestockETB: number;
  pettyCashOpexETB: number;
  expectedCashInDrawerETB: number;
  shiftOpenedAt: Date;
  shiftNumber: number;
  dateStr: string;
  isClosedForDay: boolean;
  voidedTicketsCount: number;
  voidedAmountETB: number;
  unsettledOrdersCount: number;
  unsettledOrdersAmountETB: number;
  openingTime: string;
  closingTime: string;
  autoCloseDeadline: string;
  isOutsideOperatingHours: boolean;
  isOpen: boolean;
  activeShift?: ActiveShift | null;
}> {
  const db = await getDb();

  let sinceDate: Date | undefined;
  let targetDateStr: string | undefined;
  let skipAutoLifecycle = false;

  if (options instanceof Date) {
    sinceDate = options;
  } else if (options && typeof options === "object") {
    sinceDate = options.sinceDate;
    targetDateStr = options.dateStr;
    skipAutoLifecycle = Boolean(options.skipAutoLifecycle);
  }

  const now = new Date();
  const todayDateStr = getEATDateStr(now); // EAT (UTC+3) — consistent with client
  const isHistoricalDate = Boolean(targetDateStr && targetDateStr !== todayDateStr);

  const effectiveDateStr = targetDateStr || todayDateStr;
  const dayBounds = getInternationalDayBounds(effectiveDateStr);

  const hours = await getOrganizationOperatingHours(organizationId);
  const openParts = parseOperatingTime(hours.openingTime);
  const closeParts = parseOperatingTime(hours.closingTime);

  const serverOpeningTime = getInternationalTimeInstance(
    effectiveDateStr,
    openParts.hours,
    openParts.minutes
  );
  const todayClose = getInternationalTimeInstance(
    effectiveDateStr,
    closeParts.hours,
    closeParts.minutes,
    closeParts.hours < openParts.hours ? 1 : 0
  );
  const todayCloseDeadline = new Date(todayClose.getTime() + 40 * 60 * 1000);

  const isOutsideOperatingHours = now < serverOpeningTime || now >= todayCloseDeadline;

  let start: Date;
  let end: Date;
  let shiftNumber = 1;
  let isClosedForDay = false;

  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const activeShift = await getActiveShift(organizationId);
  const isOpen = Boolean(activeShift);

  // Find the most recent closed shift for today to determine when the unassigned window began
  const lastShiftToday: any = await db.collection("shift_z_reports").findOne(
    { ...orgFilter, createdAt: { $gte: dayBounds.start, $lte: dayBounds.end } },
    { sort: { closedAt: -1 } }
  );

  const fallbackOpeningTime = lastShiftToday?.closedAt
    ? new Date(lastShiftToday.closedAt)
    : (serverOpeningTime > now ? now : serverOpeningTime);

  if (isHistoricalDate && targetDateStr) {
    // Isolated historical date: strictly 00:00:00 to 23:59:59 of that date in EAT
    start = dayBounds.start;
    end = dayBounds.end;
    isClosedForDay = true;
  } else if (sinceDate) {
    start = sinceDate;
    end = dayBounds.end;
    shiftNumber = activeShift?.shiftNumber || (lastShiftToday ? Number(lastShiftToday.shiftNumber) + 1 : 1);
  } else if (activeShift) {
    // An active shift was explicitly opened by cashier
    start = new Date(activeShift.openedAt);
    end = dayBounds.end;
    shiftNumber = activeShift.shiftNumber;
  } else {
    // Grounded in canonical server opening time
    start = fallbackOpeningTime;
    end = dayBounds.end;
    shiftNumber = (lastShiftToday ? Number(lastShiftToday.shiftNumber) || 1 : 0) + 1;
  }

  const dateFilter = { $gte: start, $lte: end };

  // 1. Paid orders in this shift/day:
  // Match either by explicit shiftId (if active shift exists) OR paidAt within shift window.
  // Fall back to createdAt for legacy orders without paidAt.
  const paidOrderFilter: any = {
    ...orgFilter,
    status: "PAID",
    $or: [
      ...(activeShift?.id ? [{ shiftId: activeShift.id }] : []),
      { paidAt: dateFilter },
      { paidAt: { $exists: false }, createdAt: dateFilter },
    ],
  };

  const orders = await db
    .collection("orders")
    .find(paidOrderFilter)
    .toArray();

  // 1b. Check currently active/unsettled orders to warn cashier before closing
  const unsettledOrders = await db
    .collection("orders")
    .find({
      ...orgFilter,
      status: "ACTIVE",
    })
    .toArray();

  const unsettledOrdersCount = unsettledOrders.length;
  const unsettledOrdersAmountETB = Math.round(
    unsettledOrders.reduce((sum: number, o: any) => sum + (Number(o.totalETB) || 0), 0) * 100
  ) / 100;

  // 1c. Hotel room bookings & stays in this shift/day
  const roomBookings = await db
    .collection("room_bookings")
    .find({
      ...orgFilter,
      createdAt: dateFilter,
    })
    .toArray();

  let cashSalesETB = 0;
  let telebirrSalesETB = 0;
  let chapaSalesETB = 0;
  let cbeBirrSalesETB = 0;
  let roomChargeSalesETB = 0;

  let cafeSalesETB = 0;
  let cafeOrdersCount = 0;
  let roomServiceSalesETB = 0;
  let roomServiceOrdersCount = 0;

  for (const o of orders) {
    const total = Number(o.totalETB) || 0;
    const isRoom = o.orderType === "ROOM_SERVICE" || Boolean(o.roomNumber);

    if (isRoom) {
      roomServiceSalesETB += total;
      roomServiceOrdersCount += 1;
    } else {
      cafeSalesETB += total;
      cafeOrdersCount += 1;
    }

    const pm = (o.paymentMethod || "CASH").toUpperCase();
    if (pm === "CASH") {
      cashSalesETB += total;
    } else if (pm === "CHAPA" || pm === "CHAPA_CARD" || pm === "CARD") {
      chapaSalesETB += total;
    } else if (pm === "CBE_BIRR") {
      cbeBirrSalesETB += total;
    } else if (pm === "ROOM_CHARGE") {
      roomChargeSalesETB += total;
    } else {
      telebirrSalesETB += total;
    }
  }

  let roomAccommodationSalesETB = 0;
  const roomStaysCount = roomBookings.length;

  for (const b of roomBookings) {
    const stayRev = Number(b.totalSettledETB) || Number(b.advanceDepositETB) || Number(b.nightlyRateETB) || 0;
    roomAccommodationSalesETB += stayRev;

    const pm = (b.paymentMethod || "TELEBIRR").toUpperCase();
    if (pm === "CASH") {
      cashSalesETB += stayRev;
    } else if (pm === "CHAPA" || pm === "CARD") {
      chapaSalesETB += stayRev;
    } else if (pm === "CBE_BIRR") {
      cbeBirrSalesETB += stayRev;
    } else if (pm === "ROOM_CHARGE") {
      roomChargeSalesETB += stayRev;
    } else {
      telebirrSalesETB += stayRev;
    }
  }

  // Combined room revenue = accommodation stays + room service in-room dining
  const roomSalesETB = roomAccommodationSalesETB + roomServiceSalesETB;
  const totalSalesETB = cafeSalesETB + roomSalesETB;
  const cafeSharePercent = totalSalesETB > 0 ? Math.round((cafeSalesETB / totalSalesETB) * 100) : 0;
  const roomSharePercent = totalSalesETB > 0 ? 100 - cafeSharePercent : 0;

  // 2. Petty cash outflows in this shift/day
  const outflows = await db
    .collection("petty_cash_outflows")
    .find({
      ...orgFilter,
      createdAt: dateFilter,
    })
    .toArray();

  let pettyCashOutflowsETB = 0;
  let pettyCashRestockETB = 0;
  let pettyCashOpexETB = 0;

  for (const o of outflows) {
    const amt = Number(o.amountETB) || 0;
    pettyCashOutflowsETB += amt;
    const nature = o.nature || (
      o.category === "DAIRY_MILK" || o.category === "CHARCOAL" || o.category === "LEMONS_ICE" || o.category === "SPICES"
        ? "INVENTORY_RESTOCK"
        : "OPERATING_EXPENSE"
    );
    if (nature === "INVENTORY_RESTOCK") {
      pettyCashRestockETB += amt;
    } else {
      pettyCashOpexETB += amt;
    }
  }

  // 3. Void logs in this shift/day
  const voidLogs = await db
    .collection("void_audit_logs")
    .find({
      ...orgFilter,
      createdAt: dateFilter,
    })
    .toArray();

  const voidedTicketsCount = voidLogs.length;
  const voidedAmountETB = voidLogs.reduce(
    (acc: number, v: any) => acc + (Number(v.amountETB) || 0),
    0
  );

  const expectedCashInDrawerETB = cashSalesETB - pettyCashOutflowsETB;

  // 4. Calculate COGS (Cost of Goods Sold) and Profit using 3-Tier Enterprise Costing
  const [menuItems, inventoryItems] = await Promise.all([
    db.collection("menu_items").find(orgFilter).toArray(),
    db.collection("inventory_items").find(orgFilter).toArray(),
  ]);

  const invMap = new Map<string, { unitCostETB: number }>();
  for (const inv of inventoryItems) {
    invMap.set(String(inv.id || inv._id), { unitCostETB: Number(inv.unitCostETB) || 0 });
  }

  const menuMap = new Map<string, any>();
  for (const m of menuItems) {
    menuMap.set(String(m.id || m._id), m);
    if (m.nameEn) menuMap.set(m.nameEn.toLowerCase().trim(), m);
  }

  let cogsETB = 0;
  for (const o of orders) {
    if (Array.isArray(o.items) && o.items.length > 0) {
      for (const it of o.items) {
        const qty = Number(it.quantity) || 1;
        const price = Number(it.priceETB) || 0;
        const lineTotal = price * qty;
        const menuItem = menuMap.get(String(it.menuItemId || it.id)) || (it.nameEn ? menuMap.get(it.nameEn.toLowerCase().trim()) : null);

        if (menuItem) {
          const costComp = computeItemCost(
            {
              priceETB: price,
              station: menuItem.station || it.station || "KITCHEN",
              recipe: menuItem.recipe,
              targetCostETB: menuItem.targetCostETB,
            },
            invMap
          );
          cogsETB += costComp.costETB * qty;
        } else {
          const station = (it.station || "KITCHEN").toUpperCase();
          const costRatio = station === "BUTCHER" ? 0.40 : station === "BAR" ? 0.28 : 0.35;
          cogsETB += lineTotal * costRatio;
        }
      }
    } else {
      cogsETB += (Number(o.totalETB) || 0) * 0.35;
    }
  }

  // Room amenities, housekeeping & linen laundry cost estimate (10% of room accommodation revenue)
  cogsETB += roomAccommodationSalesETB * 0.10;
  cogsETB = Math.round(cogsETB * 100) / 100;

  // Crucial Accounting Fix:
  // Gross Profit = Total Sales - COGS
  // Net Operating Profit = Gross Profit - Operating Expenses (OPEX)
  // Petty cash spent on inventory restock is working capital (inventory asset), NOT an OPEX deduction, because its cost is already realized via COGS!
  const totalCostETB = Math.round((cogsETB + pettyCashOpexETB) * 100) / 100;
  const grossProfitETB = Math.round((totalSalesETB - cogsETB) * 100) / 100;
  const netProfitETB = Math.round((grossProfitETB - pettyCashOpexETB) * 100) / 100;
  const profitMarginPercent = totalSalesETB > 0 ? Math.round((netProfitETB / totalSalesETB) * 1000) / 10 : 0;
  const totalOrdersCount = cafeOrdersCount + roomStaysCount + roomServiceOrdersCount;
  const avgTicketETB = totalOrdersCount > 0 ? Math.round(totalSalesETB / totalOrdersCount) : 0;

  const activeDurationEndTime = isHistoricalDate ? end.getTime() : now.getTime();
  const durationMinutes = Math.max(1, Math.round((activeDurationEndTime - start.getTime()) / (1000 * 60)));

  return {
    cashSalesETB,
    telebirrSalesETB,
    chapaSalesETB,
    cbeBirrSalesETB,
    roomChargeSalesETB,
    totalSalesETB,
    tenderBreakdown: {
      cash: cashSalesETB,
      telebirr: telebirrSalesETB,
      chapa: chapaSalesETB,
      cbeBirr: cbeBirrSalesETB,
      roomCharge: roomChargeSalesETB,
    },
    cogsETB,
    totalCostETB,
    grossProfitETB,
    netProfitETB,
    profitMarginPercent,
    totalOrdersCount,
    avgTicketETB,
    durationMinutes,
    // Explicit Stream Origin: Cafe vs Hotel Rooms
    cafeSalesETB,
    cafeOrdersCount,
    cafeSharePercent,
    roomSalesETB,
    roomStaysCount,
    roomSharePercent,
    roomAccommodationSalesETB,
    roomServiceSalesETB,
    roomServiceOrdersCount,
    pettyCashOutflowsETB,
    pettyCashRestockETB,
    pettyCashOpexETB,
    expectedCashInDrawerETB,
    shiftOpenedAt: isOpen && activeShift ? activeShift.openedAt : (isHistoricalDate ? start : fallbackOpeningTime),
    shiftNumber,
    dateStr: targetDateStr || todayDateStr,
    isClosedForDay,
    voidedTicketsCount,
    voidedAmountETB,
    unsettledOrdersCount,
    unsettledOrdersAmountETB,
    openingTime: hours.openingTime,
    closingTime: hours.closingTime,
    autoCloseDeadline: toEthiopianTime(todayCloseDeadline).western24h,
    isOutsideOperatingHours,
    isOpen,
    activeShift: activeShift || null,
  };
}

/**
 * Finalize an End-of-Shift Z-Report with cash variance
 */
export async function closeShiftZReport(data: {
  organizationId: string;
  cashierName?: string;
  cashierRole?: string;
  openingFloatETB: number;
  actualCashCountedETB: number;
  cashDenominations?: {
    n200?: number;
    n100?: number;
    n50?: number;
    n10?: number;
    n5?: number;
    coins?: number;
  };
  retainedFloatETB?: number;
  safeDropETB?: number;
  notes?: string;
  isAutoClosed?: boolean;
}): Promise<ShiftZReport> {
  const db = await getDb();
  const now = new Date();
  const dateStr = getEATDateStr(now); // EAT (UTC+3) date, not UTC
  const dayBounds = getInternationalDayBounds(dateStr);

  const orgFilter = {
    $or: [
      { organizationId: data.organizationId },
      ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : []),
    ],
  };

  const activeShift = await getActiveShift(data.organizationId);

  // Canonical server operating opening time for today in EAT
  const hours = await getOrganizationOperatingHours(data.organizationId);
  const openParts = parseOperatingTime(hours.openingTime);
  const serverOpeningTime = getInternationalTimeInstance(dateStr, openParts.hours, openParts.minutes);

  // Check if prior shift was closed today
  const lastShiftToday: any = await db.collection("shift_z_reports").findOne(
    { ...orgFilter, createdAt: { $gte: dayBounds.start, $lte: dayBounds.end } },
    { sort: { closedAt: -1 } }
  );

  const fallbackOpeningTime = lastShiftToday?.closedAt
    ? new Date(lastShiftToday.closedAt)
    : (serverOpeningTime > now ? now : serverOpeningTime);

  const shiftOpenedAt = activeShift ? new Date(activeShift.openedAt) : fallbackOpeningTime;

  // Shift count for sequence number today
  const countToday = await db.collection("shift_z_reports").countDocuments({
    ...orgFilter,
    createdAt: { $gte: dayBounds.start, $lte: dayBounds.end },
  });

  const summary = await calculateCurrentShiftSummary(data.organizationId, {
    sinceDate: shiftOpenedAt,
  });

  const openingFloat = data.openingFloatETB !== undefined && !isNaN(Number(data.openingFloatETB))
    ? Math.max(0, Number(data.openingFloatETB) || 0)
    : (activeShift ? activeShift.openingFloatETB : 0);

  const actualCount = Math.max(0, Number(data.actualCashCountedETB) || 0);

  // Expected cash in drawer = Opening Float + Cash Sales - Petty Cash Outflows
  const expectedCashETB = openingFloat + summary.cashSalesETB - summary.pettyCashOutflowsETB;
  const varianceETB = actualCount - expectedCashETB;

  const durationMinutes = Math.max(
    1,
    Math.round((now.getTime() - new Date(shiftOpenedAt).getTime()) / (1000 * 60))
  );

  const shortageDeduction = varianceETB < 0 ? Math.abs(varianceETB) : 0;
  const netProfitETB = Math.round((summary.grossProfitETB - summary.pettyCashOpexETB - shortageDeduction) * 100) / 100;
  const profitMarginPercent = summary.totalSalesETB > 0 ? Math.round((netProfitETB / summary.totalSalesETB) * 1000) / 10 : 0;

  const retainedFloatETB = data.retainedFloatETB !== undefined && !isNaN(Number(data.retainedFloatETB))
    ? Math.max(0, Number(data.retainedFloatETB))
    : openingFloat;

  const safeDropETB = data.safeDropETB !== undefined && !isNaN(Number(data.safeDropETB))
    ? Math.max(0, Number(data.safeDropETB))
    : Math.max(0, actualCount - retainedFloatETB);

  const id = randomUUID();
  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    date: dateStr,
    shiftNumber: activeShift ? activeShift.shiftNumber : (countToday + 1),
    cashierName: data.cashierName || activeShift?.cashierName || "Cashier",
    cashierRole: data.cashierRole || activeShift?.cashierRole || "Cashier",
    openedAt: shiftOpenedAt,
    closedAt: now,
    durationMinutes,
    openingFloatETB: openingFloat,
    cashSalesETB: summary.cashSalesETB,
    telebirrSalesETB: summary.telebirrSalesETB,
    chapaSalesETB: summary.chapaSalesETB,
    cbeBirrSalesETB: summary.cbeBirrSalesETB,
    roomChargeSalesETB: summary.roomChargeSalesETB,
    totalSalesETB: summary.totalSalesETB,
    cafeSalesETB: summary.cafeSalesETB,
    roomSalesETB: summary.roomSalesETB,
    pettyCashOutflowsETB: summary.pettyCashOutflowsETB,
    pettyCashRestockETB: summary.pettyCashRestockETB,
    pettyCashOpexETB: summary.pettyCashOpexETB,
    expectedCashETB,
    actualCashCountedETB: actualCount,
    varianceETB,
    cashDenominations: data.cashDenominations || null,
    retainedFloatETB,
    safeDropETB,
    unsettledOrdersCount: (summary as any).unsettledOrdersCount || 0,
    unsettledOrdersAmountETB: (summary as any).unsettledOrdersAmountETB || 0,
    // Financial Intelligence: Cost & Profit
    cogsETB: summary.cogsETB,
    totalCostETB: summary.totalCostETB,
    grossProfitETB: summary.grossProfitETB,
    netProfitETB,
    profitMarginPercent,
    ordersCount: summary.totalOrdersCount,
    isAutoClosed: Boolean(data.isAutoClosed),
    notes: data.notes || "",
    createdAt: now,
  };

  await db.collection("shift_z_reports").insertOne(doc);
  // Clear any active shift session - shifts do NOT auto-open!
  await db.collection("active_shifts").deleteMany(orgFilter);
  return doc;
}

/**
 * Get past shift Z-reports
 */
export async function getShiftZReports(
  organizationId: string,
  options?: { dateStr?: string; limit?: number }
): Promise<ShiftZReport[]> {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const query: any = { ...orgFilter };
  if (options?.dateStr) {
    query.date = options.dateStr;
  }

  const docs = await db
    .collection("shift_z_reports")
    .find(query)
    .sort({ closedAt: -1 })
    .limit(options?.limit || 20)
    .toArray();

  return docs.map((d: any) => {
    const totalSales = Number(d.totalSalesETB) || 0;
    const pettyOutflows = Number(d.pettyCashOutflowsETB) || 0;
    const variance = Number(d.varianceETB) || 0;
    const cogs = d.cogsETB !== undefined ? Number(d.cogsETB) : Math.round(totalSales * 0.35 * 100) / 100;
    const totalCost = d.totalCostETB !== undefined ? Number(d.totalCostETB) : Math.round((cogs + pettyOutflows) * 100) / 100;
    const grossProfit = d.grossProfitETB !== undefined ? Number(d.grossProfitETB) : Math.round((totalSales - cogs) * 100) / 100;
    const shortageDeduction = variance < 0 ? Math.abs(variance) : 0;
    const netProfit = d.netProfitETB !== undefined ? Number(d.netProfitETB) : Math.round((grossProfit - pettyOutflows - shortageDeduction) * 100) / 100;
    const profitMargin = totalSales > 0 ? Math.round((netProfit / totalSales) * 1000) / 10 : 0;
    const openedAt = new Date(d.openedAt);
    const closedAt = new Date(d.closedAt);
    const durationMinutes = d.durationMinutes !== undefined
      ? Number(d.durationMinutes)
      : Math.max(1, Math.round((closedAt.getTime() - openedAt.getTime()) / (1000 * 60)));

    return {
      id: d.id || d._id.toString(),
      organizationId: d.organizationId,
      shiftNumber: Number(d.shiftNumber) || 1,
      cashierName: d.cashierName || "Cashier",
      cashierRole: d.cashierRole || "Cashier",
      openedAt,
      closedAt,
      durationMinutes,
      openingFloatETB: Number(d.openingFloatETB) || 0,
      cashSalesETB: Number(d.cashSalesETB) || 0,
      telebirrSalesETB: Number(d.telebirrSalesETB) || 0,
      chapaSalesETB: Number(d.chapaSalesETB) || 0,
      cbeBirrSalesETB: Number(d.cbeBirrSalesETB) || 0,
      roomChargeSalesETB: Number(d.roomChargeSalesETB) || 0,
      totalSalesETB: totalSales,
      cafeSalesETB: Number(d.cafeSalesETB) || 0,
      roomSalesETB: Number(d.roomSalesETB) || 0,
      pettyCashOutflowsETB: pettyOutflows,
      expectedCashETB: Number(d.expectedCashETB) || 0,
      actualCashCountedETB: Number(d.actualCashCountedETB) || 0,
      varianceETB: variance,
      cogsETB: cogs,
      totalCostETB: totalCost,
      grossProfitETB: grossProfit,
      netProfitETB: netProfit,
      profitMarginPercent: profitMargin,
      ordersCount: Number(d.ordersCount) || 0,
      cashDenominations: d.cashDenominations || null,
      retainedFloatETB: Number(d.retainedFloatETB) || 0,
      safeDropETB: Number(d.safeDropETB) || 0,
      unsettledOrdersCount: Number(d.unsettledOrdersCount) || 0,
      unsettledOrdersAmountETB: Number(d.unsettledOrdersAmountETB) || 0,
      isAutoClosed: Boolean(d.isAutoClosed || d.cashierRole === "Automated System"),
      notes: d.notes,
      createdAt: new Date(d.createdAt),
    };
  });
}

/**
 * Delete a specific Shift Z-report (e.g. test or dummy report removal by owner)
 * Protected: Requires explicit owner override authorization
 */
export async function deleteShiftZReport(
  id: string,
  organizationId: string,
  isOwnerAuthorized: boolean = false
): Promise<boolean> {
  if (!isOwnerAuthorized) {
    throw new Error("Financial Compliance Guard: Shift Z-Reports are legal audit records and cannot be deleted.");
  }
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const query: any = {
    $and: [
      {
        $or: [
          { id },
          { _id: id },
          ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : []),
        ],
      },
      orgFilter,
    ],
  };

  const res = await db.collection("shift_z_reports").deleteOne(query);

  return res.deletedCount > 0;
}

/**
 * Log a ticket or item void into the permanent audit trail
 */
export async function recordVoidAudit(data: {
  organizationId: string;
  orderId?: string;
  orderNumber?: number;
  tableNumber?: number;
  itemSummary: string;
  amountETB: number;
  reason: string;
  staffName?: string;
}): Promise<VoidAuditLog> {
  const db = await getDb();
  const id = randomUUID();
  const now = new Date();

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    orderId: data.orderId,
    orderNumber: data.orderNumber,
    tableNumber: data.tableNumber,
    itemSummary: data.itemSummary,
    amountETB: Number(data.amountETB) || 0,
    reason: data.reason || "Staff void",
    authorizedByManager: true,
    staffName: data.staffName || "Staff",
    createdAt: now,
  };

  await db.collection("void_audit_logs").insertOne(doc);

  recordSystemActivity({
    userId: data.staffName || "manager",
    userEmail: "manager@cafe.local",
    userName: data.staffName || "Manager",
    userRole: "manager",
    organizationId: data.organizationId,
    module: "CASH_FLOW",
    action: "ORDER_VOIDED",
    method: "POST",
    path: "/api/cash/void-log",
    statusCode: 201,
    status: "WARNING",
    details: {
      orderNumber: data.orderNumber,
      tableNumber: data.tableNumber,
      itemSummary: data.itemSummary,
      amountETB: data.amountETB,
      reason: data.reason,
    },
  }).catch(() => {});

  return doc;
}

/**
 * Get recent void audit logs for manager inspection
 */
export async function getVoidAuditLogs(
  organizationId: string,
  limit: number = 30
): Promise<VoidAuditLog[]> {
  const db = await getDb();
  const query = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const docs = await db
    .collection("void_audit_logs")
    .find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  return docs.map((d: any) => ({
    id: d.id || d._id.toString(),
    organizationId: d.organizationId,
    orderId: d.orderId,
    orderNumber: d.orderNumber,
    tableNumber: d.tableNumber,
    itemSummary: d.itemSummary,
    amountETB: Number(d.amountETB) || 0,
    reason: d.reason,
    authorizedByManager: d.authorizedByManager,
    staffName: d.staffName,
    createdAt: new Date(d.createdAt),
  }));
}
