import { NextRequest, NextResponse } from "next/server";
import { withApiLogging } from "@/lib/api-logger";
import { getTenantReviews } from "@/lib/features/reviews";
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

    // Verify user is member or admin of this org
    const db = await getDb();
    const isMember = await db.collection("member").findOne({
      $and: [
        { $or: [{ userId: session.user.id }, ...(ObjectId.isValid(session.user.id) ? [{ userId: new ObjectId(session.user.id) }] : [])] },
        { $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : [])] },
      ],
    });

    const isSuperAdmin = session.user.role === "admin";
    if (!isMember && !isSuperAdmin) {
      return NextResponse.json({ error: "Forbidden: Not a member of this workspace" }, { status: 403 });
    }

    const rating = searchParams.get("rating") ? parseInt(searchParams.get("rating")!, 10) : undefined;
    const table = searchParams.get("table") || undefined;
    const status = searchParams.get("status") || "all";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10)));

    const result = await getTenantReviews(orgId, {
      rating,
      table,
      status,
      page,
      limit,
    });

    return NextResponse.json({
      success: true,
      reviews: result.reviews,
      pagination: result.pagination,
    });
  } catch (err: any) {
    console.error("[OrgReviews API] Error retrieving organization reviews:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load customer reviews" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET, { module: "ORGANIZATION", action: "GET_ORG_REVIEWS" });
