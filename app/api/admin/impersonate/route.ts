import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { validateSuperAdminSession, isSuperAdminEmail } from "@/lib/admin";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { recordAdminAuditLog } from "@/lib/audit";
import { ObjectId } from "mongodb";


export const dynamic = "force-dynamic";

async function _POST(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json(
        { error: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { userId } = body;

    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "Target User ID is required" }, { status: 400 });
    }

    const db = await getDb();

    // 1. Verify Target User
    const userConditions: any[] = [{ id: userId }];
    if (ObjectId.isValid(userId)) {
      userConditions.push({ _id: new ObjectId(userId) });
    }
    const targetUser = await db.collection("user").findOne({ $or: userConditions });

    if (!targetUser) {
      return NextResponse.json({ error: "Target user not found" }, { status: 404 });
    }

    const callerId = String(adminSession.user.id);
    const targetId = String(targetUser.id || targetUser._id);

    // Invariant: Cannot impersonate oneself
    if (callerId === targetId || adminSession.user.email?.toLowerCase() === targetUser.email?.toLowerCase()) {
      return NextResponse.json(
        { error: "Cannot impersonate your own account. You are already logged in as this user." },
        { status: 400 }
      );
    }

    // Target cannot be banned
    if (targetUser.banned) {
      return NextResponse.json(
        { error: "Cannot impersonate a suspended/banned user account." },
        { status: 400 }
      );
    }

    // Ensure the caller's role is "admin" in DB so Better Auth permissions pass
    await db.collection("user").updateOne(
      { email: adminSession.user.email.toLowerCase() },
      { $set: { role: "admin", updatedAt: new Date() } }
    );

    // 2. Resolve Target User's Primary Workspace Destination
    const memberConditions: any[] = [{ userId: targetId }];
    if (ObjectId.isValid(targetId)) {
      memberConditions.push({ userId: new ObjectId(targetId) });
    }

    const memberships = await db.collection("member").find({ $or: memberConditions }).toArray();
    // Prefer owned workspace, otherwise first membership
    const primaryMember =
      memberships.find((m: any) => m.role === "owner") || memberships[0] || null;

    let redirectUrl = "/dashboard";
    let orgName = null;

    if (primaryMember?.organizationId) {
      const orgIdStr = String(primaryMember.organizationId);
      const orgConditions: any[] = [{ id: orgIdStr }];
      if (ObjectId.isValid(orgIdStr)) {
        orgConditions.push({ _id: new ObjectId(orgIdStr) });
      }

      const org = await db.collection("organization").findOne({ $or: orgConditions });
      if (org?.slug) {
        redirectUrl = `/w/${org.slug}/dashboard`;
        orgName = org.name;
      }
    }

    // Record audit event
    await recordAdminAuditLog({
      adminId: String(adminSession.user.id),
      adminEmail: adminSession.user.email,
      action: "IMPERSONATE_START",
      category: "security",
      targetType: "user",
      targetId,
      targetName: targetUser.name || targetUser.email,
      metadata: { targetEmail: targetUser.email, redirectUrl, orgName },
    });

    // 3. Trigger Impersonation Session via Better Auth
    const reqHeaders = await headers();
    try {
      await auth.api.impersonateUser({
        body: { userId: targetId },
        headers: reqHeaders,
      });
    } catch (authErr: any) {
      console.warn("[impersonate] Better Auth server call note:", authErr?.message || authErr);
      // Fallback: If auth.api threw due to header/context variations in route handler,
      // the frontend authClient.admin.impersonateUser will be used as a client-side execution.
      return NextResponse.json({
        success: true,
        useClientSDK: true,
        targetUserId: targetId,
        redirectUrl,
        targetUser: {
          id: targetId,
          name: targetUser.name,
          email: targetUser.email,
          orgName,
        },
      });
    }

    return NextResponse.json({
      success: true,
      redirectUrl,
      targetUser: {
        id: targetId,
        name: targetUser.name,
        email: targetUser.email,
        orgName,
      },
    });
  } catch (error: any) {
    console.error("Error initiating impersonation:", error);
    return NextResponse.json(
      { error: error.message || "Failed to start impersonation session" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
