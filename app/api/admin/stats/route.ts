import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";

export const dynamic = "force-dynamic";

async function _GET(request: NextRequest) {
  try {
    const session = await validateSuperAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Forbidden: Super Admin access required" }, { status: 403 });
    }

    const db = await getDb();
    const now = new Date();

    const [totalUsers, totalOrgs, monthlyCount, yearlyCount, freeCount, recentUsers] = await Promise.all([
      db.collection("user").countDocuments(),
      db.collection("organization").countDocuments(),
      db.collection("subscriptions").countDocuments({
        plan: "monthly",
        status: "active",
        allowedAccess: { $ne: false },
        endDate: { $gte: now },
      }),
      db.collection("subscriptions").countDocuments({
        plan: "yearly",
        status: "active",
        allowedAccess: { $ne: false },
        endDate: { $gte: now },
      }),
      db.collection("subscriptions").countDocuments({
        $or: [
          { plan: "free" },
          { status: { $ne: "active" } },
          { allowedAccess: false },
          { endDate: { $lt: now } },
        ],
      }),
      db.collection("user").find().sort({ createdAt: -1 }).limit(5).toArray(),
    ]);

    const activeSubscriptions = monthlyCount + yearlyCount;
    const monthlyPrice = SUBSCRIPTION_CONFIG.plans.monthly.price;
    const yearlyPrice = SUBSCRIPTION_CONFIG.plans.yearly.price;

    const mrr = monthlyCount * monthlyPrice + Math.round((yearlyCount * yearlyPrice) / 12);
    const arr = mrr * 12;

    return NextResponse.json({
      stats: {
        totalUsers,
        totalOrgs,
        activeSubscriptions,
        monthlyCount,
        yearlyCount,
        freeCount,
        mrr,
        arr,
      },
      recentUsers: recentUsers.map((u: any) => ({
        id: u.id || u._id?.toString(),
        name: u.name,
        email: u.email,
        role: u.role || "user",
        createdAt: u.createdAt,
        banned: !!u.banned,
      })),
    });
  } catch (error: any) {
    console.error("Error getting admin stats:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch admin stats" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
