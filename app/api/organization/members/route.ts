import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { requireOrgAccess } from "@/lib/tenant";
import { getUserActiveMasterProSubscription } from "@/lib/subscriptions";
import { normalizeRole, normalizeRoles } from "@/lib/features/rbac";

export const dynamic = "force-dynamic";

/**
 * GET: Retrieve all active members and pending invitations for an organization
 */
async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId");

    const authResult = await requireOrgAccess(req, {
      organizationId: orgId,
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { org } = authResult.data;
    const targetOrgId = org.id || org._id?.toString();

    const db = await getDb();

    const orgConditions: any[] = [{ organizationId: targetOrgId }];
    if (ObjectId.isValid(targetOrgId)) {
      orgConditions.push({ organizationId: new ObjectId(targetOrgId) });
    }

    // Fetch all members for this org
    const members = await db.collection("member").find({ $or: orgConditions }).toArray();

    // Fetch user profiles for all members
    const memberUserIds = members.map((m) => m.userId);
    const uniqueUserIds = Array.from(new Set(memberUserIds.map((id: any) => String(id))));
    const userSearchConditions: any[] = [{ id: { $in: uniqueUserIds } }];
    const validUserObjectIds = uniqueUserIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
    if (validUserObjectIds.length > 0) {
      userSearchConditions.push({ _id: { $in: validUserObjectIds } });
    }

    const users = await db.collection("user").find({ $or: userSearchConditions }).toArray();

    const userMap = new Map<string, any>();
    users.forEach((u) => {
      const uId = String(u.id || u._id);
      userMap.set(uId, {
        id: uId,
        name: u.name || "Member",
        email: u.email || "",
        image: u.image || "",
      });
    });

    const populatedMembers = members.map((m) => {
      const uId = String(m.userId);
      const user = userMap.get(uId) || { id: uId, name: "Member", email: "" };
      const assignedRoles = normalizeRoles(m.roles || m.role);
      return {
        id: String(m.id || m._id),
        role: assignedRoles[0] || "cashier",
        roles: assignedRoles,
        createdAt: m.createdAt,
        user,
      };
    });

    const invitations = await db.collection("invitation").find({
      $and: [
        { $or: orgConditions },
        { status: "pending" },
        { expiresAt: { $gt: new Date() } },
      ],
    }).toArray();

    const formattedInvitations = invitations.map((inv) => {
      const assignedRoles = normalizeRoles(inv.roles || inv.role);
      return {
        id: String(inv.id || inv._id),
        email: inv.email,
        role: assignedRoles[0] || "cashier",
        roles: assignedRoles,
        status: inv.status,
        createdAt: inv.createdAt,
        expiresAt: inv.expiresAt,
      };
    });

    return NextResponse.json({
      members: populatedMembers,
      invitations: formattedInvitations,
    });
  } catch (err: any) {
    console.error("Error fetching members:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch members" }, { status: 500 });
  }
}

/**
 * DELETE: Remove a member or leave the organization (Strict Tier A rules)
 */
async function _DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const memberId = searchParams.get("memberId");
    const organizationId = searchParams.get("organizationId");

    if (!memberId || !organizationId) {
      return NextResponse.json({ error: "memberId and organizationId are required" }, { status: 400 });
    }

    // Verify caller has membership access to this organization
    const authResult = await requireOrgAccess(req, {
      organizationId,
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { session, org, membership: callerMember } = authResult.data;
    const targetOrgId = org.id || org._id?.toString();
    const db = await getDb();

    // 1. Find target member strictly scoped to this organization (Zero Cross-Tenant IDOR)
    const memberConditions: any[] = [{ id: memberId }];
    if (ObjectId.isValid(memberId)) {
      memberConditions.push({ _id: new ObjectId(memberId) });
    }
    const orgConditions: any[] = [{ organizationId: targetOrgId }];
    if (ObjectId.isValid(targetOrgId)) {
      orgConditions.push({ organizationId: new ObjectId(targetOrgId) });
    }

    const targetQuery = {
      $and: [{ $or: memberConditions }, { $or: orgConditions }],
    };

    const targetMember = await db.collection("member").findOne(targetQuery);
    if (!targetMember) {
      return NextResponse.json(
        { error: "Member record not found in this organization" },
        { status: 404 }
      );
    }

    const isSelf = String(targetMember.userId) === String(session.user.id);

    const targetUserId = String(targetMember.userId);
    const userSessionConditions: any[] = [{ userId: targetUserId }];
    if (ObjectId.isValid(targetUserId)) {
      userSessionConditions.push({ userId: new ObjectId(targetUserId) });
    }

    // Scrub activeOrganizationId across all sessions belonging to the departing user
    await db.collection("session").updateMany(
      {
        $and: [
          { $or: userSessionConditions },
          { activeOrganizationId: targetOrgId },
        ],
      },
      {
        $set: { activeOrganizationId: null, updatedAt: new Date() },
      }
    );

    // Voluntary Exit: user removing themselves
    if (isSelf) {
      if (targetMember.role === "owner") {
        const otherMembersCount = await db.collection("member").countDocuments({
          $and: [
            { $or: orgConditions },
            { id: { $ne: targetMember.id } },
            ...(ObjectId.isValid(targetMember.id) ? [{ _id: { $ne: new ObjectId(targetMember.id) } }] : []),
          ],
        });

        if (otherMembersCount === 0) {
          return NextResponse.json(
            {
              error: "As the sole member and owner, you cannot leave this workspace. If you wish to remove it, please delete the workspace from Organization Settings, or delete your account in Settings.",
              code: "SOLE_OWNER_CANNOT_LEAVE",
            },
            { status: 400 }
          );
        }

        return NextResponse.json(
          {
            error: "The organization owner cannot leave without transferring ownership. Please transfer ownership to another member before leaving.",
            code: "OWNERSHIP_TRANSFER_REQUIRED",
          },
          { status: 400 }
        );
      }
      await db.collection("member").deleteOne(targetQuery);
      const res = NextResponse.json({ success: true, message: "You have left the workspace." });
      res.cookies.delete("active_org_id");
      return res;
    }

    // Involuntary Eviction: Tier A RBAC
    if (!["owner", "admin"].includes(callerMember.role)) {
      return NextResponse.json(
        { error: "Forbidden: Only owners and admins can remove members" },
        { status: 403 }
      );
    }

    if (targetMember.role === "owner") {
      return NextResponse.json(
        { error: "Forbidden: The organization owner cannot be removed" },
        { status: 403 }
      );
    }

    if (callerMember.role === "admin" && targetMember.role === "admin") {
      return NextResponse.json(
        { error: "Forbidden: Only the owner can remove an administrator" },
        { status: 403 }
      );
    }

    // Execute deletion strictly scoped by compound query
    await db.collection("member").deleteOne(targetQuery);

    return NextResponse.json({ success: true, message: "Member removed from workspace" });
  } catch (err: any) {
    console.error("Error removing member:", err);
    return NextResponse.json({ error: err.message || "Failed to remove member" }, { status: 500 });
  }
}

/**
 * PATCH: Role mutation & Ownership Transfer (Strict Tier A Owner Privilege)
 */
async function _PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberId, organizationId, newRole, action = "change_role" } = body || {};

    if (!memberId || !organizationId) {
      return NextResponse.json({ error: "memberId and organizationId are required" }, { status: 400 });
    }

    // 1. Strict Tier A Owner Gate: Only organization owner can mutate roles or transfer ownership
    const authResult = await requireOrgAccess(req, {
      organizationId,
      requiredRole: ["owner"],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { session, org, membership: callerMember } = authResult.data;
    const targetOrgId = org.id || org._id?.toString();
    const db = await getDb();

    // 2. Find target member strictly scoped to this organization
    const memberConditions: any[] = [{ id: memberId }];
    if (ObjectId.isValid(memberId)) {
      memberConditions.push({ _id: new ObjectId(memberId) });
    }
    const orgConditions: any[] = [{ organizationId: targetOrgId }];
    if (ObjectId.isValid(targetOrgId)) {
      orgConditions.push({ organizationId: new ObjectId(targetOrgId) });
    }

    const targetQuery = {
      $and: [{ $or: memberConditions }, { $or: orgConditions }],
    };

    const targetMember = await db.collection("member").findOne(targetQuery);
    if (!targetMember) {
      return NextResponse.json(
        { error: "Member record not found in this organization" },
        { status: 404 }
      );
    }

    // Action A: Transfer Legal Ownership
    if (action === "transfer_ownership") {
      const targetUserId = String(targetMember.userId);
      if (targetUserId === String(session.user.id)) {
        return NextResponse.json({ error: "You are already the owner." }, { status: 400 });
      }

      const now = new Date();
      // 1. Atomically promote target to owner and demote caller to admin, both bound to targetOrgId
      await db.collection("member").updateOne(targetQuery, {
        $set: { role: "owner", updatedAt: now },
      });

      const callerConditions: any[] = [{ id: callerMember.id }];
      if (ObjectId.isValid(callerMember.id)) {
        callerConditions.push({ _id: new ObjectId(callerMember.id) });
      }

      await db.collection("member").updateOne(
        {
          $and: [{ $or: callerConditions }, { $or: orgConditions }],
        },
        {
          $set: { role: "admin", updatedAt: now },
        }
      );

      // 2. Elevate new owner to founder tier if they were enrolled as an invited member
      const targetUserConditions: any[] = [{ id: targetUserId }];
      if (ObjectId.isValid(targetUserId)) {
        targetUserConditions.push({ _id: new ObjectId(targetUserId) });
      }
      await db.collection("user").updateOne(
        { $or: targetUserConditions },
        { $set: { accountType: "founder", canCreateOrganization: true, updatedAt: now } }
      );

      // 3. Resolve subscription decoupling & fleet inheritance:
      const currentSub = await db.collection("subscriptions").findOne({ $or: orgConditions });

      if (currentSub?.isInherited || currentSub?.parentSubscriptionId) {
        // Case A: This workspace was a child workspace inheriting from caller's master plan!
        // Check if the new owner already holds an active master Pro plan of their own:
        const newOwnerMasterSub = await getUserActiveMasterProSubscription(targetUserId);

        if (newOwnerMasterSub) {
          // Re-link child workspace to the new owner's master fleet
          await db.collection("subscriptions").updateOne(
            { $or: orgConditions },
            {
              $set: {
                userId: targetUserId,
                plan: newOwnerMasterSub.plan,
                billingCycle: newOwnerMasterSub.billingCycle,
                endDate: newOwnerMasterSub.endDate,
                parentSubscriptionId: newOwnerMasterSub.id,
                inheritedFromOrgId: newOwnerMasterSub.organizationId,
                isInherited: true,
                updatedAt: now,
              },
            }
          );
        } else {
          // Sever inheritance cord! Revert workspace to Free tier under the new owner
          await db.collection("subscriptions").updateOne(
            { $or: orgConditions },
            {
              $set: {
                userId: targetUserId,
                plan: "free",
                billingCycle: "none",
                isInherited: false,
                parentSubscriptionId: null,
                inheritedFromOrgId: null,
                updatedAt: now,
              },
            }
          );
        }
      } else {
        // Case B: This workspace was the caller's MASTER subscription!
        // Reassign the master subscription to the new owner
        await db.collection("subscriptions").updateMany(
          { $or: orgConditions },
          { $set: { userId: targetUserId, updatedAt: now } }
        );

        // Find caller's OTHER remaining workspaces that were inheriting from this transferred master
        const callerMemberConditions: any[] = [{ userId: session.user.id }];
        if (ObjectId.isValid(session.user.id)) {
          callerMemberConditions.push({ userId: new ObjectId(session.user.id) });
        }

        const callerRemainingMemberships = await db
          .collection("member")
          .find({
            $and: [
              { $or: callerMemberConditions },
              { role: "owner" },
              { organizationId: { $ne: targetOrgId } },
              ...(ObjectId.isValid(targetOrgId) ? [{ organizationId: { $ne: new ObjectId(targetOrgId) } }] : []),
            ],
          })
          .toArray();

        const remainingOrgIds = callerRemainingMemberships.map((m) => String(m.organizationId));

        if (remainingOrgIds.length > 0 && currentSub?.id) {
          // Detach orphaned child workspaces belonging to the previous owner
          await db.collection("subscriptions").updateMany(
            {
              organizationId: { $in: remainingOrgIds },
              $or: [
                { parentSubscriptionId: currentSub.id },
                { inheritedFromOrgId: targetOrgId },
              ],
            },
            {
              $set: {
                plan: "free",
                billingCycle: "none",
                isInherited: false,
                parentSubscriptionId: null,
                inheritedFromOrgId: null,
                updatedAt: now,
              },
            }
          );
        }
      }

      return NextResponse.json({
        success: true,
        message: "Organization ownership successfully transferred and billing subscriptions decoupled.",
      });
    }

    // Action B: Modify Role across all hospitality roles (Single or Multiple)
    const rawRoles = body.newRoles || (newRole ? [newRole] : []);
    if (!Array.isArray(rawRoles) || rawRoles.length === 0) {
      return NextResponse.json(
        { error: "At least one role must be provided" },
        { status: 400 }
      );
    }

    if (String(targetMember.userId) === String(session.user.id)) {
      return NextResponse.json(
        { error: "Cannot demote yourself. Transfer ownership first." },
        { status: 400 }
      );
    }

    const assignedRoles = normalizeRoles(rawRoles);
    const primaryRole = assignedRoles[0] || "cashier";

    await db.collection("member").updateOne(targetQuery, {
      $set: { role: primaryRole, roles: assignedRoles, updatedAt: new Date() },
    });

    return NextResponse.json({
      success: true,
      message: `Member roles updated to ${assignedRoles.map((r) => r.toUpperCase()).join(" + ")}.`,
      role: primaryRole,
      roles: assignedRoles,
    });
  } catch (err: any) {
    console.error("Error updating member role:", err);
    return NextResponse.json({ error: err.message || "Failed to update role" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const DELETE = withApiLogging(_DELETE);
export const PATCH = withApiLogging(_PATCH);
