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
    const tab = searchParams.get("tab") || "transactions"; // "transactions" | "invoices" | "webhooks"
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search")?.trim() || "";

    const db = await getDb();

    // Stats queries across all collections
    const [
      totalTxCount,
      successfulTxCount,
      initiatedTxCount,
      failedTxCount,
      totalInvoiceCount,
      paidInvoiceCount,
      totalWebhookCount,
      processedWebhookCount,
      failedWebhookCount,
    ] = await Promise.all([
      db.collection("chapa_transactions").countDocuments(),
      db.collection("chapa_transactions").countDocuments({ status: "SUCCESS" }),
      db.collection("chapa_transactions").countDocuments({ status: "INITIATED" }),
      db.collection("chapa_transactions").countDocuments({ status: "FAILED" }),
      db.collection("invoices").countDocuments(),
      db.collection("invoices").countDocuments({ status: "paid" }),
      db.collection("chapa_webhook_events").countDocuments(),
      db.collection("chapa_webhook_events").countDocuments({ status: "PROCESSED" }),
      db.collection("chapa_webhook_events").countDocuments({
        status: { $in: ["VERIFICATION_FAILED", "ERROR", "SIGNATURE_INVALID"] },
      }),
    ]);

    // Calculate total invoiced & settled volume
    const invoiceVolumeAgg = await db.collection("invoices").aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]).toArray();

    const txVolumeAgg = await db.collection("chapa_transactions").aggregate([
      { $match: { status: "SUCCESS" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]).toArray();

    const invoiceVolume = invoiceVolumeAgg[0]?.total || 0;
    const txVolume = txVolumeAgg[0]?.total || 0;
    const totalVolume = Math.max(invoiceVolume, txVolume);

    let transactions: any[] = [];
    let invoices: any[] = [];
    let webhooks: any[] = [];
    let filteredTotal = 0;

    if (tab === "webhooks") {
      const webhookQuery: any = {};
      if (status && status !== "all") {
        webhookQuery.status = status;
      }
      if (search) {
        webhookQuery.$or = [
          { txRef: { $regex: search, $options: "i" } },
          { eventType: { $regex: search, $options: "i" } },
          { organizationId: { $regex: search, $options: "i" } },
        ];
      }

      const [whDocs, whTotal] = await Promise.all([
        db
          .collection("chapa_webhook_events")
          .find(webhookQuery)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        db.collection("chapa_webhook_events").countDocuments(webhookQuery),
      ]);

      filteredTotal = whTotal;
      webhooks = whDocs.map((w: any) => ({
        id: w.id || w._id?.toString(),
        txRef: w.txRef,
        status: w.status || "UNKNOWN",
        eventType: w.eventType || "PAYMENT",
        amount: w.amount || 0,
        currency: w.currency || "ETB",
        organizationId: w.organizationId || null,
        signatureValid: w.signatureValid !== false,
        error: w.error || null,
        payload: w.payload || {},
        createdAt: w.createdAt,
      }));
    } else if (tab === "invoices") {
      const invQuery: any = {};
      if (status && status !== "all") {
        invQuery.status = status.toLowerCase();
      }
      if (search) {
        invQuery.$or = [
          { txRef: { $regex: search, $options: "i" } },
          { invoiceNumber: { $regex: search, $options: "i" } },
          { userEmail: { $regex: search, $options: "i" } },
          { plan: { $regex: search, $options: "i" } },
          { organizationId: { $regex: search, $options: "i" } },
        ];
      }

      const [invDocs, invTotal] = await Promise.all([
        db
          .collection("invoices")
          .find(invQuery)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        db.collection("invoices").countDocuments(invQuery),
      ]);

      filteredTotal = invTotal;
      invoices = invDocs.map((inv: any) => ({
        id: inv.id || inv._id?.toString(),
        invoiceNumber: inv.invoiceNumber || inv.id,
        txRef: inv.txRef || null,
        amount: inv.amount || 0,
        currency: inv.currency || "ETB",
        status: inv.status || "paid",
        plan: inv.plan || "starter",
        billingCycle: inv.billingCycle || "monthly",
        userEmail: inv.userEmail || "—",
        organizationId: inv.organizationId || null,
        paymentMethod: inv.paymentMethod || "CHAPA",
        createdAt: inv.createdAt,
      }));
    } else {
      // Default: "transactions" (chapa_transactions)
      const txQuery: any = {};
      if (status && status !== "all") {
        txQuery.status = status.toUpperCase();
      }
      if (search) {
        txQuery.$or = [
          { txRef: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
          { organizationId: { $regex: search, $options: "i" } },
          { "meta.type": { $regex: search, $options: "i" } },
          { "meta.email": { $regex: search, $options: "i" } },
          { "meta.name": { $regex: search, $options: "i" } },
          { "meta.plan": { $regex: search, $options: "i" } },
        ];
      }

      const [txDocs, txTotal] = await Promise.all([
        db
          .collection("chapa_transactions")
          .find(txQuery)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        db.collection("chapa_transactions").countDocuments(txQuery),
      ]);

      filteredTotal = txTotal;
      transactions = txDocs.map((t: any) => {
        const meta = t.meta || {};
        const eventType =
          meta.type ||
          (t.txRef?.startsWith("SUB-")
            ? "SUBSCRIPTION"
            : t.txRef?.startsWith("SIGNUP-")
            ? "SIGNUP_SUBSCRIPTION"
            : t.txRef?.startsWith("ROOM-")
            ? "ROOM_BOOKING"
            : t.txRef?.startsWith("BILL-")
            ? "TABLE_BILL"
            : "PAYMENT");

        return {
          id: t._id?.toString() || t.txRef,
          txRef: t.txRef,
          amount: t.amount || 0,
          currency: t.currency || "ETB",
          status: t.status || "INITIATED",
          eventType,
          email: t.email || meta.email || meta.userEmail || "—",
          customerName:
            meta.name ||
            [meta.firstName, meta.lastName].filter(Boolean).join(" ") ||
            (t.verifiedData?.first_name
              ? [t.verifiedData?.first_name, t.verifiedData?.last_name].filter(Boolean).join(" ")
              : "Customer"),
          plan: meta.plan || null,
          billingCycle: meta.billingCycle || null,
          organizationId: t.organizationId || meta.organizationId || null,
          paymentMethod: t.paymentMethod || t.verifiedData?.method || "CHAPA",
          checkoutUrl: t.checkoutUrl || null,
          verifiedAt: t.verifiedAt || null,
          createdAt: t.createdAt,
          payload: t.verifiedData || t.meta || {},
        };
      });
    }

    // Always fetch recent invoices for quick reference
    const recentInvoicesDocs = await db
      .collection("invoices")
      .find({})
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray();

    const recentInvoices = recentInvoicesDocs.map((inv: any) => ({
      id: inv.id || inv._id?.toString(),
      invoiceNumber: inv.invoiceNumber || inv.id,
      txRef: inv.txRef,
      amount: inv.amount,
      currency: inv.currency || "ETB",
      status: inv.status || "paid",
      plan: inv.plan,
      billingCycle: inv.billingCycle,
      userEmail: inv.userEmail,
      createdAt: inv.createdAt,
    }));

    return NextResponse.json({
      activeTab: tab,
      transactions,
      invoices,
      webhooks,
      recentInvoices,
      pagination: {
        page,
        limit,
        total: filteredTotal,
        totalPages: Math.ceil(filteredTotal / limit) || 1,
      },
      stats: {
        totalVolume,
        totalTransactions: totalTxCount,
        successfulTransactions: successfulTxCount,
        initiatedTransactions: initiatedTxCount,
        failedTransactions: failedTxCount,
        totalInvoices: totalInvoiceCount,
        paidInvoices: paidInvoiceCount,
        totalWebhooks: totalWebhookCount,
        processedWebhooks: processedWebhookCount,
        failedWebhooks: failedWebhookCount,
        // Legacy backward compatibility fields
        processed: successfulTxCount || processedWebhookCount,
        failed: failedTxCount + failedWebhookCount,
      },
    });
  } catch (error: any) {
    console.error("Error fetching payments and webhook logs:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch payments and webhooks" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
