import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { verifyChapaTransaction, getChapaTransaction } from "@/lib/chapa";
import { createOrUpdateSubscription, recordInvoice, PlanType } from "@/lib/subscriptions";
import { SUBSCRIPTION_CONFIG, PlanId } from "@/config/subscriptions";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { sendInvoiceReceiptEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { txRef, organizationId: requestedOrgId } = body;

    if (!txRef || typeof txRef !== "string") {
      return NextResponse.json({ error: "Transaction reference (txRef) is required" }, { status: 400 });
    }

    // Retrieve transaction document to resolve organization if not explicitly provided
    const txDoc = await getChapaTransaction(txRef);
    const resolvedOrgId =
      requestedOrgId ||
      txDoc?.organizationId ||
      txDoc?.meta?.organizationId;

    const authResult = await requireOrgAccess(req, {
      organizationId: resolvedOrgId,
      requiredRole: ["owner"],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { session, org } = authResult.data;
    const targetOrgId = org.id || org._id?.toString();

    // 1. Authoritative verification with Chapa API (with polling retries for bank latency)
    let verifyResult = await verifyChapaTransaction(txRef);
    let attempts = 0;
    while ((!verifyResult.success || verifyResult.status === "pending") && attempts < 3) {
      attempts++;
      await new Promise((resolve) => setTimeout(resolve, 1500));
      verifyResult = await verifyChapaTransaction(txRef);
    }

    if (!verifyResult.success || verifyResult.status !== "success") {
      const isPending = verifyResult.status === "pending";
      return NextResponse.json(
        {
          success: false,
          error: isPending
            ? "Payment is still processing with the bank gateway. Please wait a moment and verify again."
            : verifyResult.error || "Payment has not been confirmed or verified by Chapa",
          status: verifyResult.status || "unverified",
        },
        { status: isPending ? 202 : 400 }
      );
    }

    // 2. Retrieve metadata
    const meta = txDoc?.meta || verifyResult.raw?.meta || {};
    const plan = (meta.plan || "starter") as PlanId;
    const billingCycle = (meta.billingCycle || "monthly") as "monthly" | "yearly";
    const planConfig = SUBSCRIPTION_CONFIG.plans[plan];

    const db = await getDb();

    // 3. Check for existing invoice with this txRef to prevent duplicate processing
    const existingInvoice = await db.collection("invoices").findOne({ txRef });
    if (existingInvoice) {
      const currentSub = await db.collection("subscriptions").findOne({ organizationId: targetOrgId });
      return NextResponse.json({
        success: true,
        alreadyProcessed: true,
        message: "Payment already verified and applied to subscription",
        subscription: currentSub,
        invoice: existingInvoice,
      });
    }

    // 4. Upgrade subscription in database
    const updatedSub = await createOrUpdateSubscription({
      organizationId: targetOrgId,
      userId: session.user.id,
      plan: plan as PlanType,
      billingCycle,
      allowedAccess: true,
    });

    // 5. Record invoice in ledger
    const amount = verifyResult.amount || planConfig?.price || 0;
    const invoice = await recordInvoice({
      organizationId: targetOrgId,
      userId: session.user.id,
      userEmail: session.user.email,
      plan: plan as PlanType,
      billingCycle,
      amount,
      currency: "ETB",
      periodStart: new Date(),
      periodEnd: updatedSub.endDate,
    });

    // Update invoice with payment gateway reference
    if (invoice?.id) {
      await db.collection("invoices").updateOne(
        { id: invoice.id },
        {
          $set: {
            txRef,
            paymentMethod: "CHAPA",
            chapaReference: verifyResult.raw?.reference || txRef,
          },
        }
      );
    }

    // Mark user email as verified since payment confirms authenticity
    try {
      const userLookup: any[] = [{ id: session.user.id }];
      if (ObjectId.isValid(session.user.id)) {
        userLookup.push({ _id: new ObjectId(session.user.id) });
      }
      await db.collection("user").updateOne(
        { $or: userLookup },
        { $set: { emailVerified: true, updatedAt: new Date() } }
      );
    } catch (e) {
      console.warn("Non-blocking email verified sync failed:", e);
    }

    // 6. Send invoice receipt email to subscriber
    try {
      await sendInvoiceReceiptEmail({
        to: session.user.email,
        name: session.user.name || "Subscriber",
        planName: planConfig?.name || plan,
        amountETB: amount,
        billingCycle,
        txRef,
        invoiceNumber: invoice?.invoiceNumber || invoice?.id,
        periodEnd: updatedSub.endDate,
      });
    } catch (mailErr) {
      console.warn("Non-blocking invoice receipt email failed:", mailErr);
    }

    return NextResponse.json({
      success: true,
      subscription: updatedSub,
      invoice,
      message: `Successfully upgraded to ${planConfig?.name || plan.toUpperCase()} via Chapa!`,
    });
  } catch (err: any) {
    console.error("Error verifying Chapa subscription payment:", err);
    return NextResponse.json(
      { error: err.message || "Failed to verify subscription payment" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
