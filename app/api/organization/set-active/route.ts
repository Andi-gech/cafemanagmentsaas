import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import clientPromise from "@/lib/mongodb";
import { ObjectId } from "mongodb";

async function _POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { organizationId } = body || {};

    if (!organizationId || typeof organizationId !== "string") {
      return NextResponse.json(
        { error: "Valid organizationId is required" },
        { status: 400 }
      );
    }

    const client = await clientPromise;
    const db = client.db();
    const userId = session.user.id;

    // Verify user is a member of this organization
    const queryConditions: any[] = [{ userId: userId }];
    if (ObjectId.isValid(userId)) {
      queryConditions.push({ userId: new ObjectId(userId) });
    }

    const orgConditions: any[] = [{ organizationId: organizationId }];
    if (ObjectId.isValid(organizationId)) {
      orgConditions.push({ organizationId: new ObjectId(organizationId) });
    }

    const membership = await db.collection("member").findOne({
      $and: [
        { $or: queryConditions },
        { $or: orgConditions },
      ],
    });

    if (!membership) {
      // Let's check string comparison as fallback
      const allMembers = await db
        .collection("member")
        .find({ $or: queryConditions })
        .toArray();
      const match = allMembers.find((m) => String(m.organizationId) === organizationId);
      if (!match) {
        return NextResponse.json(
          { error: "You are not a member of this organization" },
          { status: 403 }
        );
      }
    }

    // Update activeOrganizationId in session records
    const sessionConditions: any[] = [{ userId: userId }];
    if (ObjectId.isValid(userId)) {
      sessionConditions.push({ userId: new ObjectId(userId) });
    }

    await db.collection("session").updateMany(
      { $or: sessionConditions },
      { $set: { activeOrganizationId: organizationId, updatedAt: new Date() } }
    );

    // Fetch the target organization to return branding details
    const orgSearch: any[] = [{ id: organizationId }, { _id: organizationId }];
    if (ObjectId.isValid(organizationId)) {
      orgSearch.push({ _id: new ObjectId(organizationId) });
    }
    const org = await db.collection("organization").findOne({ $or: orgSearch });

    const response = NextResponse.json({
      success: true,
      activeOrganizationId: organizationId,
      organization: org
        ? {
            id: org.id || org._id,
            name: org.name,
            slug: org.slug,
            logo: org.logo || "",
            themeColor: org.metadata?.themeColor || "#36c819",
          }
        : null,
    });

    response.cookies.set("active_org_id", organizationId, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });

    return response;
  } catch (err: any) {
    console.error("Error setting active organization:", err);
    return NextResponse.json(
      { error: err.message || "Failed to switch organization" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
