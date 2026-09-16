import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { updateHotelRoom, deleteHotelRoom } from "@/lib/features/rooms";

export const dynamic = "force-dynamic";

async function _PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const body = await req.json();
    const updated = await updateHotelRoom(org.id, id, body);
    if (!updated) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    return NextResponse.json({ room: updated });
  } catch (err: any) {
    console.error("Error updating hotel room:", err);
    return NextResponse.json({ error: err.message || "Failed to update hotel room" }, { status: 500 });
  }
}

async function _DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const success = await deleteHotelRoom(org.id, id);
    return NextResponse.json({ success });
  } catch (err: any) {
    console.error("Error deleting hotel room:", err);
    return NextResponse.json({ error: err.message || "Failed to delete hotel room" }, { status: 500 });
  }
}

export const PATCH = withApiLogging(_PATCH);
export const DELETE = withApiLogging(_DELETE);
