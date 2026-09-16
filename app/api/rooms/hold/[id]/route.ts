import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getRoomHoldById, confirmRoomHoldPayment } from "@/lib/features/rooms";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const result = await getRoomHoldById(id);

    if (!result.hold) {
      return NextResponse.json({ error: "Reservation hold not found or expired" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error retrieving room hold:", err);
    return NextResponse.json({ error: err.message || "Failed to load hold details" }, { status: 500 });
  }
}

async function _POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();

    // Support both URL param ID or body holdId fallback (especially if called as /confirm)
    const targetHoldId = (id === "confirm" ? (body.holdId || body.id) : id) || body.holdId || body.id;

    if (!targetHoldId) {
      return NextResponse.json({ error: "Reservation hold ID is required" }, { status: 400 });
    }

    const paymentMethod = body.paymentMethod || body.method || "TELEBIRR";
    const txRef = body.txRef;

    const result = await confirmRoomHoldPayment(targetHoldId, {
      method: paymentMethod,
      txRef,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error || "Payment confirmation failed" }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error confirming room hold payment:", err);
    return NextResponse.json({ error: err.message || "Failed to confirm payment" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
