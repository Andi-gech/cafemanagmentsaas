import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import { recordAdminAuditLog } from "@/lib/audit";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

async function _GET(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Forbidden: Super Admin access required" }, { status: 403 });
    }

    const db = await getDb();
    const broadcasts = await db
      .collection("system_broadcasts")
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    return NextResponse.json({
      broadcasts: broadcasts.map((b: any) => ({
        id: b.id || b._id?.toString(),
        title: b.title,
        message: b.message,
        type: b.type || "info",
        target: b.target || "all",
        active: b.active !== false,
        dismissible: b.dismissible !== false,
        startsAt: b.startsAt,
        expiresAt: b.expiresAt || null,
        createdAt: b.createdAt,
        createdBy: b.createdBy,
      })),
    });
  } catch (error: any) {
    console.error("Error fetching broadcasts:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch broadcasts" }, { status: 500 });
  }
}

async function _POST(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Forbidden: Super Admin access required" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { title, message, type, target, dismissible, expiresAt } = body;

    if (!title || !message) {
      return NextResponse.json({ error: "Title and message are required" }, { status: 400 });
    }

    const db = await getDb();
    const id = randomUUID();
    const now = new Date();

    const broadcastDoc = {
      id,
      title: title.trim(),
      message: message.trim(),
      type: ["info", "warning", "maintenance", "critical"].includes(type) ? type : "info",
      target: target || "all",
      active: true,
      dismissible: dismissible !== false,
      startsAt: now,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      createdAt: now,
      createdBy: adminSession.user.email,
    };

    await db.collection("system_broadcasts").insertOne(broadcastDoc as any);

    await recordAdminAuditLog({
      adminId: String(adminSession.user.id),
      adminEmail: adminSession.user.email,
      action: "BROADCAST_CREATE",
      category: "broadcasts",
      targetType: "broadcast",
      targetId: id,
      targetName: title,
      metadata: { type, target, message },
    });

    return NextResponse.json({ success: true, broadcast: broadcastDoc });
  } catch (error: any) {
    console.error("Error creating broadcast:", error);
    return NextResponse.json({ error: error.message || "Failed to create broadcast" }, { status: 500 });
  }
}

async function _PATCH(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Forbidden: Super Admin access required" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { id, active } = body;

    if (!id || typeof active !== "boolean") {
      return NextResponse.json({ error: "Broadcast ID and active boolean required" }, { status: 400 });
    }

    const db = await getDb();
    await db.collection("system_broadcasts").updateOne(
      { id },
      { $set: { active, updatedAt: new Date() } }
    );

    await recordAdminAuditLog({
      adminId: String(adminSession.user.id),
      adminEmail: adminSession.user.email,
      action: active ? "BROADCAST_ACTIVATE" : "BROADCAST_DEACTIVATE",
      category: "broadcasts",
      targetType: "broadcast",
      targetId: id,
      metadata: { active },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error updating broadcast:", error);
    return NextResponse.json({ error: error.message || "Failed to update broadcast" }, { status: 500 });
  }
}

async function _DELETE(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Forbidden: Super Admin access required" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Broadcast ID required" }, { status: 400 });
    }

    const db = await getDb();
    await db.collection("system_broadcasts").deleteOne({ id });

    await recordAdminAuditLog({
      adminId: String(adminSession.user.id),
      adminEmail: adminSession.user.email,
      action: "BROADCAST_DELETE",
      category: "broadcasts",
      targetType: "broadcast",
      targetId: id,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting broadcast:", error);
    return NextResponse.json({ error: error.message || "Failed to delete broadcast" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
export const PATCH = withApiLogging(_PATCH);
export const DELETE = withApiLogging(_DELETE);
