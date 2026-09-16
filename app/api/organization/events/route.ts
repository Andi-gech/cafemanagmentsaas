import { NextRequest, NextResponse } from "next/server";
import { withApiLogging } from "@/lib/api-logger";
import { createEvent, getOrganizationEvents } from "@/lib/features/events";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export const dynamic = "force-dynamic";

async function _GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const orgId =
      searchParams.get("organizationId") ||
      (session as any).session?.activeOrganizationId ||
      request.headers.get("x-organization-id");

    if (!orgId) {
      return NextResponse.json({ error: "Missing organization parameter" }, { status: 400 });
    }

    const events = await getOrganizationEvents(orgId);

    return NextResponse.json({
      success: true,
      events,
    });
  } catch (err: any) {
    console.error("[Events API] Error retrieving organization events:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load events" },
      { status: 500 }
    );
  }
}

async function _POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const orgId =
      body.organizationId ||
      (session as any).session?.activeOrganizationId ||
      request.headers.get("x-organization-id");

    if (!orgId) {
      return NextResponse.json({ error: "Missing organization ID" }, { status: 400 });
    }

    // Verify manager/owner/admin authorization
    const db = await getDb();
    const isMember = await db.collection("member").findOne({
      $and: [
        { $or: [{ userId: session.user.id }, ...(ObjectId.isValid(session.user.id) ? [{ userId: new ObjectId(session.user.id) }] : [])] },
        { $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : [])] },
      ],
    });

    const isSuperAdmin = session.user.role === "admin";
    if (!isMember && !isSuperAdmin) {
      return NextResponse.json({ error: "Forbidden: Not authorized to manage events" }, { status: 403 });
    }

    // Lookup organization slug
    const orgDoc = await db.collection("organization").findOne({
      $or: [{ id: orgId }, ...(ObjectId.isValid(orgId) ? [{ _id: new ObjectId(orgId) }] : [])],
    });
    const organizationSlug = orgDoc?.slug || body.organizationSlug || "cafe";

    if (!body.title || !body.startDate || !body.location) {
      return NextResponse.json(
        { error: "Title, start date/time, and location are required." },
        { status: 400 }
      );
    }

    const event = await createEvent({
      organizationId: orgId,
      organizationSlug,
      title: body.title,
      titleAm: body.titleAm,
      description: body.description || "",
      descriptionAm: body.descriptionAm,
      posterUrl: body.posterUrl,
      category: body.category,
      startDate: body.startDate,
      endDate: body.endDate,
      location: body.location,
      capacity: body.capacity ? Number(body.capacity) : undefined,
      priceETB: body.priceETB ? Number(body.priceETB) : 0,
      isCoverChargePaidAtDoor: Boolean(body.isCoverChargePaidAtDoor),
      dressCode: body.dressCode,
      status: body.status || "PUBLISHED",
      organizerContact: body.organizerContact,
    });

    return NextResponse.json({
      success: true,
      event,
    });
  } catch (err: any) {
    console.error("[Events API] Error creating event:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create event" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET, { module: "ORGANIZATION", action: "GET_ORG_EVENTS" });
export const POST = withApiLogging(_POST, { module: "ORGANIZATION", action: "CREATE_EVENT" });
