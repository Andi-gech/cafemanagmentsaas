import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import {
  getSubscriptionByOrg,
  createOrUpdateSubscription,
  getUserActiveMasterProSubscription,
  isSubscriptionActive,
  recordInvoice,
  PLANS,
  PlanType,
} from "@/lib/subscriptions";
import { requireOrgAccess } from "@/lib/tenant";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";

export const dynamic = "force-dynamic";

async function _GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedOrgId = searchParams.get("organizationId");

    // Enforce tenant authorization guard via DAL
    const authResult = await requireOrgAccess(request, {
      organizationId: requestedOrgId,
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { session, org, membership } = authResult.data;
    const targetOrgId = org.id || org._id?.toString();

    // Get subscription for organization
    let subscription = await getSubscriptionByOrg(targetOrgId);

    // If no subscription exists yet for this organization, auto-provision default free trial or inherit master Pro
    if (!subscription) {
      const masterSub = await getUserActiveMasterProSubscription(session.user.id);
      if (masterSub && membership.role === "owner") {
        subscription = await createOrUpdateSubscription({
          organizationId: targetOrgId,
          userId: session.user.id,
          plan: masterSub.plan,
          billingCycle: masterSub.billingCycle,
          customEndDate: masterSub.endDate,
          parentSubscriptionId: masterSub.id,
          inheritedFromOrgId: masterSub.organizationId,
          isInherited: true,
          allowedAccess: true,
        });
      } else {
        subscription = await createOrUpdateSubscription({
          organizationId: targetOrgId,
          userId: session.user.id,
          plan: "free",
          billingCycle: "none",
          allowedAccess: true,
        });
      }
    }

    const isActive = isSubscriptionActive(subscription);

    return NextResponse.json({
      subscription,
      isActive,
      plans: PLANS,
      activeOrgId: targetOrgId,
      userRole: membership.role,
      organization: {
        id: targetOrgId,
        name: org.name,
        slug: org.slug,
        logo: org.logo || "",
      },
    });
  } catch (error: any) {
    console.error("Error fetching subscription:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch subscription" },
      { status: 500 }
    );
  }
}

async function _POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { plan, billingCycle = "monthly", organizationId: requestedOrgId } = body;

    const VALID_PLANS = ["free", "monthly", "yearly", "starter", "cafe", "hotel"];
    if (!VALID_PLANS.includes(plan)) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }

    // Strict Security Guard: Direct upgrades without payment are prohibited.
    // All paid subscriptions MUST be completed through Chapa payment gateway.
    if (plan !== "free") {
      return NextResponse.json(
        {
          error: "Direct subscription upgrades are disabled. All paid subscriptions must be processed through Chapa checkout.",
          code: "CHAPA_PAYMENT_REQUIRED",
          checkoutEndpoint: "/api/subscriptions/checkout",
        },
        { status: 402 }
      );
    }

    // Strict Tier A Ownership Gate: Only organization owner can mutate billing plan
    const authResult = await requireOrgAccess(request, {
      organizationId: requestedOrgId,
      requiredRole: ["owner"],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { session, org } = authResult.data;
    const targetOrgId = org.id || org._id?.toString();

    const db = await getDb();

    let isOverQuota = false;
    let activeMembersCount = 0;
    const freeMaxSeats = SUBSCRIPTION_CONFIG.plans.free.maxSeats;

    // Graceful Downgrade Policy:
    // When downgrading to Free, NEVER hold the customer's billing hostage even if active members exceed 5 seats.
    // Instead, permit the downgrade immediately (halting future charges), revoke pending invitations,
    // and place the workspace into an over-quota read-only state via the DAL until excess seats are removed.
    if (plan === "free") {
      const orgConditions: any[] = [{ organizationId: targetOrgId }];
      if (ObjectId.isValid(targetOrgId)) {
        orgConditions.push({ organizationId: new ObjectId(targetOrgId) });
      }

      activeMembersCount = await db.collection("member").countDocuments({
        $or: orgConditions,
      });

      isOverQuota = activeMembersCount > freeMaxSeats;

      // Automatically revoke pending invitations that would breach the free tier limit
      const availableInviteSlots = Math.max(0, freeMaxSeats - activeMembersCount);
      const pendingInvites = await db
        .collection("invitation")
        .find({
          $and: [
            { $or: orgConditions },
            { status: "pending" },
            { expiresAt: { $gt: new Date() } },
          ],
        })
        .sort({ createdAt: 1 })
        .toArray();

      if (pendingInvites.length > availableInviteSlots) {
        const invitesToCancel = pendingInvites.slice(availableInviteSlots);
        const cancelIds = invitesToCancel.map((inv: any) => inv.id || inv._id);
        const cancelConditions: any[] = [{ id: { $in: cancelIds } }];
        const validCancelObjectIds = cancelIds
          .filter((id: any) => ObjectId.isValid(id))
          .map((id: any) => new ObjectId(id));
        if (validCancelObjectIds.length > 0) {
          cancelConditions.push({ _id: { $in: validCancelObjectIds } });
        }

        await db.collection("invitation").updateMany(
          { $or: cancelConditions },
          {
            $set: {
              status: "canceled",
              canceledReason: "Plan downgraded to Free tier",
              updatedAt: new Date(),
            },
          }
        );
      }
    }

    const updatedSub = await createOrUpdateSubscription({
      organizationId: targetOrgId,
      userId: session.user.id,
      plan: plan as PlanType,
      billingCycle: plan === "yearly" ? "yearly" : plan === "monthly" ? "monthly" : "none",
      allowedAccess: true,
    });

    let generatedInvoice = null;
    if (plan !== "free") {
      const planDef = (SUBSCRIPTION_CONFIG.plans as any)[plan];
      if (planDef) {
        generatedInvoice = await recordInvoice({
          organizationId: targetOrgId,
          userId: session.user.id,
          userEmail: session.user.email,
          plan: plan as PlanType,
          billingCycle: plan === "yearly" ? "yearly" : "monthly",
          amount: planDef.price,
          currency: planDef.currency,
          periodStart: new Date(),
          periodEnd: updatedSub.endDate,
        });
      }
    }

    return NextResponse.json({
      success: true,
      subscription: updatedSub,
      invoice: generatedInvoice,
      overQuota: isOverQuota,
      activeMembers: activeMembersCount,
      maxSeats: freeMaxSeats,
      message: isOverQuota
        ? `Downgraded to ${SUBSCRIPTION_CONFIG.plans.free.name}. Your workspace currently has ${activeMembersCount} active members, exceeding the ${freeMaxSeats} seat limit. Future billing has stopped. Workspace modifications are restricted until excess members are removed or you upgrade.`
        : `Successfully switched to ${plan.toUpperCase()} plan for ${org.name}`,
    });
  } catch (error: any) {
    console.error("Error updating subscription:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update subscription" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
