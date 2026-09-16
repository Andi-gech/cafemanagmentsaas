import { NextRequest, NextResponse } from "next/server";
import { withApiLogging } from "@/lib/api-logger";
import { getPublicEventBySlug, submitEventRsvp } from "@/lib/features/events";
import { extractClientIp } from "@/lib/system-logger";

export const dynamic = "force-dynamic";

async function _GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string; eventSlug: string }> }
) {
  try {
    const { eventSlug } = await params;
    if (!eventSlug) {
      return NextResponse.json({ error: "Missing event slug" }, { status: 400 });
    }

    const { event, restaurantName, spotsRemaining } = await getPublicEventBySlug(eventSlug);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      event,
      restaurantName,
      spotsRemaining,
    });
  } catch (err: any) {
    console.error("[PublicEventDetails API] Error fetching event details:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load event details" },
      { status: 500 }
    );
  }
}

async function _POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string; eventSlug: string }> }
) {
  try {
    const { eventSlug } = await params;
    if (!eventSlug) {
      return NextResponse.json({ error: "Missing event slug" }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const { guestName, guestPhone, guestEmail, partySize = 1, specialNotes } = body;

    if (!guestName || !guestPhone) {
      return NextResponse.json(
        { error: "Please provide your full name and phone number to RSVP." },
        { status: 400 }
      );
    }

    const { event } = await getPublicEventBySlug(eventSlug);
    if (!event) {
      return NextResponse.json({ error: "Event not found or closed" }, { status: 404 });
    }

    const clientIp = extractClientIp(request.headers);

    const result = await submitEventRsvp({
      eventId: event.id,
      eventSlug,
      organizationId: event.organizationId,
      organizationSlug: event.organizationSlug,
      guestName,
      guestPhone,
      guestEmail,
      partySize: Number(partySize) || 1,
      specialNotes,
      clientIp,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "RSVP Confirmed! Your digital door pass is ready.",
      rsvp: result.rsvp,
    });
  } catch (err: any) {
    console.error("[PublicEventRsvp API] Error submitting RSVP:", err);
    return NextResponse.json(
      { error: err.message || "Failed to process RSVP" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET, { module: "SERVICE", action: "GET_EVENT_DETAILS" });
export const POST = withApiLogging(_POST, { module: "SERVICE", action: "SUBMIT_EVENT_RSVP" });
