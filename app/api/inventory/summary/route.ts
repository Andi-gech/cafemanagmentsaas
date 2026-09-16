import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getInventoryLossAnalytics } from "@/lib/features/inventory";
import { getInternationalTodayDateStr } from "@/lib/time";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const { searchParams } = new URL(req.url);
    const todayStr = getInternationalTodayDateStr();
    const startDate = searchParams.get("startDate") || todayStr;
    const endDate = searchParams.get("endDate") || todayStr;

    const summary = await getInventoryLossAnalytics(org.id, startDate, endDate);
    return NextResponse.json({ summary });
  } catch (err: any) {
    console.error("Error fetching inventory loss summary:", err);
    return NextResponse.json({ error: err.message || "Failed to load inventory summary" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
