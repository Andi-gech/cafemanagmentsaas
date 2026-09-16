import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import { adminUpdateTenantAccess } from "@/lib/subscriptions";
import { recordAdminAuditLog } from "@/lib/audit";
import { ObjectId } from "mongodb";


async function _POST(request: NextRequest) {
  try {
    const session = await validateSuperAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      userId,
      organizationId,
      allowedAccess,
      plan,
      extendDays,
      status,
      banUser,
      banReason,
      role,
    } = body;

    // Safety Invariant: Prevent Self-Lockout
    const callerId = session.user.id;
    if (userId && String(userId) === String(callerId)) {
      if (banUser === true) {
        return NextResponse.json(
          { error: "Safety Violation: You cannot ban your own Super Admin account" },
          { status: 400 }
        );
      }
      if (role === "user") {
        return NextResponse.json(
          { error: "Safety Violation: You cannot demote your own Super Admin account" },
          { status: 400 }
        );
      }
    }

    const db = await getDb();

    // 1. If updating user ban status or role
    if (userId) {
      const userUpdates: any = {};
      if (typeof banUser === "boolean") {
        userUpdates.banned = banUser;
        userUpdates.banReason = banUser ? banReason || "Suspended by super admin" : null;
      }
      if (role && ["user", "admin"].includes(role)) {
        userUpdates.role = role;
      }

      if (Object.keys(userUpdates).length > 0) {
        userUpdates.updatedAt = new Date();
        const userConditions: any[] = [{ id: userId }];
        if (ObjectId.isValid(userId)) {
          userConditions.push({ _id: new ObjectId(userId) });
        }

        await db.collection("user").updateOne(
          { $or: userConditions },
          { $set: userUpdates }
        );

        // Security Invariant: Immediate Session Revocation across all devices upon Ban
        if (banUser === true) {
          const userSessionConditions: any[] = [{ userId }];
          if (ObjectId.isValid(userId)) {
            userSessionConditions.push({ userId: new ObjectId(userId) });
          }
          await db.collection("session").deleteMany({ $or: userSessionConditions });
        }
      }
    }

    // 2. If updating subscription / access
    let targetOrgId = organizationId;
    if (!targetOrgId && userId) {
      const userConditions: any[] = [{ userId }];
      if (ObjectId.isValid(userId)) {
        userConditions.push({ userId: new ObjectId(userId) });
      }
      const member = await db.collection("member").findOne({ $or: userConditions });
      if (member) targetOrgId = member.organizationId;
    }

    if (targetOrgId) {
      await adminUpdateTenantAccess({
        organizationId: targetOrgId,
        allowedAccess: typeof allowedAccess === "boolean" ? allowedAccess : undefined,
        plan,
        extendDays,
        status,
      });

      await recordAdminAuditLog({
        adminId: String(session.user.id),
        adminEmail: session.user.email,
        action: allowedAccess === false ? "TENANT_SUSPEND" : "SUBSCRIPTION_UPDATE",
        category: "billing",
        targetType: "organization",
        targetId: String(targetOrgId),
        metadata: { allowedAccess, plan, extendDays, status, userId },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Tenant permissions and access updated successfully",
    });
  } catch (error: any) {
    console.error("Error updating tenant access:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update tenant access" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
