import { NextRequest, NextResponse } from "next/server";
import { withApiLogging } from "@/lib/api-logger";
import { updateEvent, deleteEvent } from "@/lib/features/events";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export const dynamic = "force-dynamic";

async function _PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const orgId =
      body.organizationId ||
      (session as any).session?.activeOrganizationId ||
      request.headers.get("x-organization-id");

    if (!orgId) {
      return NextResponse.json({ error: "Missing organization parameter" }, { status: 400 });
    }

    // Verify manager/owner authorization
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

    const updated = await updateEvent(id, orgId, body);
    if (!updated) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      event: updated,
    });
  } catch (err: any) {
    console.error("[Events API] Error updating event:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update event" },
      { status: 500 }
    );
  }
}

async function _DELETE(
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

    const deleted = await deleteEvent(id, orgId);
    if (!deleted) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Event removed successfully",
    });
  } catch (err: any) {
    console.error("[Events API] Error deleting event:", err);
    return NextResponse.json(
      { error: err.message || "Failed to delete event" },
      { status: 500 }
    );
  }
}

export const PATCH = withApiLogging(_PATCH, { module: "ORGANIZATION", action: "UPDATE_EVENT" });
export const DELETE = withApiLogging(_DELETE, { module: "ORGANIZATION", action: "DELETE_EVENT" });
