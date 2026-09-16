import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const db = await getDb();
    const orgId = org.id;
    const orgQuery = {
      $or: [
        { organizationId: orgId },
        ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : []),
      ],
    };

    // Parallel fast count aggregations in native MongoDB (sub-15ms)
    const [menuCount, tablesData, activeOrdersCount] = await Promise.all([
      db.collection("menu_items").countDocuments(orgQuery),
      db.collection("tables").aggregate([
        { $match: orgQuery },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            active: {
              $sum: {
                $cond: [{ $in: ["$status", ["OCCUPIED", "BILL_REQUESTED"]] }, 1, 0],
              },
            },
          },
        },
      ]).toArray(),
      db.collection("orders").countDocuments({
        ...orgQuery,
        status: { $in: ["ACTIVE", "PENDING", "PREPARING", "READY"] },
      }),
    ]);

    const tableStats = tablesData[0] || { total: 0, active: 0 };

    return NextResponse.json({
      stats: {
        menuCount,
        tableCount: tableStats.total,
        activeTables: tableStats.active,
        activeOrders: activeOrdersCount,
      },
    });
  } catch (err: any) {
    console.error("Error fetching dashboard stats:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load dashboard stats" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
