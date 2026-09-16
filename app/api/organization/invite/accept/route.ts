import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";
import { checkMemberLimit } from "@/lib/subscriptions";
import { requireAuthUser } from "@/lib/tenant";
import { createNotification } from "@/lib/features/notifications";
import { normalizeRole, normalizeRoles, getDefaultLandingPath } from "@/lib/features/rbac";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireAuthUser(req);
    if (!authResult.success) {
      return authResult.response;
    }
    const { session } = authResult.data;

    const body = await req.json();
    const { invitationId } = body || {};

    if (!invitationId) {
      return NextResponse.json({ error: "invitationId is required" }, { status: 400 });
    }

    const db = await getDb();
    const inviteConditions: any[] = [{ id: invitationId }];
    if (ObjectId.isValid(invitationId)) {
      inviteConditions.push({ _id: new ObjectId(invitationId) });
    }

    const invite = await db.collection("invitation").findOne({ $or: inviteConditions });
    if (!invite) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }

    if (invite.status !== "pending") {
      return NextResponse.json({ error: `This invitation has already been ${invite.status}.` }, { status: 400 });
    }

    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      return NextResponse.json({ error: "This invitation has expired. Please request a new invite." }, { status: 400 });
    }

    // 1. Identity & Audit Trail (Universal Identity Model)
    const userEmail = session.user.email.toLowerCase().trim();
    const inviteEmail = invite.email.toLowerCase().trim();
    const isDifferentEmail = userEmail !== inviteEmail;

    // 2. Find Organization
    const orgConditions: any[] = [{ id: invite.organizationId }];
    if (ObjectId.isValid(invite.organizationId)) {
      orgConditions.push({ _id: new ObjectId(invite.organizationId) });
    }
    const org = await db.collection("organization").findOne({ $or: orgConditions });
    if (!org) {
      return NextResponse.json({ error: "The inviting organization no longer exists." }, { status: 404 });
    }

    const orgId = org.id || org._id.toString();

    // 3. Check if user is already a member
    const userConditions: any[] = [{ userId: session.user.id }];
    if (ObjectId.isValid(session.user.id)) {
      userConditions.push({ userId: new ObjectId(session.user.id) });
    }

    const targetOrgConditions: any[] = [{ organizationId: orgId }];
    if (ObjectId.isValid(orgId)) {
      targetOrgConditions.push({ organizationId: new ObjectId(orgId) });
    }

    const existingMember = await db.collection("member").findOne({
      $and: [{ $or: userConditions }, { $or: targetOrgConditions }],
    });

    if (existingMember) {
      // Already member, mark accepted
      await db.collection("invitation").updateOne(
        { $or: inviteConditions },
        { $set: { status: "accepted", acceptedAt: new Date(), acceptedByUserId: session.user.id } }
      );

      const res = NextResponse.json({
        success: true,
        message: `You are already a member of ${org.name}.`,
        orgSlug: org.slug || orgId,
      });
      res.cookies.set("active_org_id", orgId, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
      });
      return res;
    }

    // 4. Enforce seat limits (exclude the current pending invitation so it isn't double-counted)
    const limitCheck = await checkMemberLimit(orgId, { excludeInvitationId: invitationId });
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { error: `Cannot join: ${org.name} has reached its plan member limit. Please ask the owner to upgrade.` },
        { status: 402 }
      );
    }

    // 5. Add user to organization members
    const memberId = randomUUID();
    const memberUserId = ObjectId.isValid(session.user.id) ? new ObjectId(session.user.id) : session.user.id;
    const assignedRoles = normalizeRoles(invite.roles || invite.role);
    const primaryRole = assignedRoles[0] || "cashier";

    await db.collection("member").insertOne({
      _id: memberId as any,
      id: memberId,
      organizationId: orgId,
      userId: memberUserId,
      role: primaryRole,
      roles: assignedRoles,
      createdAt: new Date(),
    });

    // 6. Mark invitation accepted
    await db.collection("invitation").updateOne(
      { $or: inviteConditions },
      {
        $set: {
          status: "accepted",
          acceptedAt: new Date(),
          acceptedByUserId: session.user.id,
          acceptedByEmail: userEmail,
          originalInvitedEmail: inviteEmail,
        },
      }
    );

    // 7. Tag user account origin as "member" if not already an established founder
    const userAccountConditions: any[] = [{ id: session.user.id }];
    if (ObjectId.isValid(session.user.id)) {
      userAccountConditions.push({ _id: new ObjectId(session.user.id) });
    }
    const userDoc = await db.collection("user").findOne({ $or: userAccountConditions });
    if (!userDoc?.accountType) {
      await db.collection("user").updateOne(
        { $or: userAccountConditions },
        { $set: { accountType: "member", updatedAt: new Date() } }
      );
    }

    // 7. Trigger MEMBER_JOINED notification for organization
    try {
      await createNotification({
        organizationId: orgId,
        type: "MEMBER_JOINED",
        title: "New Team Member Joined",
        message: `${session.user.name || session.user.email} accepted invitation as ${invite.role || "member"}.`,
        priority: "NORMAL",
        actionUrl: `/w/${org.slug || orgId}/organization`,
        actionLabel: "View Team",
        metadata: { memberEmail: session.user.email, role: invite.role },
      });
    } catch {}

    // 8. Update active organization in session
    try {
      const sessionToken = req.cookies.get("better-auth.session_token")?.value;
      if (sessionToken) {
        await db.collection("session").updateMany(
          { token: sessionToken },
          { $set: { activeOrganizationId: orgId, updatedAt: new Date() } }
        );
      }
    } catch {}

    const destinationPath = getDefaultLandingPath(assignedRoles, org.slug || orgId);

    const res = NextResponse.json({
      success: true,
      message: `Welcome to ${org.name}!`,
      orgSlug: org.slug || orgId,
      assignedRole: primaryRole,
      assignedRoles,
      redirectUrl: destinationPath,
    });
    res.cookies.set("active_org_id", orgId, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch (err: any) {
    console.error("Error accepting invitation:", err);
    return NextResponse.json({ error: err.message || "Failed to accept invitation" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
