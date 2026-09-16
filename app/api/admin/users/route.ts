import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession, isSuperAdminEmail } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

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
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10)));
    const search = searchParams.get("search")?.trim() || "";
    const roleFilter = searchParams.get("role") || "all";
    const statusFilter = searchParams.get("status") || "all";
    const verifiedFilter = searchParams.get("verified") || "all";

    const db = await getDb();

    // 1. Build Query
    const query: any = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
      if (ObjectId.isValid(search)) {
        query.$or.push({ _id: new ObjectId(search) });
      }
    }

    if (roleFilter === "admin") {
      query.role = "admin";
    } else if (roleFilter === "user") {
      query.$or = [{ role: "user" }, { role: { $exists: false } }, { role: null }];
    }

    if (statusFilter === "banned") {
      query.banned = true;
    } else if (statusFilter === "active") {
      query.banned = { $ne: true };
    }

    if (verifiedFilter === "verified") {
      query.emailVerified = true;
    } else if (verifiedFilter === "unverified") {
      query.$or = [{ emailVerified: false }, { emailVerified: { $exists: false } }, { emailVerified: null }];
    }

    // 2. Fetch counts for dashboard stats
    const [totalCount, adminCount, bannedCount, verifiedCount, filteredTotal] = await Promise.all([
      db.collection("user").countDocuments(),
      db.collection("user").countDocuments({ role: "admin" }),
      db.collection("user").countDocuments({ banned: true }),
      db.collection("user").countDocuments({ emailVerified: true }),
      db.collection("user").countDocuments(query),
    ]);

    // 3. Fetch paginated users
    const users = await db
      .collection("user")
      .find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    const userIds = users.map((u: any) => String(u.id || u._id));
    const userObjectIds = userIds
      .filter((id: string) => ObjectId.isValid(id))
      .map((id: string) => new ObjectId(id));

    // 4. Fetch team / workspace memberships for these users
    const memberQuery =
      userIds.length > 0
        ? {
            $or: [
              { userId: { $in: userIds } },
              ...(userObjectIds.length > 0 ? [{ userId: { $in: userObjectIds } }] : []),
            ],
          }
        : { _id: { $exists: false } };

    const memberships = await db.collection("member").find(memberQuery).toArray();

    // Map memberships by userId
    const userMembershipsMap = new Map<string, any[]>();
    memberships.forEach((m: any) => {
      const uKey = String(m.userId);
      const list = userMembershipsMap.get(uKey) || [];
      list.push(m);
      userMembershipsMap.set(uKey, list);
    });

    // 5. Fetch associated organizations
    const orgIds = Array.from(new Set(memberships.map((m: any) => String(m.organizationId))));
    const orgObjectIds = orgIds
      .filter((id: string) => ObjectId.isValid(id))
      .map((id: string) => new ObjectId(id));

    const orgQuery =
      orgIds.length > 0
        ? {
            $or: [
              { id: { $in: orgIds } },
              ...(orgObjectIds.length > 0 ? [{ _id: { $in: orgObjectIds } }] : []),
            ],
          }
        : { _id: { $exists: false } };

    const orgs = await db.collection("organization").find(orgQuery).toArray();
    const orgMap = new Map<string, any>();
    orgs.forEach((o: any) => {
      orgMap.set(String(o.id || o._id), o);
    });

    // 6. Map rich user objects
    const mappedUsers = users.map((u: any) => {
      const uId = String(u.id || u._id);
      const userMembers = userMembershipsMap.get(uId) || [];
      const orgList = userMembers
        .map((m: any) => {
          const org = orgMap.get(String(m.organizationId));
          if (!org) return null;
          return {
            id: String(org.id || org._id),
            name: org.name || "Workspace",
            slug: org.slug || "",
            logo: org.logo || null,
            role: m.role || "member",
            createdAt: m.createdAt,
          };
        })
        .filter(Boolean);

      // Identify primary workspace (preferably one where they are owner)
      const primaryOrg =
        orgList.find((o: any) => o.role === "owner") || orgList[0] || null;

      const isSuperAdmin = isSuperAdminEmail(u.email) || u.role === "admin";

      return {
        id: uId,
        name: u.name || "Unnamed User",
        email: u.email || "",
        role: isSuperAdmin ? "admin" : u.role || "user",
        isSuperAdmin,
        emailVerified: !!u.emailVerified,
        banned: !!u.banned,
        banReason: u.banReason || null,
        image: u.image || null,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
        organizations: orgList,
        primaryOrg,
      };
    });

    return NextResponse.json({
      users: mappedUsers,
      pagination: {
        page,
        limit,
        total: filteredTotal,
        totalPages: Math.ceil(filteredTotal / limit),
      },
      stats: {
        total: totalCount,
        admins: adminCount,
        banned: bannedCount,
        verified: verifiedCount,
      },
    });
  } catch (error: any) {
    console.error("Error fetching admin users:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch users" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
