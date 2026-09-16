import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { createPettyCashOutflow, getPettyCashOutflows, PettyCashCategory } from "@/lib/features/cash";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId") || req.headers.get("x-organization-id");
    const dateStr = searchParams.get("date") || undefined;
    const todayOnly = searchParams.get("todayOnly") === "true";

    if (!orgId) {
      return NextResponse.json({ error: "Missing organizationId" }, { status: 400 });
    }

    const outflows = await getPettyCashOutflows(orgId, {
      dateStr,
      todayOnly: todayOnly || !dateStr,
    });
    return NextResponse.json({ outflows });
  } catch (err: any) {
    console.error("Error fetching petty cash outflows:", err);
    return NextResponse.json({ error: "Failed to load outflows" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { organizationId, amountETB, category, nature, notes, recordedBy } = body;

    if (!organizationId || !amountETB || !category) {
      return NextResponse.json(
        { error: "OrganizationId, amountETB, and category are required" },
        { status: 400 }
      );
    }

    const outflow = await createPettyCashOutflow({
      organizationId,
      amountETB: Number(amountETB),
      category: category as PettyCashCategory,
      nature,
      notes: notes || "",
      recordedBy: recordedBy || "Cashier",
    });

    return NextResponse.json({ success: true, outflow });
  } catch (err: any) {
    console.error("Error creating petty cash outflow:", err);
    return NextResponse.json(
      { error: err.message || "Failed to record outflow" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
