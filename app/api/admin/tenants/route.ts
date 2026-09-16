import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { getSubscriptionBillingState } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

async function _GET(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json(
        { error: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
    const search = searchParams.get("search")?.trim() || "";

    const db = await getDb();

    // 1. Build scoped organization query with search regex if provided
    let orgQuery: any = {};
    if (search) {
      // Find matching user IDs (to search by owner/member email or name)
      const matchingUsers = await db
        .collection("user")
        .find({
          $or: [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
          ],
        })
        .project({ id: 1, _id: 1 })
        .toArray();

      const matchingUserIds = matchingUsers.map((u: any) => u.id || u._id?.toString());
      const matchingUserObjectIds = matchingUserIds
        .filter((id: string) => ObjectId.isValid(id))
        .map((id: string) => new ObjectId(id));

      let matchingOrgIdsFromMembers: string[] = [];
      if (matchingUserIds.length > 0) {
        const matchingMembers = await db
          .collection("member")
          .find({
            $or: [
              { userId: { $in: matchingUserIds } },
              ...(matchingUserObjectIds.length > 0 ? [{ userId: { $in: matchingUserObjectIds } }] : []),
            ],
          })
          .project({ organizationId: 1 })
          .toArray();
        matchingOrgIdsFromMembers = Array.from(
          new Set(matchingMembers.map((m: any) => String(m.organizationId)))
        );
      }

      const matchingOrgObjectIds = matchingOrgIdsFromMembers
        .filter((id: string) => ObjectId.isValid(id))
        .map((id: string) => new ObjectId(id));

      const orConditions: any[] = [
        { name: { $regex: search, $options: "i" } },
        { slug: { $regex: search, $options: "i" } },
      ];

      if (matchingOrgIdsFromMembers.length > 0) {
        orConditions.push({ id: { $in: matchingOrgIdsFromMembers } });
        if (matchingOrgObjectIds.length > 0) {
          orConditions.push({ _id: { $in: matchingOrgObjectIds } });
        }
      }

      orgQuery = { $or: orConditions };
    }

    const totalOrgs = await db.collection("organization").countDocuments(orgQuery);

    // 2. Fetch only the paginated slice of organizations
    const orgs = await db
      .collection("organization")
      .find(orgQuery)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    const orgIds = orgs.map((o: any) => o.id || o._id?.toString());
    const orgObjectIds = orgIds
      .filter((id: string) => ObjectId.isValid(id))
      .map((id: string) => new ObjectId(id));

    // 3. Fetch all memberships tied to these organizations
    const memberQuery =
      orgIds.length > 0
        ? {
            $or: [
              { organizationId: { $in: orgIds } },
              ...(orgObjectIds.length > 0 ? [{ organizationId: { $in: orgObjectIds } }] : []),
            ],
          }
        : { _id: { $exists: false } };

    const members = await db.collection("member").find(memberQuery).toArray();

    // Map members by organizationId
    const orgMembersMap = new Map<string, any[]>();
    members.forEach((m: any) => {
      const orgKey = String(m.organizationId);
      const list = orgMembersMap.get(orgKey) || [];
      list.push(m);
      orgMembersMap.set(orgKey, list);
    });

    // 4. Fetch owners and user profiles
    const ownerUserIds = Array.from(
      new Set(
        members
          .filter((m: any) => m.role === "owner")
          .map((m: any) => String(m.userId))
      )
    );
    // If some orgs don't have explicit role === "owner", fallback to first member
    members.forEach((m: any) => {
      ownerUserIds.push(String(m.userId));
    });
    const uniqueUserIds = Array.from(new Set(ownerUserIds));

    const userObjectIds = uniqueUserIds
      .filter((id: string) => ObjectId.isValid(id))
      .map((id: string) => new ObjectId(id));

    const users =
      uniqueUserIds.length > 0
        ? await db
            .collection("user")
            .find({
              $or: [
                { id: { $in: uniqueUserIds } },
                ...(userObjectIds.length > 0 ? [{ _id: { $in: userObjectIds } }] : []),
              ],
            })
            .toArray()
        : [];

    const userMap = new Map<string, any>();
    users.forEach((u: any) => {
      userMap.set(String(u.id || u._id), u);
    });

    // 5. Fetch subscriptions for these organizations
    const subscriptions =
      orgIds.length > 0
        ? await db
            .collection("subscriptions")
            .find({
              $or: [
                { organizationId: { $in: orgIds } },
                ...(orgObjectIds.length > 0 ? [{ organizationId: { $in: orgObjectIds } }] : []),
              ],
            })
            .toArray()
        : [];

    const subMap = new Map<string, any>();
    subscriptions.forEach((sub: any) => {
      subMap.set(String(sub.organizationId), sub);
    });

    // 5.5 Aggregate order telemetry for health status
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const orderMetrics = orgIds.length > 0 ? await db.collection("orders").aggregate([
      { $match: { organizationId: { $in: orgIds } } },
      {
        $group: {
          _id: "$organizationId",
          lastOrderAt: { $max: "$createdAt" },
          recentOrderCount: {
            $sum: { $cond: [{ $gte: ["$createdAt", sevenDaysAgo] }, 1, 0] },
          },
          totalOrders: { $sum: 1 },
        },
      },
    ]).toArray() : [];

    const orderMap = new Map<string, any>();
    orderMetrics.forEach((m: any) => {
      orderMap.set(String(m._id), m);
    });

    const now = new Date();

    // 6. Build organization-centric Tenant response
    const tenants = orgs.map((org: any) => {
      const orgId = String(org.id || org._id);
      const orgMembers = orgMembersMap.get(orgId) || [];
      const ownerMember =
        orgMembers.find((m: any) => m.role === "owner") || orgMembers[0] || null;
      const ownerUser = ownerMember ? userMap.get(String(ownerMember.userId)) : null;

      const sub = subMap.get(orgId) || null;
      const isDateValid = sub?.endDate ? new Date(sub.endDate) >= now : false;
      const isAccessAllowed = sub
        ? sub.allowedAccess !== false && (sub.plan === "free" || isDateValid)
        : true; // Default access to starter if not explicitly revoked

      // Compute health status
      const orderStats = orderMap.get(orgId);
      const lastOrder = orderStats?.lastOrderAt ? new Date(orderStats.lastOrderAt) : null;
      const hoursSinceLastOrder = lastOrder
        ? (now.getTime() - lastOrder.getTime()) / (1000 * 60 * 60)
        : null;

      let healthStatus: "active" | "at_risk" | "dormant" | "new" = "new";
      if (hoursSinceLastOrder !== null) {
        if (hoursSinceLastOrder <= 48) {
          healthStatus = "active";
        } else if (hoursSinceLastOrder <= 168) {
          healthStatus = "at_risk";
        } else {
          healthStatus = "dormant";
        }
      } else {
        const ageDays = (now.getTime() - new Date(org.createdAt || now).getTime()) / (1000 * 60 * 60 * 24);
        healthStatus = ageDays > 7 ? "dormant" : "new";
      }

      return {
        id: orgId,
        organizationId: orgId,
        name: org.name || "Unnamed Workspace",
        slug: org.slug || "workspace",
        logo: org.logo || null,
        createdAt: org.createdAt,
        memberCount: orgMembers.length,
        healthStatus,
        lastOrderAt: lastOrder,
        orderCount7d: orderStats?.recentOrderCount || 0,
        totalOrders: orderStats?.totalOrders || 0,
        featureFlags: org.featureFlags || {
          enableKds: true,
          enableRooms: true,
          enableMeatLog: true,
          enableTableQr: true,
          enableInventory: true,
        },
        owner: ownerUser
          ? {
              id: String(ownerUser.id || ownerUser._id),
              name: ownerUser.name || "Unnamed Owner",
              email: ownerUser.email || "",
              role: ownerUser.role || "user",
              banned: !!ownerUser.banned,
              banReason: ownerUser.banReason || null,
            }
          : null,
        subscription: sub
          ? {
              id: sub.id,
              organizationId: sub.organizationId,
              plan: sub.plan || "free",
              billingCycle: sub.billingCycle || "none",
              status: sub.status || "active",
              allowedAccess: sub.allowedAccess !== false,
              startDate: sub.startDate,
              endDate: sub.endDate,
              gracePeriodEndsAt: sub.gracePeriodEndsAt,
              emergencyExtension: sub.emergencyExtension,
              billingDetails: getSubscriptionBillingState(sub),
              isAccessAllowed,
            }
          : {
              id: null,
              organizationId: orgId,
              plan: "free",
              billingCycle: "none",
              status: "active",
              allowedAccess: true,
              startDate: org.createdAt,
              endDate: null,
              billingDetails: getSubscriptionBillingState(null),
              isAccessAllowed: true,
            },
      };
    });

    return NextResponse.json({
      tenants,
      pagination: {
        page,
        limit,
        total: totalOrgs,
        totalPages: Math.ceil(totalOrgs / limit),
      },
    });
  } catch (error: any) {
    console.error("Error fetching tenants:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch tenants" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
