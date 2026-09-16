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
    const { organizationId, featureFlags } = body;

    if (!organizationId || typeof featureFlags !== "object") {
      return NextResponse.json({ error: "organizationId and featureFlags object required" }, { status: 400 });
    }

    const db = await getDb();
    const orgConditions: any[] = [{ id: organizationId }];
    if (ObjectId.isValid(organizationId)) {
      orgConditions.push({ _id: new ObjectId(organizationId) });
    }

    const org = await db.collection("organization").findOne({ $or: orgConditions });
    if (!org) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    await db.collection("organization").updateOne(
      { $or: orgConditions },
      {
        $set: {
          featureFlags,
          updatedAt: new Date(),
        },
      }
    );

    await recordAdminAuditLog({
      adminId: String(adminSession.user.id),
      adminEmail: adminSession.user.email,
      action: "FEATURE_FLAG_UPDATE",
      category: "tenants",
      targetType: "organization",
      targetId: organizationId,
      targetName: org.name,
      metadata: { featureFlags, previous: org.featureFlags || {} },
    });

    return NextResponse.json({
      success: true,
      message: `Feature flags updated for ${org.name}`,
      featureFlags,
    });
  } catch (error: any) {
    console.error("Error updating feature flags:", error);
    return NextResponse.json({ error: error.message || "Failed to update feature flags" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
