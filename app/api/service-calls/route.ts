import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getActiveServiceCalls, updateServiceCallStatus, ServiceCallStatus } from "@/lib/features/service-calls";
import { recordSystemActivity, extractClientIp } from "@/lib/system-logger";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId") || req.headers.get("x-organization-id");

    if (!orgId) {
      return NextResponse.json({ error: "Missing organizationId" }, { status: 400 });
    }

    const calls = await getActiveServiceCalls(orgId);
    return NextResponse.json({ calls });
  } catch (err: any) {
    console.error("Error fetching service calls:", err);
    return NextResponse.json({ error: "Failed to load service calls" }, { status: 500 });
  }
}

async function _PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { organizationId, callId, status, staffName } = body;

    if (!organizationId || !callId || !status) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const success = await updateServiceCallStatus(
      organizationId,
      callId,
      status as ServiceCallStatus,
      staffName || "Staff"
    );

    recordSystemActivity({
      userId: staffName || "staff",
      userEmail: "staff@cafe.local",
      userName: staffName || "Floor Staff",
      userRole: "server",
      organizationId,
      module: "SERVICE",
      action: `SERVICE_CALL_${status}`,
      method: "PATCH",
      path: "/api/service-calls",
      statusCode: 200,
      status: "SUCCESS",
      ip: extractClientIp(req.headers),
      userAgent: req.headers.get("user-agent") || undefined,
      details: { callId, status, staffName },
    }).catch(() => {});

    return NextResponse.json({ success });
  } catch (err: any) {
    console.error("Error updating service call:", err);
    return NextResponse.json({ error: "Failed to update service call" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const PATCH = withApiLogging(_PATCH);
