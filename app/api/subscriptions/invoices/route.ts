import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import {
  getInvoicesByOrg,
  getSubscriptionByOrg,
  recordInvoice,
  PlanType,
} from "@/lib/subscriptions";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedOrgId = searchParams.get("organizationId");

    const authResult = await requireOrgAccess(req, {
      organizationId: requestedOrgId,
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { session, org } = authResult.data;
    const targetOrgId = org.id || org._id?.toString();

    let invoices = await getInvoicesByOrg(targetOrgId);

    // Fallback Backfill: If an organization is on a paid plan with 0 invoice history (e.g. legacy workspace),
    // automatically generate their founding invoice record so accounting is never blank.
    if (invoices.length === 0) {
      const activeSub = await getSubscriptionByOrg(targetOrgId);
      if (activeSub && (activeSub.plan === "monthly" || activeSub.plan === "yearly")) {
        const planDef = (SUBSCRIPTION_CONFIG.plans as any)[activeSub.plan];
        const initialInvoice = await recordInvoice({
          organizationId: targetOrgId,
          userId: activeSub.userId || session.user.id,
          userEmail: session.user.email,
          plan: activeSub.plan as PlanType,
          billingCycle: activeSub.billingCycle || (activeSub.plan === "yearly" ? "yearly" : "monthly"),
          amount: activeSub.amount || planDef.price,
          currency: activeSub.currency || planDef.currency,
          periodStart: activeSub.startDate,
          periodEnd: activeSub.endDate,
          description: `${planDef.name} Subscription (${activeSub.plan === "yearly" ? "12 Months" : "1 Month"})`,
          status: "paid",
        });
        invoices = [initialInvoice];
      }
    }

    return NextResponse.json({
      invoices,
    });
  } catch (err: any) {
    console.error("Error fetching invoices:", err);
    return NextResponse.json(
      { error: err.message || "Failed to fetch invoices" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
