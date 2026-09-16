import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession, isSuperAdminEmail } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import { recordAdminAuditLog } from "@/lib/audit";
import { ObjectId } from "mongodb";


export const dynamic = "force-dynamic";

async function _POST(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json(
        { error: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { action, userId, role, reason } = body;

    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 });
    }

    const db = await getDb();

    // 1. Resolve Target User
    const userConditions: any[] = [{ id: userId }];
    if (ObjectId.isValid(userId)) {
      userConditions.push({ _id: new ObjectId(userId) });
    }
    const targetUser = await db.collection("user").findOne({ $or: userConditions });

    if (!targetUser) {
      return NextResponse.json({ error: "Target user not found" }, { status: 404 });
    }

    const callerId = String(adminSession.user.id);
    const targetId = String(targetUser.id || targetUser._id);
    const isSelf = callerId === targetId || adminSession.user.email?.toLowerCase() === targetUser.email?.toLowerCase();

    // 2. Perform Requested Action with Safety Invariants
    switch (action) {
      case "ban": {
        if (isSelf) {
          return NextResponse.json(
            { error: "Safety Violation: You cannot ban your own Super Admin account" },
            { status: 400 }
          );
        }
        if (isSuperAdminEmail(targetUser.email)) {
          return NextResponse.json(
            { error: "Safety Violation: Cannot ban a whitelisted Super Admin account" },
            { status: 400 }
          );
        }

        await db.collection("user").updateOne(
          { $or: userConditions },
          {
            $set: {
              banned: true,
              banReason: reason?.trim() || "Suspended by super admin",
              updatedAt: new Date(),
            },
          }
        );

        // Terminate all active sessions across devices
        const sessionConditions: any[] = [{ userId: targetId }];
        if (ObjectId.isValid(targetId)) {
          sessionConditions.push({ userId: new ObjectId(targetId) });
        }
        await db.collection("session").deleteMany({ $or: sessionConditions });

        await recordAdminAuditLog({
          adminId: callerId,
          adminEmail: adminSession.user.email,
          action: "USER_BAN",
          category: "security",
          targetType: "user",
          targetId,
          targetName: targetUser.name || targetUser.email,
          metadata: { targetEmail: targetUser.email, reason: reason?.trim() || "Suspended by super admin" },
        });

        return NextResponse.json({
          success: true,
          message: `User ${targetUser.email} has been suspended and all active sessions revoked.`,
        });
      }

      case "unban": {
        await db.collection("user").updateOne(
          { $or: userConditions },
          {
            $set: {
              banned: false,
              banReason: null,
              updatedAt: new Date(),
            },
          }
        );

        await recordAdminAuditLog({
          adminId: callerId,
          adminEmail: adminSession.user.email,
          action: "USER_UNBAN",
          category: "security",
          targetType: "user",
          targetId,
          targetName: targetUser.name || targetUser.email,
          metadata: { targetEmail: targetUser.email },
        });

        return NextResponse.json({
          success: true,
          message: `User ${targetUser.email} has been restored to active status.`,
        });
      }

      case "set-role": {
        if (!["admin", "user"].includes(role)) {
          return NextResponse.json({ error: "Invalid role specified" }, { status: 400 });
        }
        if (isSelf && role === "user") {
          return NextResponse.json(
            { error: "Safety Violation: You cannot demote your own Super Admin account" },
            { status: 400 }
          );
        }
        if (isSuperAdminEmail(targetUser.email) && role === "user") {
          return NextResponse.json(
            { error: "Safety Violation: Cannot demote a whitelisted Super Admin email" },
            { status: 400 }
          );
        }

        await db.collection("user").updateOne(
          { $or: userConditions },
          {
            $set: {
              role,
              updatedAt: new Date(),
            },
          }
        );

        await recordAdminAuditLog({
          adminId: callerId,
          adminEmail: adminSession.user.email,
          action: "USER_ROLE_CHANGE",
          category: "security",
          targetType: "user",
          targetId,
          targetName: targetUser.name || targetUser.email,
          metadata: { targetEmail: targetUser.email, newRole: role, oldRole: targetUser.role },
        });

        return NextResponse.json({
          success: true,
          message: `User ${targetUser.email} role updated to ${role === "admin" ? "Super Admin" : "Standard User"}.`,
        });
      }

      case "verify-email": {
        await db.collection("user").updateOne(
          { $or: userConditions },
          {
            $set: {
              emailVerified: true,
              updatedAt: new Date(),
            },
          }
        );

        await recordAdminAuditLog({
          adminId: callerId,
          adminEmail: adminSession.user.email,
          action: "USER_VERIFY_EMAIL",
          category: "security",
          targetType: "user",
          targetId,
          targetName: targetUser.name || targetUser.email,
          metadata: { targetEmail: targetUser.email },
        });

        return NextResponse.json({
          success: true,
          message: `User ${targetUser.email} email has been marked as verified.`,
        });
      }

      case "delete-user": {
        if (isSelf) {
          return NextResponse.json(
            { error: "Safety Violation: You cannot delete your own account" },
            { status: 400 }
          );
        }
        if (isSuperAdminEmail(targetUser.email)) {
          return NextResponse.json(
            { error: "Safety Violation: Cannot delete a whitelisted Super Admin account" },
            { status: 400 }
          );
        }

        // Clean up user, sessions, and memberships
        const targetObjId = ObjectId.isValid(targetId) ? new ObjectId(targetId) : null;
        const userOrObjIdConditions: any[] = [{ userId: targetId }];
        if (targetObjId) userOrObjIdConditions.push({ userId: targetObjId });

        await Promise.all([
          db.collection("user").deleteOne({ $or: userConditions }),
          db.collection("session").deleteMany({ $or: userOrObjIdConditions }),
          db.collection("member").deleteMany({ $or: userOrObjIdConditions }),
        ]);

        await recordAdminAuditLog({
          adminId: callerId,
          adminEmail: adminSession.user.email,
          action: "USER_DELETE",
          category: "security",
          targetType: "user",
          targetId,
          targetName: targetUser.name || targetUser.email,
          metadata: { targetEmail: targetUser.email },
        });

        return NextResponse.json({
          success: true,
          message: `User ${targetUser.email} and associated memberships have been removed.`,
        });
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (error: any) {
    console.error("Error managing user:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update user" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
