import { NextRequest, NextResponse } from "next/server";
import { withApiLogging } from "@/lib/api-logger";
import { getDb } from "@/lib/mongodb";
import { EventItem } from "@/lib/features/events";

export const dynamic = "force-dynamic";

async function _GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    if (!slug) {
      return NextResponse.json({ error: "Missing restaurant slug" }, { status: 400 });
    }

    const db = await getDb();
    const col = db.collection<EventItem>("events");

    // Return active published upcoming events
    const now = new Date();
    const events = await col
      .find({
        organizationSlug: slug.toLowerCase(),
        status: "PUBLISHED",
        startDate: { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) }, // Include today's events
      })
      .sort({ startDate: 1 })
      .limit(10)
      .toArray();

    return NextResponse.json({
      success: true,
      events,
    });
  } catch (err: any) {
    console.error("[PublicEvents API] Error fetching restaurant events:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load events" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET, { module: "SERVICE", action: "GET_PUBLIC_EVENTS" });
