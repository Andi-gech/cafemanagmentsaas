import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { updateRoomStatus, RoomStatus } from "@/lib/features/rooms";

export const dynamic = "force-dynamic";

async function _PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const body = await req.json();
    if (!body.status) {
      return NextResponse.json({ error: "Status is required" }, { status: 400 });
    }

    const validStatuses: RoomStatus[] = ["AVAILABLE", "OCCUPIED", "CLEANING", "RESERVED", "MAINTENANCE"];
    if (!validStatuses.includes(body.status)) {
      return NextResponse.json({ error: "Invalid room status" }, { status: 400 });
    }

    const success = await updateRoomStatus(org.id, id, body.status as RoomStatus);
    return NextResponse.json({ success });
  } catch (err: any) {
    console.error("Error updating room status:", err);
    return NextResponse.json({ error: err.message || "Failed to update room status" }, { status: 500 });
  }
}

export const PATCH = withApiLogging(_PATCH);
