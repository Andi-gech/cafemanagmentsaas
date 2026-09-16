import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { recordVoidAudit, getVoidAuditLogs } from "@/lib/features/cash";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId") || req.headers.get("x-organization-id");

    if (!orgId) {
      return NextResponse.json({ error: "Missing organizationId" }, { status: 400 });
    }

    const logs = await getVoidAuditLogs(orgId);
    return NextResponse.json({ logs });
  } catch (err: any) {
    console.error("Error fetching void audit logs:", err);
    return NextResponse.json({ error: "Failed to load audit logs" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      organizationId,
      orderId,
      orderNumber,
      tableNumber,
      itemSummary,
      amountETB,
      reason,
      staffName,
    } = body;

    if (!organizationId || !itemSummary) {
      return NextResponse.json(
        { error: "OrganizationId and itemSummary are required" },
        { status: 400 }
      );
    }

    const log = await recordVoidAudit({
      organizationId,
      orderId,
      orderNumber,
      tableNumber,
      itemSummary,
      amountETB: Number(amountETB) || 0,
      reason,
      staffName,
    });

    return NextResponse.json({ success: true, log });
  } catch (err: any) {
    console.error("Error recording void audit log:", err);
    return NextResponse.json(
      { error: err.message || "Failed to record audit log" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
