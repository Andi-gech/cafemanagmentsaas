import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { getInventoryLossAnalytics } from "./inventory";
import { toEthiopianTime, getInternationalTodayDateStr } from "@/lib/time";

export type AnalyticsTimeframe = "today" | "7d" | "30d";

export interface AnalyticsKpis {
  grossRevenueETB: number;
  growthRatePercent: number;
  ordersCount: number;
  avgOrderValueETB: number;

  // Stream Breakdown: Cafe vs Hotel Rooms
  cafeRevenueETB: number;
  cafeOrdersCount: number;
  cafeSharePercent: number;

  roomRevenueETB: number;
  roomBookingsCount: number;
  roomSharePercent: number;
  roomAccommodationRevenueETB: number;
  roomServiceRevenueETB: number;
  roomServiceCount: number;

  dineInRevenueETB: number;
  dineInCount: number;
  totalServiceChargeETB: number;
  totalVatETB: number;
  totalInventoryLossETB: number;
  totalDamagedCostETB: number;
  meatIntakeKg: number;
  meatSoldKg: number;
  meatShrinkagePercent: number;
  digitalPaymentSharePercent: number;
  cashSharePercent: number;
}

export interface RevenueTrendPoint {
  dateStr: string;
  label: string;
  revenueETB: number;
  ordersCount: number;
  cafeETB: number;
  roomETB: number;
  roomAccommodationETB: number;
  roomServiceETB: number;
  dineInETB: number;
}

export interface HourlyDistributionPoint {
  hour: number;
  label: string;
  revenueETB: number;
  ordersCount: number;
}

export interface PaymentMethodShare {
  method: string;
  label: string;
  amountETB: number;
  count: number;
  percent: number;
  color: string;
}

export interface TopDishItem {
  nameEn: string;
  nameAm?: string;
  category: string;
  quantitySold: number;
  revenueETB: number;
  percentOfFoodSales: number;
}

export interface MeatYieldDay {
  dateStr: string;
  label: string;
  intakeKg: number;
  soldKg: number;
  remainingKg: number;
  shrinkageKg: number;
  shrinkagePercent: number;
  status: "NORMAL" | "MODERATE" | "HIGH_LOSS";
}

export interface CategoryBreakdown {
  category: string;
  label: string;
  amountETB: number;
  percent: number;
  color: string;
}

export interface OwnerAnalyticsReport {
  timeframe: AnalyticsTimeframe;
  generatedAt: string;
  kpis: AnalyticsKpis;
  revenueTrend: RevenueTrendPoint[];
  hourlyDistribution: HourlyDistributionPoint[];
  paymentMethods: PaymentMethodShare[];
  topSellingDishes: TopDishItem[];
  meatYieldHistory: MeatYieldDay[];
  categoryBreakdown: CategoryBreakdown[];
  inventorySummary: {
    totalLossETB: number;
    totalDamagedCostETB: number;
    damagesCount: number;
    closingsCount: number;
    reasonBreakdown: { reason: string; count: number; costETB: number; percent: number }[];
    recentDamages: any[];
  };
}

export async function getOwnerAnalytics(
  organizationId: string,
  timeframe: AnalyticsTimeframe = "7d"
): Promise<OwnerAnalyticsReport> {
  const db = await getDb();
  const now = new Date();

  // 1. Calculate Date Range Bounds
  const daysBack = timeframe === "today" ? 1 : timeframe === "7d" ? 7 : 30;
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() - (daysBack - 1));
  startDate.setHours(0, 0, 0, 0);

  const previousStartDate = new Date(startDate);
  previousStartDate.setDate(previousStartDate.getDate() - daysBack);

  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  // 2. Query Orders and Room Bookings within timeframe strictly from DB
  const [orders, previousOrders, roomBookings, previousRoomBookings, meatLogs, menuItems] = await Promise.all([
    db
      .collection("orders")
      .find({
        ...orgFilter,
        createdAt: { $gte: startDate },
      })
      .toArray(),
    db
      .collection("orders")
      .find({
        ...orgFilter,
        createdAt: { $gte: previousStartDate, $lt: startDate },
      })
      .toArray(),
    db
      .collection("room_bookings")
      .find({
        ...orgFilter,
        createdAt: { $gte: startDate },
      })
      .toArray(),
    db
      .collection("room_bookings")
      .find({
        ...orgFilter,
        createdAt: { $gte: previousStartDate, $lt: startDate },
      })
      .toArray(),
    db
      .collection("meat_logs")
      .find({
        ...orgFilter,
        createdAt: { $gte: startDate },
      })
      .sort({ date: 1 })
      .toArray(),
    db
      .collection("menu_items")
      .find(orgFilter)
      .toArray(),
  ]);

  // Build menu item category lookup
  const categoryMap: Record<string, string> = {};
  for (const m of menuItems) {
    if (m.id) categoryMap[String(m.id)] = m.category || "OTHER";
    if (m._id) categoryMap[String(m._id)] = m.category || "OTHER";
    if (m.nameEn) categoryMap[m.nameEn.toLowerCase().trim()] = m.category || "OTHER";
  }

  // 3. Compute High-Level Totals Strictly from Database Orders & Room Bookings
  let grossRevenueETB = 0;
  let roomServiceRevenueETB = 0;
  let dineInRevenueETB = 0;
  let roomServiceCount = 0;
  let dineInCount = 0;
  let roomAccommodationRevenueETB = 0;
  const roomBookingsCount = roomBookings.length;
  let totalServiceChargeETB = 0;
  let totalVatETB = 0;

  const paymentMethodMap: Record<string, { amount: number; count: number }> = {
    TELEBIRR: { amount: 0, count: 0 },
    CASH: { amount: 0, count: 0 },
    CBE_BIRR: { amount: 0, count: 0 },
    ROOM_CHARGE: { amount: 0, count: 0 },
  };

  const dishMap: Record<string, { nameEn: string; nameAm?: string; qty: number; revenue: number; station: string }> = {};
  const catSales: Record<string, number> = {};

  // Hourly map: 06:00 to 23:00 (18 hours)
  const hourlyBuckets: Record<number, { revenue: number; count: number }> = {};
  for (let h = 6; h <= 23; h++) {
    hourlyBuckets[h] = { revenue: 0, count: 0 };
  }

  // Daily map: key = YYYY-MM-DD
  const dailyBuckets: Record<
    string,
    { revenue: number; count: number; roomService: number; dineIn: number; roomAccommodation: number; cafe: number; room: number }
  > = {};
  for (let i = 0; i < daysBack; i++) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    const key = toEthiopianTime(d).dateStr;
    dailyBuckets[key] = { revenue: 0, count: 0, roomService: 0, dineIn: 0, roomAccommodation: 0, cafe: 0, room: 0 };
  }

  // 3a. Process Room Bookings (Accommodation charges)
  for (const b of roomBookings) {
    const stayRev = Number(b.totalSettledETB) || Number(b.advanceDepositETB) || Number(b.nightlyRateETB) || 0;
    roomAccommodationRevenueETB += stayRev;
    grossRevenueETB += stayRev;

    const pm = (b.paymentMethod || "TELEBIRR").toUpperCase();
    if (!paymentMethodMap[pm]) {
      paymentMethodMap[pm] = { amount: 0, count: 0 };
    }
    paymentMethodMap[pm].amount += stayRev;
    paymentMethodMap[pm].count += 1;

    const bDate = new Date(b.createdAt || Date.now());
    const dateKey = toEthiopianTime(bDate).dateStr;
    if (dailyBuckets[dateKey]) {
      dailyBuckets[dateKey].roomAccommodation += stayRev;
      dailyBuckets[dateKey].room += stayRev;
      dailyBuckets[dateKey].revenue += stayRev;
    }

    const hour = (new Date(bDate.getTime() + 3 * 3600 * 1000)).getUTCHours();
    if (hourlyBuckets[hour] !== undefined) {
      hourlyBuckets[hour].revenue += stayRev;
      hourlyBuckets[hour].count += 1;
    }
  }

  // 3b. Process F&B Orders (Cafe dining & takeaway vs in-room dining)
  for (const o of orders) {
    const rev = Number(o.totalETB) || 0;
    const isRoom = o.orderType === "ROOM_SERVICE" || Boolean(o.roomNumber);

    grossRevenueETB += rev;
    totalServiceChargeETB += Number(o.serviceChargeETB) || 0;
    totalVatETB += Number(o.vatAmountETB) || 0;

    if (isRoom) {
      roomServiceRevenueETB += rev;
      roomServiceCount += 1;
    } else {
      dineInRevenueETB += rev;
      dineInCount += 1;
    }

    // Payment Tender distribution
    const pm = (o.paymentMethod || "CASH").toUpperCase();
    if (!paymentMethodMap[pm]) {
      paymentMethodMap[pm] = { amount: 0, count: 0 };
    }
    paymentMethodMap[pm].amount += rev;
    paymentMethodMap[pm].count += 1;

    // Date bucket in East Africa Time
    const orderDate = new Date(o.createdAt || Date.now());
    const dateKey = toEthiopianTime(orderDate).dateStr;
    if (dailyBuckets[dateKey]) {
      dailyBuckets[dateKey].revenue += rev;
      dailyBuckets[dateKey].count += 1;
      if (isRoom) {
        dailyBuckets[dateKey].roomService += rev;
        dailyBuckets[dateKey].room += rev;
      } else {
        dailyBuckets[dateKey].dineIn += rev;
        dailyBuckets[dateKey].cafe += rev;
      }
    }

    // Hour bucket in East Africa Time (UTC+3)
    const hour = (new Date(orderDate.getTime() + 3 * 3600 * 1000)).getUTCHours();
    if (hourlyBuckets[hour] !== undefined) {
      hourlyBuckets[hour].revenue += rev;
      hourlyBuckets[hour].count += 1;
    }

    // Item sales & category grouping
    if (Array.isArray(o.items)) {
      for (const it of o.items) {
        const itemKey = it.nameEn || "Dish";
        if (!dishMap[itemKey]) {
          dishMap[itemKey] = {
            nameEn: it.nameEn,
            nameAm: it.nameAm,
            qty: 0,
            revenue: 0,
            station: it.station || "KITCHEN",
          };
        }
        const itemQty = Number(it.quantity) || 1;
        const itemPrice = Number(it.priceETB) || 0;
        const lineRev = itemPrice * itemQty;
        dishMap[itemKey].qty += itemQty;
        dishMap[itemKey].revenue += lineRev;

        // Map category
        const cat =
          categoryMap[it.menuItemId] ||
          categoryMap[it.nameEn?.toLowerCase()?.trim()] ||
          (it.station === "BAR" ? "BEVERAGE" : "TIBS");
        catSales[cat] = (catSales[cat] || 0) + lineRev;
      }
    }
  }

  // 4. Transform Daily Trend for Chart (Strictly from database)
  const revenueTrend: RevenueTrendPoint[] = Object.entries(dailyBuckets).map(([dateStr, val]) => {
    const d = new Date(dateStr + "T00:00:00");
    const label = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    return {
      dateStr,
      label,
      revenueETB: val.revenue,
      ordersCount: val.count,
      cafeETB: val.cafe,
      roomETB: val.room,
      roomAccommodationETB: val.roomAccommodation,
      roomServiceETB: val.roomService,
      dineInETB: val.dineIn,
    };
  });

  // 5. Transform Hourly Distribution (Strictly from database)
  const hourlyDistribution: HourlyDistributionPoint[] = Object.entries(hourlyBuckets).map(([hStr, val]) => {
    const h = Number(hStr);
    const label = `${h.toString().padStart(2, "0")}:00`;
    return {
      hour: h,
      label,
      revenueETB: val.revenue,
      ordersCount: val.count,
    };
  });

  // 6. Payment Methods Breakdown (Strictly from database)
  const methodColors: Record<string, string> = {
    TELEBIRR: "#3b82f6",
    CASH: "#10b981",
    CBE_BIRR: "#8b5cf6",
    ROOM_CHARGE: "#f59e0b",
  };

  const paymentLabels: Record<string, string> = {
    TELEBIRR: "Telebirr Digital",
    CASH: "Cash in Till",
    CBE_BIRR: "CBE Birr",
    ROOM_CHARGE: "Charge to Room Folio",
  };

  const totalTender = Object.values(paymentMethodMap).reduce((acc, m) => acc + m.amount, 0);
  const paymentMethods: PaymentMethodShare[] = Object.entries(paymentMethodMap)
    .filter(([_, val]) => val.amount > 0 || val.count > 0)
    .map(([m, val]) => ({
      method: m,
      label: paymentLabels[m] || m,
      amountETB: val.amount,
      count: val.count,
      percent: totalTender > 0 ? Math.round((val.amount / totalTender) * 100) : 0,
      color: methodColors[m] || "#94a3b8",
    }));

  // 7. Top Dishes Ranking (Strictly from database)
  const totalFoodRev = Object.values(dishMap).reduce((acc, d) => acc + d.revenue, 0);
  const topSellingDishes: TopDishItem[] = Object.values(dishMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6)
    .map((d) => ({
      nameEn: d.nameEn,
      nameAm: d.nameAm,
      category: d.station === "BAR" ? "Beverage" : "Kitchen",
      quantitySold: d.qty,
      revenueETB: d.revenue,
      percentOfFoodSales: totalFoodRev > 0 ? Math.round((d.revenue / totalFoodRev) * 100) : 0,
    }));

  // 8. Meat Yield & Shrinkage History (Strictly from database)
  let totalMeatIntakeKg = 0;
  let totalMeatSoldKg = 0;

  const meatYieldHistory: MeatYieldDay[] = [];
  if (meatLogs.length > 0) {
    for (const ml of meatLogs) {
      const intake = Number(ml.morningIntakeKg) || 0;
      const sold = Number(ml.soldKg) || 0;
      const rem = Number(ml.eveningRemainingKg) || 0;
      const shrinkageKg = Number(ml.shrinkageKg) || 0;
      const shrinkagePercent = Number(ml.shrinkagePercent) || 0;
      totalMeatIntakeKg += intake;
      totalMeatSoldKg += sold;

      const d = new Date(ml.date + "T00:00:00");
      meatYieldHistory.push({
        dateStr: ml.date,
        label: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
        intakeKg: intake,
        soldKg: sold,
        remainingKg: rem,
        shrinkageKg,
        shrinkagePercent,
        status: shrinkagePercent <= 7 ? "NORMAL" : shrinkagePercent <= 12 ? "MODERATE" : "HIGH_LOSS",
      });
    }
  }

  const avgMeatShrinkagePct =
    meatYieldHistory.length > 0
      ? Math.round((meatYieldHistory.reduce((acc, m) => acc + m.shrinkagePercent, 0) / meatYieldHistory.length) * 10) / 10
      : 0;

  // 9. Category Revenue Breakdown (Strictly from database)
  const categoryLabels: Record<string, { label: string; color: string }> = {
    TIBS: { label: "Meat & Tibs", color: "#ef4444" },
    FASTING: { label: "Ye-Tsom / Fasting", color: "#10b981" },
    BEVERAGE: { label: "Bar & Cold Drinks", color: "#3b82f6" },
    COFFEE: { label: "Traditional Coffee", color: "#d97706" },
    EXTRAS: { label: "Sides & Ingera", color: "#8b5cf6" },
    WOT: { label: "Wot & Stews", color: "#f97316" },
    OTHER: { label: "Other Menu Items", color: "#64748b" },
  };

  const totalCatSales = Object.values(catSales).reduce((acc, v) => acc + v, 0);
  const categoryBreakdown: CategoryBreakdown[] = Object.entries(catSales).map(([cat, amount]) => ({
    category: cat,
    label: categoryLabels[cat]?.label || cat,
    amountETB: amount,
    percent: totalCatSales > 0 ? Math.round((amount / totalCatSales) * 100) : 0,
    color: categoryLabels[cat]?.color || "#94a3b8",
  }));

  // 10. Summary KPIs (Strictly from database calculations)
  const cafeRevenueETB = dineInRevenueETB;
  const cafeOrdersCount = dineInCount;
  const roomRevenueETB = roomAccommodationRevenueETB + roomServiceRevenueETB;
  const totalTransactions = cafeOrdersCount + roomBookingsCount + roomServiceCount;
  const avgOrderValue = totalTransactions > 0 ? Math.round(grossRevenueETB / totalTransactions) : 0;

  const cafeSharePercent = grossRevenueETB > 0 ? Math.round((cafeRevenueETB / grossRevenueETB) * 100) : 0;
  const roomSharePercent = grossRevenueETB > 0 ? 100 - cafeSharePercent : 0;

  const previousGrossRevenue =
    previousOrders.reduce((sum, o) => sum + (Number(o.totalETB) || 0), 0) +
    previousRoomBookings.reduce(
      (sum, b) => sum + (Number(b.totalSettledETB) || Number(b.advanceDepositETB) || Number(b.nightlyRateETB) || 0),
      0
    );
  const growthRatePercent =
    previousGrossRevenue > 0
      ? Math.round(((grossRevenueETB - previousGrossRevenue) / previousGrossRevenue) * 1000) / 10
      : 0;

  const digitalAmount =
    (paymentMethodMap["TELEBIRR"]?.amount || 0) +
    (paymentMethodMap["CBE_BIRR"]?.amount || 0) +
    (paymentMethodMap["ROOM_CHARGE"]?.amount || 0);

  const digitalShare = totalTender > 0 ? Math.round((digitalAmount / totalTender) * 100) : 0;
  const cashShare = totalTender > 0 ? 100 - digitalShare : 0;

  // 11. Inventory Spoilage & Daily Closing Summary
  const startDateStr = toEthiopianTime(startDate).dateStr;
  const endDateStr = getInternationalTodayDateStr();
  const inventorySummary = await getInventoryLossAnalytics(organizationId, startDateStr, endDateStr);

  const kpis: AnalyticsKpis = {
    grossRevenueETB,
    growthRatePercent,
    ordersCount: totalTransactions,
    avgOrderValueETB: avgOrderValue,

    // Stream Breakdown: Cafe vs Hotel Rooms
    cafeRevenueETB,
    cafeOrdersCount,
    cafeSharePercent,
    roomRevenueETB,
    roomBookingsCount,
    roomSharePercent,
    roomAccommodationRevenueETB,
    roomServiceRevenueETB,
    roomServiceCount,

    dineInRevenueETB,
    dineInCount,
    totalServiceChargeETB,
    totalVatETB,
    totalInventoryLossETB: inventorySummary.totalLossETB,
    totalDamagedCostETB: inventorySummary.totalDamagedCostETB,
    meatIntakeKg: Math.round(totalMeatIntakeKg * 10) / 10,
    meatSoldKg: Math.round(totalMeatSoldKg * 10) / 10,
    meatShrinkagePercent: avgMeatShrinkagePct,
    digitalPaymentSharePercent: digitalShare,
    cashSharePercent: cashShare,
  };

  return {
    timeframe,
    generatedAt: now.toISOString(),
    kpis,
    revenueTrend,
    hourlyDistribution,
    paymentMethods,
    topSellingDishes,
    meatYieldHistory,
    categoryBreakdown,
    inventorySummary,
  };
}
