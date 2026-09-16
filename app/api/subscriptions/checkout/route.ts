import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { SUBSCRIPTION_CONFIG, PlanId } from "@/config/subscriptions";
import { initializeChapaTransaction, getBaseAppUrl } from "@/lib/chapa";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { plan, billingCycle = "monthly", organizationId: requestedOrgId } = body;

    // Strict validation
    const VALID_PAID_PLANS: PlanId[] = ["starter", "cafe", "hotel", "monthly", "yearly"];
    if (!VALID_PAID_PLANS.includes(plan)) {
      return NextResponse.json(
        { error: "Invalid plan selected for Chapa checkout" },
        { status: 400 }
      );
    }

    let resolvedOrgId = requestedOrgId || req.cookies.get("active_org_id")?.value;
    if (!resolvedOrgId) {
      const { requireAuthUser } = await import("@/lib/tenant");
      const userAuth = await requireAuthUser(req);
      if (userAuth.success) {
        const { getDb } = await import("@/lib/mongodb");
        const { ObjectId } = await import("mongodb");
        const db = await getDb();
        const userId = userAuth.data.session.user.id;
        const userQuery: any[] = [{ userId }];
        if (ObjectId.isValid(userId)) {
          userQuery.push({ userId: new ObjectId(userId) });
        }
        const member = await db.collection("member").findOne({
          $or: userQuery,
          role: "owner",
        });
        if (member) {
          resolvedOrgId = member.organizationId;
        }
      }
    }

    const authResult = await requireOrgAccess(req, {
      organizationId: resolvedOrgId,
      requiredRole: ["owner"],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { session, org } = authResult.data;
    const targetOrgId = org.id || org._id?.toString();
    const planConfig = SUBSCRIPTION_CONFIG.plans[plan as PlanId];

    if (!planConfig || !planConfig.price) {
      return NextResponse.json(
        { error: "Plan configuration not found or price missing" },
        { status: 400 }
      );
    }

    const baseUrl = getBaseAppUrl();
    const txRef = `SUB-${targetOrgId.slice(0, 8)}-${plan}-${Date.now()}`;
    const returnUrl = `${baseUrl}/w/${org.slug}/billing?payment=chapa_success&tx_ref=${encodeURIComponent(txRef)}`;
    const callbackUrl = `${baseUrl}/api/payments/chapa/webhook`;

    const nameParts = (session.user.name || "Workspace Owner").trim().split(" ");
    const firstName = nameParts[0] || "Workspace";
    const lastName = nameParts.slice(1).join(" ") || "Owner";

    const chapaResult = await initializeChapaTransaction({
      amount: planConfig.price,
      currency: "ETB",
      email: session.user.email,
      firstName,
      lastName,
      txRef,
      returnUrl,
      callbackUrl,
      customization: {
        title: `CaféOS - ${planConfig.name}`,
        description: `Upgrade subscription for ${org.name} (${planConfig.price.toLocaleString()} ETB/${billingCycle})`,
      },
      meta: {
        type: "SUBSCRIPTION",
        organizationId: targetOrgId,
        orgSlug: org.slug,
        userId: session.user.id,
        userEmail: session.user.email,
        plan,
        billingCycle,
        amount: planConfig.price,
      },
    });

    return NextResponse.json({
      success: true,
      checkoutUrl: chapaResult.checkoutUrl,
      txRef,
      plan,
      amount: planConfig.price,
    });
  } catch (err: any) {
    console.error("Error creating Chapa subscription checkout:", err);
    return NextResponse.json(
      { error: err.message || "Failed to initiate Chapa checkout" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
