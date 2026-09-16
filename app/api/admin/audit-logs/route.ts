import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";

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
    const category = searchParams.get("category") || "all";

    const db = await getDb();
    const query: any = {};

    if (category && category !== "all") {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { adminEmail: { $regex: search, $options: "i" } },
        { targetName: { $regex: search, $options: "i" } },
        { action: { $regex: search, $options: "i" } },
        { targetId: { $regex: search, $options: "i" } },
      ];
    }

    const [total, securityCount, billingCount, tenantCount, filteredTotal, logs] =
      await Promise.all([
        db.collection("admin_audit_logs").countDocuments(),
        db.collection("admin_audit_logs").countDocuments({ category: "security" }),
        db.collection("admin_audit_logs").countDocuments({ category: "billing" }),
        db.collection("admin_audit_logs").countDocuments({ category: "tenants" }),
        db.collection("admin_audit_logs").countDocuments(query),
        db
          .collection("admin_audit_logs")
          .find(query)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
      ]);

    return NextResponse.json({
      logs: logs.map((l: any) => ({
        id: l.id || l._id?.toString(),
        adminId: l.adminId,
        adminEmail: l.adminEmail,
        action: l.action,
        category: l.category || "system",
        targetType: l.targetType,
        targetId: l.targetId || null,
        targetName: l.targetName || null,
        metadata: l.metadata || {},
        ip: l.ip || null,
        userAgent: l.userAgent || null,
        createdAt: l.createdAt,
      })),
      pagination: {
        page,
        limit,
        total: filteredTotal,
        totalPages: Math.ceil(filteredTotal / limit),
      },
      stats: {
        total,
        security: securityCount,
        billing: billingCount,
        tenants: tenantCount,
      },
    });
  } catch (error: any) {
    console.error("Error fetching audit logs:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch audit logs" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
