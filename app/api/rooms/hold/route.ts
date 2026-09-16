import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { createRoomHold } from "@/lib/features/rooms";
import { getDb } from "@/lib/mongodb";
import { buildOrgLookupConditions } from "@/lib/tenant";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { slug, organizationId, roomId, guestName, guestPhone, faydaId, checkInDate, expectedCheckOutDate, numberOfGuests } = body;

    let targetOrgId = organizationId;
    if (!targetOrgId && slug) {
      const db = await getDb();
      const orgDoc = await db.collection("organization").findOne({ $or: buildOrgLookupConditions(slug) });
      if (!orgDoc) return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
      targetOrgId = orgDoc.id || String(orgDoc._id);
    }

    if (!targetOrgId) {
      return NextResponse.json({ error: "Organization identifier required" }, { status: 400 });
    }
    if (!roomId) {
      return NextResponse.json({ error: "Room selection is required" }, { status: 400 });
    }
    if (!guestName?.trim()) {
      return NextResponse.json({ error: "Guest name is required" }, { status: 400 });
    }
    if (!guestPhone?.trim()) {
      return NextResponse.json({ error: "Guest phone number is required" }, { status: 400 });
    }
    if (!faydaId?.trim()) {
      return NextResponse.json({ error: "Fayda ID (National Digital ID) number is required for booking" }, { status: 400 });
    }
    if (!checkInDate || !expectedCheckOutDate) {
      return NextResponse.json({ error: "Check-in and check-out dates are required" }, { status: 400 });
    }

    const result = await createRoomHold(targetOrgId, roomId, {
      guestName,
      guestPhone,
      faydaId,
      checkInDate,
      expectedCheckOutDate,
      numberOfGuests: numberOfGuests ? Number(numberOfGuests) : 1,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error || "Room could not be held" }, { status: 400 });
    }

    return NextResponse.json({ success: true, hold: result.hold });
  } catch (err: any) {
    console.error("Error creating room hold:", err);
    return NextResponse.json({ error: err.message || "Failed to create reservation hold" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
