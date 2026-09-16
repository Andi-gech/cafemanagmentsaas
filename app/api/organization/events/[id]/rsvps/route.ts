import { NextRequest, NextResponse } from "next/server";
import { withApiLogging } from "@/lib/api-logger";
import { getEventAttendees, checkInGuest } from "@/lib/features/events";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export const dynamic = "force-dynamic";

async function _GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const orgId =
      searchParams.get("organizationId") ||
      (session as any).session?.activeOrganizationId ||
      request.headers.get("x-organization-id");

    if (!orgId) {
      return NextResponse.json({ error: "Missing organization parameter" }, { status: 400 });
    }

    const db = await getDb();
    const isMember = await db.collection("member").findOne({
      $and: [
        { $or: [{ userId: session.user.id }, ...(ObjectId.isValid(session.user.id) ? [{ userId: new ObjectId(session.user.id) }] : [])] },
        { $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : [])] },
      ],
    });

    const isSuperAdmin = session.user.role === "admin";
    if (!isMember && !isSuperAdmin) {
      return NextResponse.json({ error: "Forbidden: Not authorized" }, { status: 403 });
    }

    const attendees = await getEventAttendees(id, orgId);

    return NextResponse.json({
      success: true,
      attendees,
    });
  } catch (err: any) {
    console.error("[EventRsvps API] Error retrieving attendees:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load event attendees" },
      { status: 500 }
    );
  }
}

async function _PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const { rsvpId, status = "CHECKED_IN", organizationId } = body;
    const orgId =
      organizationId ||
      (session as any).session?.activeOrganizationId ||
      request.headers.get("x-organization-id");

    if (!orgId || !rsvpId) {
      return NextResponse.json({ error: "Missing rsvpId or organizationId" }, { status: 400 });
    }

    const db = await getDb();
    const isMember = await db.collection("member").findOne({
      $and: [
        { $or: [{ userId: session.user.id }, ...(ObjectId.isValid(session.user.id) ? [{ userId: new ObjectId(session.user.id) }] : [])] },
        { $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : [])] },
      ],
    });

    const isSuperAdmin = session.user.role === "admin";
    if (!isMember && !isSuperAdmin) {
      return NextResponse.json({ error: "Forbidden: Not authorized" }, { status: 403 });
    }

    const updated = await checkInGuest(rsvpId, orgId, status);
    if (!updated) {
      return NextResponse.json({ error: "RSVP record not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: `Guest status updated to ${status}`,
    });
  } catch (err: any) {
    console.error("[EventRsvps API] Error checking in guest:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update check-in status" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET, { module: "ORGANIZATION", action: "GET_EVENT_RSVPS" });
export const PATCH = withApiLogging(_PATCH, { module: "ORGANIZATION", action: "CHECKIN_EVENT_GUEST" });
