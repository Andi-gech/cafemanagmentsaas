import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";
import { checkMemberLimit } from "@/lib/subscriptions";
import { requireOrgAccess } from "@/lib/tenant";
import { inviteMemberSchema } from "@/lib/validations/organization";
import { sendInvitationEmail } from "@/lib/email";
import { normalizeRole, normalizeRoles } from "@/lib/features/rbac";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parseResult = inviteMemberSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { organizationId, email: cleanEmail, role, roles } = parseResult.data;

    // 1. Authorize sender: must be owner or admin of this organization
    const authResult = await requireOrgAccess(req, {
      organizationId,
      requiredRole: ["owner", "admin"],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { session } = authResult.data;
    const db = await getDb();

    const orgConditions: any[] = [{ organizationId }];
    if (ObjectId.isValid(organizationId)) {
      orgConditions.push({ organizationId: new ObjectId(organizationId) });
    }

    // 2. Enforce seat limit
    const limitCheck = await checkMemberLimit(organizationId);
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { error: limitCheck.reason || "Team member limit reached. Upgrade to Pro to add more members." },
        { status: 402 }
      );
    }

    // 3. Check if target user already exists and is already a member
    const existingUser = await db.collection("user").findOne({ email: cleanEmail });
    if (existingUser) {
      const targetUserId = String(existingUser.id || existingUser._id);
      const targetConditions: any[] = [{ userId: targetUserId }];
      if (ObjectId.isValid(targetUserId)) {
        targetConditions.push({ userId: new ObjectId(targetUserId) });
      }

      const alreadyMember = await db.collection("member").findOne({
        $and: [
          { $or: targetConditions },
          { $or: orgConditions },
        ],
      });
      if (alreadyMember) {
        return NextResponse.json(
          { error: `User with email ${cleanEmail} is already a member of this organization` },
          { status: 400 }
        );
      }
    }

    // 4. Check if there is already a pending invite for this email
    const existingInvite = await db.collection("invitation").findOne({
      $and: [
        { $or: orgConditions },
        { email: cleanEmail },
        { status: "pending" },
        { expiresAt: { $gt: new Date() } },
      ],
    });

    const origin = req.nextUrl.origin || process.env.BETTER_AUTH_URL || "https://cafemanagmentsaas.vercel.app";

    // Fetch organization info for email branding
    const orgDoc = await db.collection("organization").findOne({ $or: orgConditions });
    const orgName = orgDoc?.name || "Workspace";
    const orgLogo = orgDoc?.logo || undefined;

    const assignedRoles = normalizeRoles(roles || (rawBody.roles as string[]) || role);
    const primaryRole = assignedRoles[0] || "cashier";

    if (existingInvite) {
      const now = new Date();
      const newExpiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      // Update role and renew 7-day expiration window
      await db.collection("invitation").updateOne(
        { _id: existingInvite._id },
        {
          $set: {
            role: primaryRole,
            roles: assignedRoles,
            expiresAt: newExpiresAt,
            inviterId: session.user.id,
            updatedAt: now,
          },
        }
      );

      const inviteUrl = `${origin}/invite/${existingInvite.id || existingInvite._id}`;

      // Dispatch invitation email via Nodemailer
      let emailSent = false;
      try {
        emailSent = await sendInvitationEmail({
          to: cleanEmail,
          inviterName: session.user.name,
          inviterEmail: session.user.email,
          orgName,
          orgLogo,
          role: assignedRoles.join(", "),
          inviteUrl,
          expiresAt: newExpiresAt,
        });
      } catch (mailErr) {
        console.warn("[Invite API] Failed to send invitation email:", mailErr);
      }

      return NextResponse.json({
        success: true,
        message: emailSent
          ? `Invitation sent to ${cleanEmail} via email & renewed for 7 days!`
          : `Invitation for ${cleanEmail} updated to ${assignedRoles.map((r) => r.toUpperCase()).join(" + ")} and renewed for 7 days.`,
        invitationId: existingInvite.id || existingInvite._id,
        inviteUrl,
        emailSent,
        role: primaryRole,
        roles: assignedRoles,
      });
    }

    // 5. Create new invitation
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days
    const invitationId = randomUUID();

    await db.collection("invitation").insertOne({
      _id: invitationId as any,
      id: invitationId,
      organizationId,
      email: cleanEmail,
      role: primaryRole,
      roles: assignedRoles,
      status: "pending",
      inviterId: session.user.id,
      expiresAt,
      createdAt: now,
    });

    const inviteUrl = `${origin}/invite/${invitationId}`;

    // Dispatch invitation email via Nodemailer
    let emailSent = false;
    try {
      emailSent = await sendInvitationEmail({
        to: cleanEmail,
        inviterName: session.user.name,
        inviterEmail: session.user.email,
        orgName,
        orgLogo,
        role: assignedRoles.join(", "),
        inviteUrl,
        expiresAt,
      });
    } catch (mailErr) {
      console.warn("[Invite API] Failed to send invitation email:", mailErr);
    }

    return NextResponse.json({
      success: true,
      message: emailSent
        ? `Invitation email successfully dispatched to ${cleanEmail}!`
        : `Invitation generated for ${cleanEmail}!`,
      invitationId,
      inviteUrl,
      emailSent,
      role: primaryRole,
      roles: assignedRoles,
    });
  } catch (err: any) {
    console.error("Error inviting member:", err);
    return NextResponse.json(
      { error: err.message || "Failed to invite member" },
      { status: 500 }
    );
  }
}

async function _DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const invitationId = searchParams.get("id");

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

    // Verify user is owner/admin of the organization
    const authResult = await requireOrgAccess(req, {
      organizationId: invite.organizationId,
      requiredRole: ["owner", "admin"],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    await db.collection("invitation").deleteOne({ $or: inviteConditions });

    return NextResponse.json({ success: true, message: "Invitation revoked" });
  } catch (err: any) {
    console.error("Error revoking invitation:", err);
    return NextResponse.json({ error: err.message || "Failed to revoke invitation" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
export const DELETE = withApiLogging(_DELETE);
