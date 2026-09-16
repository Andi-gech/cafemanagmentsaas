import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { confirmRoomHoldPayment } from "@/lib/features/rooms";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const body = await req.json();
    const holdId = body.holdId || body.id;

    if (!holdId) {
      return NextResponse.json({ error: "Reservation hold ID is required" }, { status: 400 });
    }

    let paymentMethod = body.paymentMethod || body.method || "TELEBIRR";
    let txRef = body.txRef;

    // If Chapa / Card payment, verify with Chapa gateway
    if ((paymentMethod === "CARD" || paymentMethod === "CHAPA") && txRef) {
      const { verifyChapaTransaction } = await import("@/lib/chapa");
      const verifyRes = await verifyChapaTransaction(txRef);
      if (!verifyRes.success || verifyRes.status !== "success") {
        return NextResponse.json(
          { error: verifyRes.error || "Payment was not verified by Chapa" },
          { status: 400 }
        );
      }
      paymentMethod = "CHAPA";
    }

    const result = await confirmRoomHoldPayment(holdId, {
      method: paymentMethod as any,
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

export const POST = withApiLogging(_POST);
