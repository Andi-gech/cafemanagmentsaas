import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { grantEmergencySubscriptionExtension } from "@/lib/subscriptions";
import { recordAdminAuditLog } from "@/lib/audit";
import { sendEmergencyExtensionEmail } from "@/lib/email";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

async function _POST(req: NextRequest) {
  try {
    const session = await validateSuperAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized: Super Admin access required" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { organizationId, days = 7, reason = "Operational emergency extension", notifyOwner = true } = body;

    if (!organizationId) {
      return NextResponse.json({ error: "organizationId is required" }, { status: 400 });
    }

    const numDays = Number(days);
    if (isNaN(numDays) || numDays <= 0 || numDays > 365) {
      return NextResponse.json({ error: "Days must be a positive number between 1 and 365" }, { status: 400 });
    }

    const db = await getDb();

    // 1. Resolve Organization
    const orgDoc = await db.collection("organization").findOne({
      $or: [
        { id: organizationId },
        ...(ObjectId.isValid(organizationId) ? [{ _id: new ObjectId(organizationId) }] : []),
        { slug: organizationId },
      ],
    });

    const targetOrgId = orgDoc?.id || orgDoc?._id?.toString() || organizationId;
    const orgName = orgDoc?.name || "Workspace";

    // 2. Grant the Emergency Extension
    const result = await grantEmergencySubscriptionExtension({
      organizationId: targetOrgId,
      adminId: session.user.id,
      adminEmail: session.user.email,
      days: numDays,
      reason: String(reason).trim(),
    });

    // 3. Centralized Forensic Audit Trail
    await recordAdminAuditLog({
      adminId: session.user.id,
      adminEmail: session.user.email,
      action: "EMERGENCY_BILLING_EXTENSION",
      category: "billing",
      targetType: "organization",
      targetId: targetOrgId,
      targetName: orgName,
      metadata: {
        days: numDays,
        reason,
        previousEndDate: result.previousEndDate,
        newEndDate: result.newEndDate,
      },
    });

    // 4. Optionally Notify Workspace Owner via Transactional Email
    let emailDispatched = false;
    if (notifyOwner) {
      try {
        const ownerMember = await db.collection("member").findOne({
          organizationId: targetOrgId,
          role: "owner",
        });

        if (ownerMember) {
          const ownerUserConditions: any[] = [{ id: String(ownerMember.userId) }];
          if (ObjectId.isValid(String(ownerMember.userId))) {
            ownerUserConditions.push({ _id: new ObjectId(String(ownerMember.userId)) });
          }
          const ownerUser = await db.collection("user").findOne({ $or: ownerUserConditions });

          if (ownerUser?.email) {
            emailDispatched = await sendEmergencyExtensionEmail({
              to: ownerUser.email,
              name: ownerUser.name || "Owner",
              orgName,
              days: numDays,
              newEndDate: result.newEndDate,
              reason,
            });
          }
        }
      } catch (emailErr) {
        console.error("[EmergencyExtension] Failed to send owner email notification:", emailErr);
      }
    }

    const formattedEnd = new Date(result.newEndDate).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    return NextResponse.json({
      success: true,
      message: `Emergency extension granted (+${numDays} days) for ${orgName}. Uninterrupted service guaranteed until ${formattedEnd}.`,
      subscription: result.subscription,
      emailDispatched,
    });
  } catch (err: any) {
    console.error("[EmergencyExtension] Error granting emergency extension:", err);
    return NextResponse.json({ error: err.message || "Failed to grant emergency extension" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
