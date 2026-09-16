import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { requireAuthUser } from "@/lib/tenant";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireAuthUser(req);
    if (!authResult.success) {
      return authResult.response;
    }
    const { session } = authResult.data;

    const client = await clientPromise;
    const db = client.db();

    const userId = session.user.id;

    // Look for membership records for this user (support both string and ObjectId)
    const queryConditions: any[] = [{ userId: userId }];
    if (ObjectId.isValid(userId)) {
      queryConditions.push({ userId: new ObjectId(userId) });
    }

    const userDocConditions: any[] = [{ id: userId }];
    if (ObjectId.isValid(userId)) {
      userDocConditions.push({ _id: new ObjectId(userId) });
    }

    const [members, userDoc] = await Promise.all([
      db.collection("member").find({ $or: queryConditions }).toArray(),
      db.collection("user").findOne({ $or: userDocConditions }),
    ]);

    if (!members || members.length === 0) {
      const userEmail = session.user.email?.toLowerCase().trim();
      const pendingInvites = userEmail
        ? await db
            .collection("invitation")
            .find({
              email: userEmail,
              status: "pending",
              expiresAt: { $gt: new Date() },
            })
            .toArray()
        : [];

      const isRestrictedMember = userDoc?.accountType === "member" && !userDoc?.canCreateOrganization;

      return NextResponse.json({
        organizations: [],
        activeOrganizationId: null,
        activeOrganization: null,
        canCreateOrganization: !isRestrictedMember,
        accountType: userDoc?.accountType || "founder",
        pendingInvitations: pendingInvites.map((inv) => ({
          id: String(inv.id || inv._id),
          organizationId: String(inv.organizationId),
          email: inv.email,
          role: inv.role,
          createdAt: inv.createdAt,
        })),
      });
    }

    const orgIds = members.map((m) => m.organizationId);

    // Fetch matching organizations
    const orgs = await db
      .collection("organization")
      .find({
        $or: [{ id: { $in: orgIds } }, { _id: { $in: orgIds } }],
      })
      .toArray();

    // Fetch all members for these organizations
    const orgQueryConditions: any[] = [{ organizationId: { $in: orgIds } }];
    const validOrgObjectIds = orgIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
    if (validOrgObjectIds.length > 0) {
      orgQueryConditions.push({ organizationId: { $in: validOrgObjectIds } });
    }

    const allOrgMembers = await db
      .collection("member")
      .find({ $or: orgQueryConditions })
      .toArray();

    // Fetch user details for all members
    const memberUserIds = allOrgMembers.map((m) => m.userId);
    const uniqueUserIds = Array.from(new Set(memberUserIds.map((id: any) => String(id))));
    const userSearchConditions: any[] = [{ id: { $in: uniqueUserIds } }];
    const validUserObjectIds = uniqueUserIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
    if (validUserObjectIds.length > 0) {
      userSearchConditions.push({ _id: { $in: validUserObjectIds } });
    }

    const users = await db
      .collection("user")
      .find({ $or: userSearchConditions })
      .toArray();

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

    const orgMembersMap = new Map<string, any[]>();
    allOrgMembers.forEach((m) => {
      const oId = String(m.organizationId);
      const uId = String(m.userId);
      const userProfile = userMap.get(uId) || { id: uId, name: "Member", email: "" };
      const list = orgMembersMap.get(oId) || [];
      list.push({
        id: String(m.id || m._id),
        role: m.role || "member",
        createdAt: m.createdAt,
        user: userProfile,
      });
      orgMembersMap.set(oId, list);
    });

    const memberRoleMap = new Map<string, string>();
    members.forEach((m) => {
      memberRoleMap.set(String(m.organizationId), m.role || "member");
    });

    const normalizedOrgs = orgs.map((org: any) => {
      const orgId = String(org.id || org._id);
      const orgMembers = orgMembersMap.get(orgId) || [];
      return {
        id: orgId,
        _id: orgId,
        name: org.name || "Untitled Organization",
        slug: org.slug || orgId.slice(0, 8),
        logo: org.logo || "",
        metadata: org.metadata || {},
        role: memberRoleMap.get(orgId) || "member",
        members: orgMembers,
        memberCount: orgMembers.length,
        createdAt: org.createdAt,
      };
    });

    // Determine active organization:
    // 1. Check explicit active_org_id cookie
    const cookieOrgId = req.cookies.get("active_org_id")?.value;
    let activeOrgId = cookieOrgId;

    // 2. If cookie isn't present or valid, check session collection in DB
    if (!activeOrgId || !normalizedOrgs.some((o) => o.id === activeOrgId)) {
      const dbSession = await db.collection("session").findOne(
        { $or: queryConditions },
        { sort: { updatedAt: -1 } }
      );
      activeOrgId = dbSession?.activeOrganizationId || (session.session as any)?.activeOrganizationId;
    }

    // 3. Fallback to first organization
    const exists = normalizedOrgs.some((o) => o.id === activeOrgId);
    if (!exists && normalizedOrgs.length > 0) {
      activeOrgId = normalizedOrgs[0].id;
    }

    const activeOrg = normalizedOrgs.find((o) => o.id === activeOrgId) || normalizedOrgs[0] || null;

    const ownsAnyOrg = members.some((m) => m.role === "owner");
    const userAccountType = userDoc?.accountType || (ownsAnyOrg ? "founder" : "member");
    const canCreateOrganization =
      userAccountType === "founder" ||
      Boolean(userDoc?.canCreateOrganization) ||
      ownsAnyOrg;

    return NextResponse.json({
      organizations: normalizedOrgs,
      activeOrganizationId: activeOrgId || null,
      activeOrganization: activeOrg,
      canCreateOrganization,
      accountType: userAccountType,
    });
  } catch (err: any) {
    console.error("Error in GET /api/organization/list:", err);
    return NextResponse.json(
      { error: err.message || "Failed to fetch organizations" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
