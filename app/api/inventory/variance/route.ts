import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { calculateTheoreticalDepletion, getInventoryItems, getDailyClosingRecord } from "@/lib/features/inventory";
import { getInternationalTodayDateStr } from "@/lib/time";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const { searchParams } = new URL(req.url);
    const dateStr = searchParams.get("date") || getInternationalTodayDateStr();

    const [theoretical, closing, inventoryItems] = await Promise.all([
      calculateTheoreticalDepletion(org.id, { dateStr }),
      getDailyClosingRecord(org.id, dateStr),
      getInventoryItems(org.id),
    ]);

    // Build item-by-item variance analysis
    const itemsMap = new Map(inventoryItems.map((i) => [i.id, i]));
    const analysis = inventoryItems.map((item) => {
      const theo = theoretical.depletionMap.get(item.id);
      const closingItem = closing?.items?.find((ci) => ci.itemId === item.id);

      const theoreticalQty = theo ? Math.round(theo.theoreticalQty * 1000) / 1000 : 0;
      const theoreticalCostETB = theo ? Math.round(theo.theoreticalCostETB * 100) / 100 : 0;

      const physicalUsage = closingItem ? closingItem.estimatedUsage : null;
      const physicalUsageCostETB = closingItem ? closingItem.usageCostETB : null;

      const unexplainedVariance = physicalUsage !== null ? Math.round((physicalUsage - theoreticalQty) * 1000) / 1000 : null;
      const unexplainedVarianceCostETB = unexplainedVariance !== null ? Math.round(unexplainedVariance * item.unitCostETB * 100) / 100 : null;

      return {
        itemId: item.id,
        itemName: item.name,
        category: item.category,
        unit: item.unit,
        unitCostETB: item.unitCostETB,
        currentStock: item.currentStock,
        isHighValue: Boolean(item.isHighValue),
        theoreticalQty,
        theoreticalCostETB,
        physicalUsage,
        physicalUsageCostETB,
        damagedQty: closingItem?.damagedQty ?? 0,
        unexplainedVariance,
        unexplainedVarianceCostETB,
        status: unexplainedVariance === null
          ? "PENDING_PHYSICAL_COUNT"
          : unexplainedVariance > 0.05
          ? "SHRINKAGE_ALERT"
          : unexplainedVariance < -0.05
          ? "OVER_PORTIONED_OR_MISSING_TICKET"
          : "BALANCED",
      };
    });

    return NextResponse.json({
      date: dateStr,
      isClosed: Boolean(closing),
      closedAt: closing?.closedAt,
      closedBy: closing?.closedBy,
      totalTheoreticalCostETB: theoretical.totalTheoreticalCostETB,
      totalPhysicalUsageCostETB: closing?.totalUsageCostETB ?? 0,
      totalDamagedLossETB: closing?.totalDamagedCostETB ?? 0,
      totalUnexplainedVarianceCostETB: closing?.totalUnexplainedVarianceCostETB ?? 0,
      items: analysis,
    });
  } catch (err: any) {
    console.error("Error fetching inventory variance:", err);
    return NextResponse.json({ error: err.message || "Failed to calculate inventory variance" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
