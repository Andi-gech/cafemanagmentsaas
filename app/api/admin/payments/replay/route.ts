import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { verifyChapaTransaction } from "@/lib/chapa";
import { handleChapaPaymentSettlement } from "@/app/api/payments/chapa/webhook/route";
import { getDb } from "@/lib/mongodb";
import { recordAdminAuditLog } from "@/lib/audit";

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
    const { txRef, webhookId } = body;

    if (!txRef) {
      return NextResponse.json({ error: "Transaction Reference (txRef) is required" }, { status: 400 });
    }

    // 1. Authoritatively verify with Chapa
    const verification = await verifyChapaTransaction(txRef);
    if (!verification.success || verification.status !== "success") {
      return NextResponse.json(
        {
          error: `Transaction ${txRef} is not marked as successful on Chapa (Status: ${verification.status || "unverified"})`,
        },
        { status: 400 }
      );
    }

    // 2. Reprocess settlement
    const settlement = await handleChapaPaymentSettlement(txRef, verification);

    const db = await getDb();

    // 3. Mark transaction as SUCCESS in chapa_transactions
    await db.collection("chapa_transactions").updateOne(
      { txRef },
      {
        $set: {
          status: "SUCCESS",
          verifiedAt: new Date(),
          verifiedData: verification.raw || {},
          replayedBy: adminSession.user.email,
        },
      }
    );

    // 4. Mark or record webhook as processed in database
    if (webhookId) {
      await db.collection("chapa_webhook_events").updateOne(
        { id: webhookId },
        {
          $set: {
            status: "PROCESSED",
            replayedAt: new Date(),
            replayedBy: adminSession.user.email,
          },
        }
      );
    } else {
      await db.collection("chapa_webhook_events").updateOne(
        { txRef },
        {
          $set: {
            status: "PROCESSED",
            replayedAt: new Date(),
            replayedBy: adminSession.user.email,
            amount: verification.amount || 0,
            currency: verification.currency || "ETB",
            eventType: settlement?.eventType || "PAYMENT",
          },
          $setOnInsert: {
            id: txRef,
            txRef,
            signatureValid: true,
            createdAt: new Date(),
            payload: verification.raw || {},
          },
        },
        { upsert: true }
      );
    }

    // 4. Record Audit Log
    await recordAdminAuditLog({
      adminId: String(adminSession.user.id),
      adminEmail: adminSession.user.email,
      action: "WEBHOOK_REPLAY",
      category: "billing",
      targetType: "payment",
      targetId: txRef,
      metadata: { txRef, webhookId, verificationStatus: verification.status, amount: verification.amount },
    });

    return NextResponse.json({
      success: true,
      message: `Transaction ${txRef} has been re-verified and reprocessed successfully.`,
      settlement,
    });
  } catch (error: any) {
    console.error("Error replaying webhook:", error);
    return NextResponse.json(
      { error: error.message || "Failed to reprocess webhook" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
