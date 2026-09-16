import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import { recordAdminAuditLog } from "@/lib/audit";
import { ObjectId } from "mongodb";

export const dynamic = "force-dynamic";

async function _POST(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Forbidden: Super Admin access required" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { action, organizationId, confirmToken } = body;

    if (!organizationId) {
      return NextResponse.json({ error: "Organization ID is required" }, { status: 400 });
    }

    const db = await getDb();
    const orgConditions: any[] = [{ id: organizationId }];
    if (ObjectId.isValid(organizationId)) {
      orgConditions.push({ _id: new ObjectId(organizationId) });
    }

    const org = await db.collection("organization").findOne({ $or: orgConditions });
    if (!org) {
      return NextResponse.json({ error: "Tenant workspace not found" }, { status: 404 });
    }

    // 1. Purge Test Transactions
    if (action === "purge-test-data") {
      if (confirmToken !== "PURGE-TEST-DATA") {
        return NextResponse.json(
          { error: "Security Guard: You must type PURGE-TEST-DATA to confirm this action." },
          { status: 400 }
        );
      }

      // Purge orders, shifts, receipts, and table sessions for this tenant
      const [orderRes, shiftRes] = await Promise.all([
        db.collection("orders").deleteMany({ organizationId }),
        db.collection("cash_shifts").deleteMany({ organizationId }),
      ]);

      // Reset table status to AVAILABLE
      await db.collection("tables").updateMany(
        { organizationId },
        { $set: { status: "AVAILABLE", currentOrderId: null } }
      );

      await recordAdminAuditLog({
        adminId: String(adminSession.user.id),
        adminEmail: adminSession.user.email,
        action: "TEST_DATA_PURGE",
        category: "tenants",
        targetType: "organization",
        targetId: organizationId,
        targetName: org.name,
        metadata: {
          ordersPurged: orderRes.deletedCount,
          shiftsPurged: shiftRes.deletedCount,
        },
      });

      return NextResponse.json({
        success: true,
        message: `Successfully purged ${orderRes.deletedCount} test orders and ${shiftRes.deletedCount} register shifts. Menus and tables were preserved.`,
        purged: {
          orders: orderRes.deletedCount,
          shifts: shiftRes.deletedCount,
        },
      });
    }

    // 2. Export Tenant Backup Data
    if (action === "export-backup") {
      const [menuItems, categories, tables, members] = await Promise.all([
        db.collection("menu_items").find({ organizationId }).toArray(),
        db.collection("categories").find({ organizationId }).toArray(),
        db.collection("tables").find({ organizationId }).toArray(),
        db.collection("member").find({ organizationId }).toArray(),
      ]);

      await recordAdminAuditLog({
        adminId: String(adminSession.user.id),
        adminEmail: adminSession.user.email,
        action: "TENANT_DATA_EXPORT",
        category: "tenants",
        targetType: "organization",
        targetId: organizationId,
        targetName: org.name,
        metadata: {
          itemCount: menuItems.length,
          categoryCount: categories.length,
          tableCount: tables.length,
        },
      });

      return NextResponse.json({
        success: true,
        exportData: {
          organization: {
            id: org.id,
            name: org.name,
            slug: org.slug,
            createdAt: org.createdAt,
          },
          categories: categories.map((c: any) => ({ name: c.name, description: c.description })),
          menuItems: menuItems.map((m: any) => ({
            name: m.name,
            price: m.price,
            category: m.category,
            isAvailable: m.isAvailable,
          })),
          tables: tables.map((t: any) => ({ tableNumber: t.tableNumber, section: t.section })),
          memberCount: members.length,
          exportedAt: new Date().toISOString(),
        },
      });
    }

    return NextResponse.json({ error: "Invalid action specified" }, { status: 400 });
  } catch (error: any) {
    console.error("Error in tenant rescue action:", error);
    return NextResponse.json({ error: error.message || "Failed to execute rescue action" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
