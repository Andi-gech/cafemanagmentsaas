import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { verifyChapaTransaction, getChapaTransaction, verifyChapaWebhookSignature } from "@/lib/chapa";
import { createOrUpdateSubscription, recordInvoice, PlanType } from "@/lib/subscriptions";
import { settleOrder, getActiveOrderByTable } from "@/lib/features/orders";
import { confirmRoomHoldPayment } from "@/lib/features/rooms";
import { getDb } from "@/lib/mongodb";
import { sendInvoiceReceiptEmail } from "@/lib/email";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

export async function handleChapaPaymentSettlement(txRef: string, verification: any, payload: any = {}) {
  const txDoc = await getChapaTransaction(txRef);
  const meta = txDoc?.meta || verification.raw?.meta || {};
  const eventType = meta.type || (txRef.startsWith("SUB-") ? "SUBSCRIPTION" : txRef.startsWith("BILL-") ? "TABLE_BILL" : txRef.startsWith("ROOM-") ? "ROOM_BOOKING" : null);

  const db = await getDb();

  // 1. Subscription Payment
  if (eventType === "SUBSCRIPTION") {
    const existingInvoice = await db.collection("invoices").findOne({ txRef });
    if (!existingInvoice && meta.organizationId && meta.userId) {
      const plan = (meta.plan || "starter") as PlanType;
      const billingCycle = (meta.billingCycle || "monthly") as "monthly" | "yearly";

      const updatedSub = await createOrUpdateSubscription({
        organizationId: meta.organizationId,
        userId: meta.userId,
        plan,
        billingCycle,
        allowedAccess: true,
      });

      const invoice = await recordInvoice({
        organizationId: meta.organizationId,
        userId: meta.userId,
        userEmail: meta.userEmail,
        plan,
        billingCycle,
        amount: verification.amount || meta.amount || 0,
        currency: "ETB",
        periodStart: new Date(),
        periodEnd: updatedSub.endDate,
      });

      if (invoice?.id) {
        await db.collection("invoices").updateOne(
          { id: invoice.id },
          {
            $set: {
              txRef,
              paymentMethod: "CHAPA",
              chapaReference: verification.raw?.reference || txRef,
            },
          }
        );
      }
      console.log(`[Chapa Webhook] Upgraded org ${meta.organizationId} to plan ${plan}`);

      if (meta.userEmail) {
        try {
          await sendInvoiceReceiptEmail({
            to: meta.userEmail,
            name: meta.userName || "Subscriber",
            planName: plan,
            amountETB: verification.amount || meta.amount || 0,
            billingCycle,
            txRef,
            invoiceNumber: invoice?.id,
            periodEnd: updatedSub.endDate,
          });
        } catch (mailErr) {
          console.warn("[Chapa Webhook] Non-blocking invoice receipt email failed:", mailErr);
        }
      }
    }
  }

  // 2. Customer Table Bill Payment
  else if (eventType === "TABLE_BILL") {
    const alreadySettled = await db.collection("orders").findOne({ txRef });
    if (!alreadySettled && meta.organizationId) {
      let orderToSettleId = meta.orderId;
      if (!orderToSettleId && meta.tableId) {
        const activeOrder = await getActiveOrderByTable(meta.organizationId, meta.tableId);
        if (activeOrder) {
          orderToSettleId = activeOrder.id;
        }
      }

      if (orderToSettleId) {
        await settleOrder(meta.organizationId, orderToSettleId, {
          method: "CHAPA",
          tipAmountETB: Number(meta.tipAmountETB) || 0,
          customerPhone: meta.customerPhone || "",
          txRef,
        });
        console.log(`[Chapa Webhook] Settled table bill for order ${orderToSettleId}`);
      }
    }
  }

  // 3. Hotel Room Booking Payment
  else if (eventType === "ROOM_BOOKING") {
    if (meta.holdId) {
      await confirmRoomHoldPayment(meta.holdId, {
        method: "CHAPA",
        txRef,
      });
      console.log(`[Chapa Webhook] Confirmed room hold ${meta.holdId}`);
    }
  }

  // 4. Upfront Paid Signup Subscription
  else if (eventType === "SIGNUP_SUBSCRIPTION" || txRef.startsWith("SIGNUP-")) {
    const pending = await db.collection("pending_signups").findOne({ txRef });
    if (pending && pending.status === "pending_payment") {
      try {
        const { decryptSecret } = await import("@/lib/signup-crypto");
        const { auth } = await import("@/lib/auth");
        const { randomUUID } = await import("crypto");
        const { ObjectId } = await import("mongodb");

        let existingUser = await db.collection("user").findOne({ email: pending.email });
        let userId = "";

        if (!existingUser) {
          const plainPassword = decryptSecret(pending.encryptedPassword);
          const authResponse = await auth.api.signUpEmail({
            body: {
              name: pending.name,
              email: pending.email,
              password: plainPassword,
            },
          });
          userId = authResponse?.user?.id || "";
        } else {
          userId = existingUser.id || existingUser._id?.toString();
        }

        if (userId) {
          const finalOrgId = randomUUID();
          const baseSlug = pending.name.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").slice(0, 16) || "cafe";
          let finalOrgSlug = baseSlug;
          let attempts = 0;
          while (await db.collection("organization").findOne({ slug: finalOrgSlug })) {
            finalOrgSlug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;
            attempts++;
            if (attempts > 5) break;
          }

          const now = new Date();
          await db.collection("organization").insertOne({
            _id: finalOrgId as any,
            id: finalOrgId,
            name: `${pending.name}'s Workspace`,
            slug: finalOrgSlug,
            logo: "",
            metadata: { themeColor: "#36c819", themeMode: "light", tagline: "" },
            createdAt: now,
          });

          await db.collection("member").insertOne({
            _id: randomUUID() as any,
            id: randomUUID(),
            organizationId: finalOrgId,
            userId: ObjectId.isValid(userId) ? new ObjectId(userId) : userId,
            role: "owner",
            createdAt: now,
          });

          const billingCycle = pending.billingCycle || (pending.plan === "yearly" ? "yearly" : "monthly");
          const endDate = new Date();
          if (billingCycle === "yearly") {
            endDate.setFullYear(endDate.getFullYear() + 1);
          } else {
            endDate.setMonth(endDate.getMonth() + 1);
          }

          const updatedSub = await createOrUpdateSubscription({
            organizationId: finalOrgId,
            userId,
            plan: pending.plan as PlanType,
            billingCycle,
            allowedAccess: true,
            customEndDate: endDate,
          });

          await recordInvoice({
            organizationId: finalOrgId,
            userId,
            userEmail: pending.email,
            plan: pending.plan as PlanType,
            billingCycle,
            amount: verification.amount || pending.amount,
            currency: "ETB",
            periodStart: new Date(),
            periodEnd: updatedSub.endDate,
          });

          await db.collection("pending_signups").updateOne(
            { txRef },
            {
              $set: {
                status: "completed",
                completedAt: new Date(),
                organizationId: finalOrgId,
                organizationSlug: finalOrgSlug,
                userId,
              },
            }
          );

          console.log(`[Chapa Webhook] Fully provisioned paid signup for ${pending.email} on ${pending.plan}`);
        }
      } catch (signupErr: any) {
        console.error("[Chapa Webhook] Failed to finalize pending signup:", signupErr);
      }
    }
  }

  return { success: true, eventType, meta };
}


async function _POST(req: NextRequest) {
  const db = await getDb();
  const eventId = randomUUID();
  let rawBody = "";
  let txRef = "";
  let payload: any = {};
  let signature: string | null = null;
  let isValidSignature = true;

  try {
    rawBody = await req.text();
    signature = req.headers.get("x-chapa-signature") || req.headers.get("chapa-signature");

    isValidSignature = verifyChapaWebhookSignature(rawBody, signature);
    if (!isValidSignature && signature) {
      console.warn("Chapa Webhook: Invalid HMAC signature");
      await db.collection("chapa_webhook_events").insertOne({
        id: eventId,
        status: "SIGNATURE_INVALID",
        signature,
        rawBody,
        createdAt: new Date(),
      });
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    txRef = payload.tx_ref || payload.trx_ref || payload.data?.tx_ref;
    if (!txRef) {
      return NextResponse.json({ received: true, note: "No tx_ref in payload" }, { status: 200 });
    }

    console.log(`[Chapa Webhook] Received event for txRef: ${txRef}`);

    // Authoritative verification against Chapa API directly
    const verification = await verifyChapaTransaction(txRef);
    if (!verification.success || verification.status !== "success") {
      console.log(`[Chapa Webhook] Transaction ${txRef} is not successful (status: ${verification.status})`);
      await db.collection("chapa_webhook_events").insertOne({
        id: eventId,
        txRef,
        status: "VERIFICATION_FAILED",
        verificationStatus: verification.status || "failed",
        signatureValid: isValidSignature,
        payload,
        createdAt: new Date(),
      });
      return NextResponse.json({ received: true, verified: false }, { status: 200 });
    }

    // Execute settlement
    const settlementResult = await handleChapaPaymentSettlement(txRef, verification, payload);

    // Record processed webhook event
    await db.collection("chapa_webhook_events").insertOne({
      id: eventId,
      txRef,
      status: "PROCESSED",
      eventType: settlementResult?.eventType || "PAYMENT",
      amount: verification.amount || payload.amount || 0,
      currency: verification.currency || "ETB",
      organizationId: settlementResult?.meta?.organizationId || null,
      signatureValid: isValidSignature,
      payload,
      createdAt: new Date(),
    });

    return NextResponse.json({ received: true, verified: true }, { status: 200 });
  } catch (err: any) {
    console.error("[Chapa Webhook Error]:", err);
    try {
      await db.collection("chapa_webhook_events").insertOne({
        id: eventId,
        txRef: txRef || "unknown",
        status: "ERROR",
        error: err.message || "Internal error",
        payload,
        createdAt: new Date(),
      });
    } catch {}
    return NextResponse.json({ received: true, error: err.message }, { status: 200 });
  }
}

export const POST = withApiLogging(_POST);
