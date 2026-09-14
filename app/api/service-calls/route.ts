import { NextRequest, NextResponse } from "next/server";
import { getActiveServiceCalls, updateServiceCallStatus, ServiceCallStatus } from "@/lib/features/service-calls";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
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

export async function PATCH(req: NextRequest) {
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

    return NextResponse.json({ success });
  } catch (err: any) {
    console.error("Error updating service call:", err);
    return NextResponse.json({ error: "Failed to update service call" }, { status: 500 });
  }
}
