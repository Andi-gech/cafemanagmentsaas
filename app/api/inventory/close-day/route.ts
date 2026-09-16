import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { submitDailyClosing, getDailyClosingRecord } from "@/lib/features/inventory";
import { getInternationalTodayDateStr } from "@/lib/time";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || getInternationalTodayDateStr();

    const closing = await getDailyClosingRecord(org.id, date);
    return NextResponse.json({ closing });
  } catch (err: any) {
    console.error("Error fetching daily inventory closing:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch closing report" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req, { requiredRole: ["owner", "admin"] });
    if (!authResult.success) return authResult.response;
    const { org, session } = authResult.data;

    const body = await req.json();
    if (!body.date || !Array.isArray(body.items)) {
      return NextResponse.json(
        { error: "Date and counted closing items array are required" },
        { status: 400 }
      );
    }

    const closing = await submitDailyClosing({
      organizationId: org.id,
      date: body.date,
      closedBy: session.user.name || "Manager",
      items: body.items,
      notes: body.notes,
    });

    return NextResponse.json({ success: true, closing });
  } catch (err: any) {
    console.error("Error submitting daily inventory closing:", err);
    return NextResponse.json({ error: err.message || "Failed to submit closing report" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
