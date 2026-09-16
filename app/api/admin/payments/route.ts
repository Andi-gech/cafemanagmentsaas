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
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search")?.trim() || "";

    const db = await getDb();
    const query: any = {};

    if (status && status !== "all") {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { txRef: { $regex: search, $options: "i" } },
        { eventType: { $regex: search, $options: "i" } },
        { organizationId: { $regex: search, $options: "i" } },
      ];
    }

    const [
      totalWebhooks,
      processedCount,
      failedCount,
      errorCount,
      filteredTotal,
      webhookEvents,
      invoices,
    ] = await Promise.all([
      db.collection("chapa_webhook_events").countDocuments(),
      db.collection("chapa_webhook_events").countDocuments({ status: "PROCESSED" }),
      db.collection("chapa_webhook_events").countDocuments({ status: "VERIFICATION_FAILED" }),
      db.collection("chapa_webhook_events").countDocuments({ status: "ERROR" }),
      db.collection("chapa_webhook_events").countDocuments(query),
      db
        .collection("chapa_webhook_events")
        .find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      db
        .collection("invoices")
        .find({})
        .sort({ createdAt: -1 })
        .limit(10)
        .toArray(),
    ]);

    // Calculate total volume from invoices
    const volumeAgg = await db.collection("invoices").aggregate([
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]).toArray();
    const totalVolume = volumeAgg[0]?.total || 0;

    return NextResponse.json({
      webhooks: webhookEvents.map((w: any) => ({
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
      })),
      recentInvoices: invoices.map((inv: any) => ({
        id: inv.id || inv._id?.toString(),
        txRef: inv.txRef,
        amount: inv.amount,
        currency: inv.currency || "ETB",
        plan: inv.plan,
        billingCycle: inv.billingCycle,
        userEmail: inv.userEmail,
        createdAt: inv.createdAt,
      })),
      pagination: {
        page,
        limit,
        total: filteredTotal,
        totalPages: Math.ceil(filteredTotal / limit),
      },
      stats: {
        totalVolume,
        totalWebhooks,
        processed: processedCount,
        failed: failedCount + errorCount,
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
