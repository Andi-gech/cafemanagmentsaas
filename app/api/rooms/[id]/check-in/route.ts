import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { checkInGuest } from "@/lib/features/rooms";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org, session } = authResult.data;
    const { id } = await params;

    const body = await req.json();
    if (!body.guestName?.trim()) {
      return NextResponse.json({ error: "Guest full name is required" }, { status: 400 });
    }
    if (!body.guestPhone?.trim()) {
      return NextResponse.json({ error: "Guest phone number is required" }, { status: 400 });
    }
    if (!body.faydaId?.trim()) {
      return NextResponse.json({ error: "Guest Fayda ID (National Digital ID) number is required for hospitality registration" }, { status: 400 });
    }

    const result = await checkInGuest(org.id, id, {
      guestName: body.guestName,
      guestPhone: body.guestPhone,
      faydaId: body.faydaId,
      checkInDate: body.checkInDate,
      expectedCheckOutDate: body.expectedCheckOutDate,
      nightlyRateETB: body.nightlyRateETB !== undefined ? Number(body.nightlyRateETB) : undefined,
      advanceDepositETB: body.advanceDepositETB !== undefined ? Number(body.advanceDepositETB) : 0,
      numberOfGuests: body.numberOfGuests ? Number(body.numberOfGuests) : 1,
      notes: body.notes,
      checkedInBy: session?.user?.name || "Front Desk",
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error || "Failed to check in guest" }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error checking in guest:", err);
    return NextResponse.json({ error: err.message || "Failed to check in guest" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
