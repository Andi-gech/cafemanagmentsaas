import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getRoomBookings } from "@/lib/features/rooms";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || undefined;
    const checkInDate = searchParams.get("checkInDate") || undefined;
    const roomId = searchParams.get("roomId") || undefined;

    const bookings = await getRoomBookings(org.id, {
      status,
      checkInDate,
      roomId,
    });

    return NextResponse.json({ bookings });
  } catch (err: any) {
    console.error("Error fetching room bookings:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load room bookings" },
      { status: 500 }
    );
  }
}
