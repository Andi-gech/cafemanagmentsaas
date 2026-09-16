import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getOwnerAnalytics, AnalyticsTimeframe } from "@/lib/features/analytics";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId") || req.headers.get("x-organization-id");
    const timeframe = (searchParams.get("timeframe") as AnalyticsTimeframe) || "7d";

    if (!orgId) {
      return NextResponse.json({ error: "Missing organizationId parameter" }, { status: 400 });
    }

    const analytics = await getOwnerAnalytics(orgId, timeframe);
    return NextResponse.json({ success: true, analytics });
  } catch (err: any) {
    console.error("Error generating owner analytics:", err);
    return NextResponse.json(
      { error: err.message || "Failed to generate analytics" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
