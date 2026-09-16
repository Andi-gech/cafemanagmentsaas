import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getRoomHoldById } from "@/lib/features/rooms";
import { initializeChapaTransaction, getBaseAppUrl } from "@/lib/chapa";
import { getPublicOrgBySlug } from "@/lib/tenant";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { slug, holdId } = body;

    if (!slug || !holdId) {
      return NextResponse.json(
        { error: "Hotel slug and holdId are required" },
        { status: 400 }
      );
    }

    const org = await getPublicOrgBySlug(slug);
    if (!org) {
      return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
    }

    const { hold, isExpired } = await getRoomHoldById(holdId);
    if (!hold) {
      return NextResponse.json({ error: "Reservation hold not found" }, { status: 404 });
    }

    if (isExpired) {
      return NextResponse.json(
        { error: "Reservation hold has expired. Please select your room again." },
        { status: 400 }
      );
    }

    const baseUrl = getBaseAppUrl();
    const txRef = `ROOM-${hold.id.slice(0, 8)}-${Date.now()}`;
    const returnUrl = `${baseUrl}/book/${slug}?payment=chapa_success&holdId=${encodeURIComponent(holdId)}&tx_ref=${encodeURIComponent(txRef)}`;
    const callbackUrl = `${baseUrl}/api/payments/chapa/webhook`;

    const nameParts = (hold.guestName || "Hotel Guest").trim().split(" ");
    const firstName = nameParts[0] || "Hotel";
    const lastName = nameParts.slice(1).join(" ") || "Guest";

    const chapaResult = await initializeChapaTransaction({
      amount: hold.totalPriceETB,
      currency: "ETB",
      email: `${(hold.guestPhone || "").replace(/\D/g, "")}@guest.cafeos.et`,
      firstName,
      lastName,
      phoneNumber: hold.guestPhone,
      txRef,
      returnUrl,
      callbackUrl,
      customization: {
        title: org.name,
        description: `Room ${hold.roomNumber} Reservation (${hold.totalPriceETB.toLocaleString()} ETB)`,
      },
      meta: {
        type: "ROOM_BOOKING",
        holdId: hold.id,
        roomId: hold.roomId,
        roomNumber: hold.roomNumber,
        organizationId: org.id,
        orgSlug: org.slug,
        guestName: hold.guestName,
        guestPhone: hold.guestPhone,
        totalPriceETB: hold.totalPriceETB,
      },
    });

    return NextResponse.json({
      success: true,
      checkoutUrl: chapaResult.checkoutUrl,
      txRef,
      holdId: hold.id,
      amount: hold.totalPriceETB,
    });
  } catch (err: any) {
    console.error("Error creating Chapa room checkout:", err);
    return NextResponse.json(
      { error: err.message || "Failed to initiate room booking checkout" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
