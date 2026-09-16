import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import {
  calculateCurrentShiftSummary,
  closeShiftZReport,
  getShiftZReports,
  deleteShiftZReport,
  getActiveShift,
  openShift,
} from "@/lib/features/cash";
import { getInternationalTodayDateStr } from "@/lib/time";

export const dynamic = "force-dynamic";

/** Detect MongoDB Atlas / network connectivity errors (including Windows wsarecv) */
function isDbConnectivityError(err: any): boolean {
  return (
    err?.name === "MongoServerSelectionError" ||
    err?.name === "MongoNetworkError" ||
    err?.message?.includes("timed out") ||
    err?.message?.includes("ECONNREFUSED") ||
    err?.message?.includes("wsarecv") ||
    err?.message?.includes("stream reading error") ||
    err?.message?.includes("connection attempt failed") ||
    err?.message?.includes("failed to respond")
  );
}

const DB_ERROR_RESPONSE = NextResponse.json(
  {
    error: "database_unavailable",
    message: "Cannot reach the database. Check your internet connection or VPN and try again.",
  },
  { status: 503 }
);

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId") || req.headers.get("x-organization-id");
    const dateStr = searchParams.get("date") || undefined;
    const limit = Number(searchParams.get("limit")) || 30;

    if (!orgId) {
      return NextResponse.json({ error: "Missing organizationId" }, { status: 400 });
    }

    const activeShift = await getActiveShift(orgId);
    const summary = await calculateCurrentShiftSummary(orgId, { dateStr });
    const history = await getShiftZReports(orgId, { dateStr, limit });

    // Aggregate dayConsolidated from history
    let dayTotalSales = 0;
    let dayCogs = 0;
    let dayPettyCash = 0;
    let dayGrossProfit = 0;
    let dayNetProfit = 0;
    let dayCashSales = 0;
    let dayDigitalSales = 0;
    let dayVariance = 0;
    let dayOrdersCount = 0;

    for (const h of history) {
      dayTotalSales += h.totalSalesETB || 0;
      dayCogs += h.cogsETB || 0;
      dayPettyCash += h.pettyCashOutflowsETB || 0;
      dayGrossProfit += h.grossProfitETB || 0;
      dayNetProfit += h.netProfitETB || 0;
      dayCashSales += h.cashSalesETB || 0;
      dayDigitalSales += (h.telebirrSalesETB || 0) + (h.chapaSalesETB || 0) + (h.cbeBirrSalesETB || 0) + (h.roomChargeSalesETB || 0);
      dayVariance += h.varianceETB || 0;
      dayOrdersCount += h.ordersCount || 0;
    }

    const dayConsolidated = {
      shiftsCount: history.length,
      totalSalesETB: Math.round(dayTotalSales * 100) / 100,
      cogsETB: Math.round(dayCogs * 100) / 100,
      pettyCashOutflowsETB: Math.round(dayPettyCash * 100) / 100,
      totalCostETB: Math.round((dayCogs + dayPettyCash) * 100) / 100,
      grossProfitETB: Math.round(dayGrossProfit * 100) / 100,
      netProfitETB: Math.round(dayNetProfit * 100) / 100,
      profitMarginPercent: dayTotalSales > 0 ? Math.round((dayNetProfit / dayTotalSales) * 1000) / 10 : 0,
      cashSalesETB: Math.round(dayCashSales * 100) / 100,
      digitalSalesETB: Math.round(dayDigitalSales * 100) / 100,
      varianceETB: Math.round(dayVariance * 100) / 100,
      ordersCount: dayOrdersCount,
    };

    const serverNow = new Date();
    return NextResponse.json({
      summary: {
        ...summary,
        isOpen: Boolean(activeShift),
        pettyCashOutflowETB: summary.pettyCashOutflowsETB,
      },
      activeShift,
      history,
      dayConsolidated,
      serverTime: serverNow.toISOString(),
      serverDateStr: getInternationalTodayDateStr(),
    });
  } catch (err: any) {
    console.error("Error calculating shift summary:", err);
    if (isDbConnectivityError(err)) return DB_ERROR_RESPONSE;
    return NextResponse.json({ error: "Failed to calculate shift summary" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      action,
      organizationId,
      cashierName,
      cashierRole,
      openingFloatETB,
      actualCashCountedETB,
      cashDenominations,
      retainedFloatETB,
      safeDropETB,
      notes,
      isAutoClosed,
    } = body;

    if (!organizationId) {
      return NextResponse.json({ error: "Missing organizationId" }, { status: 400 });
    }

    const serverNow = new Date();

    // Explicit manual shift opening (shifts do NOT auto-open!)
    if (action === "OPEN") {
      const activeShift = await openShift({
        organizationId,
        cashierName,
        cashierRole,
        openingFloatETB: Number(openingFloatETB) || 0,
        notes,
      });
      return NextResponse.json({
        success: true,
        activeShift,
        serverTime: serverNow.toISOString(),
        serverDateStr: getInternationalTodayDateStr(),
      });
    }

    // Default: Finalize / Close Shift Z-Report
    const zReport = await closeShiftZReport({
      organizationId,
      cashierName,
      cashierRole,
      openingFloatETB: Number(openingFloatETB) || 0,
      actualCashCountedETB: Number(actualCashCountedETB) || 0,
      cashDenominations,
      retainedFloatETB: retainedFloatETB !== undefined ? Number(retainedFloatETB) : undefined,
      safeDropETB: safeDropETB !== undefined ? Number(safeDropETB) : undefined,
      notes,
      isAutoClosed: Boolean(isAutoClosed || cashierRole === "Automated System"),
    });

    return NextResponse.json({
      success: true,
      zReport,
      serverTime: serverNow.toISOString(),
      serverDateStr: getInternationalTodayDateStr(),
    });
  } catch (err: any) {
    console.error("Error closing shift Z-Report:", err);
    if (isDbConnectivityError(err)) return DB_ERROR_RESPONSE;
    return NextResponse.json(
      { error: err.message || "Failed to process shift request" },
      { status: 500 }
    );
  }
}

async function _DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId") || req.headers.get("x-organization-id");
    const id = searchParams.get("id");
    const pin = searchParams.get("pin") || req.headers.get("x-manager-pin");

    if (!orgId || !id) {
      return NextResponse.json({ error: "Missing organizationId or report id" }, { status: 400 });
    }

    // Strict Fiscal Compliance: Require verified Owner/Supervisor PIN to remove report
    if (pin !== "1234") {
      return NextResponse.json(
        { error: "Financial Compliance: Shift Z-Reports are legal audit records. Owner PIN authorization is required." },
        { status: 403 }
      );
    }

    const success = await deleteShiftZReport(id, orgId, true);
    if (!success) {
      return NextResponse.json({ error: "Report not found or not deleted" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error deleting shift Z-Report:", err);
    if (isDbConnectivityError(err)) return DB_ERROR_RESPONSE;
    return NextResponse.json(
      { error: err.message || "Failed to delete Z-Report" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
export const DELETE = withApiLogging(_DELETE);
