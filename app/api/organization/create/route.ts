import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";
import {
  createOrUpdateSubscription,
  userHasActiveProAccess,
  getUserActiveMasterProSubscription,
} from "@/lib/subscriptions";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";
import { requireAuthUser } from "@/lib/tenant";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireAuthUser(req);
    if (!authResult.success) {
      return authResult.response;
    }
    const { session } = authResult.data;

    const body = await req.json();
    const { name, slug, logo, themeColor, plan } = body || {};

    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return NextResponse.json(
        { error: "Organization name must be at least 2 characters" },
        { status: 400 }
      );
    }

    const cleanName = name.trim();
    const db = await getDb();

    // 1. Origin Isolation Gate:
    // Check caller's account origin and verify they are authorized to provision workspaces
    const userConditions: any[] = [{ id: session.user.id }];
    if (ObjectId.isValid(session.user.id)) {
      userConditions.push({ _id: new ObjectId(session.user.id) });
    }
    const userDoc = await db.collection("user").findOne({ $or: userConditions });

    // Check user's subscription tier: Only active, unexpired Monthly or Yearly Pro can create additional organizations!
    const masterSub = await getUserActiveMasterProSubscription(session.user.id);
    const isPro = Boolean(masterSub);

    // Count existing owned organizations
    const queryConditions: any[] = [{ userId: session.user.id }];
    if (ObjectId.isValid(session.user.id)) {
      queryConditions.push({ userId: new ObjectId(session.user.id) });
    }

    const existingCount = await db.collection("member").countDocuments({
      $or: queryConditions,
      role: "owner",
    });

    const isRestrictedMember =
      userDoc?.accountType === "member" &&
      existingCount === 0 &&
      !userDoc?.canCreateOrganization;

    if (isRestrictedMember) {
      return NextResponse.json(
        {
          error: "Your account is enrolled as an invited team member. Organization creation is restricted to organization founders. To start an independent company, activate a founder plan.",
          code: "INVITED_MEMBER_CREATION_RESTRICTED",
        },
        { status: 403 }
      );
    }

    const freePlan = SUBSCRIPTION_CONFIG.plans.free;
    const monthlyPlan = SUBSCRIPTION_CONFIG.plans.monthly;
    const yearlyPlan = SUBSCRIPTION_CONFIG.plans.yearly;

    if (!isPro && existingCount >= freePlan.maxOrganizations) {
      return NextResponse.json(
        {
          error: `Your ${freePlan.name} includes ${freePlan.maxOrganizations} organization workspace. Please upgrade to ${monthlyPlan.name} (${monthlyPlan.currencySymbol}${monthlyPlan.price}) or ${yearlyPlan.name} (${yearlyPlan.currencySymbol}${yearlyPlan.price}) to create additional organizations.`,
          code: "UPGRADE_REQUIRED",
        },
        { status: 403 }
      );
    }

    const RESERVED_SLUGS = new Set([
      "api", "admin", "dashboard", "settings", "billing", "invite", "sign-in",
      "sign-up", "w", "app", "auth", "null", "undefined", "system", "super-admin",
      "organization", "organizations", "account", "profile", "pricing", "login", "register"
    ]);

    const isCustomSlug = typeof slug === "string" && slug.trim().length > 0;
    let baseSlug = isCustomSlug
      ? slug.trim().toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-")
      : cleanName.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").slice(0, 16);

    if (!baseSlug) baseSlug = "org";

    if (isCustomSlug) {
      if (RESERVED_SLUGS.has(baseSlug)) {
        return NextResponse.json(
          { error: `The workspace slug "${baseSlug}" is a reserved system keyword. Please choose another slug.` },
          { status: 400 }
        );
      }

      const existingCustom = await db.collection("organization").findOne({ slug: baseSlug });
      if (existingCustom) {
        return NextResponse.json(
          { error: `The workspace slug "${baseSlug}" is already taken. Please choose another slug.` },
          { status: 409 }
        );
      }
    }

    // Ensure generated slug is unique and not reserved
    let finalSlug = baseSlug;
    let attempts = 0;
    while (RESERVED_SLUGS.has(finalSlug) || (await db.collection("organization").findOne({ slug: finalSlug }))) {
      finalSlug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;
      attempts++;
      if (attempts > 5) break;
    }

    const orgId = randomUUID();
    const now = new Date();

    const newOrg = {
      _id: orgId as any,
      id: orgId,
      name: cleanName,
      slug: finalSlug,
      logo: logo || "",
      metadata: {
        themeColor: themeColor || "#36c819",
        themeMode: "light",
        tagline: "",
      },
      createdAt: now,
    };

    await db.collection("organization").insertOne(newOrg as any);

    // Add user as owner member
    const memberId = randomUUID();
    const memberUserId = ObjectId.isValid(session.user.id)
      ? new ObjectId(session.user.id)
      : session.user.id;

    await db.collection("member").insertOne({
      _id: memberId as any,
      id: memberId,
      organizationId: orgId,
      userId: memberUserId,
      role: "owner",
      createdAt: now,
    });

    // Auto-provision or inherit subscription for new organization:
    // If the caller is already an active Pro owner (Yearly or Monthly), the new organization
    // inherits the exact master plan tier, billing cycle, and co-terminating endDate!
    if (masterSub) {
      await createOrUpdateSubscription({
        organizationId: orgId,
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
      await createOrUpdateSubscription({
        organizationId: orgId,
        userId: session.user.id,
        plan: "free",
        billingCycle: "none",
        allowedAccess: true,
      });
    }

    // Set active organization in Better Auth session and elevate account to founder
    await Promise.all([
      db.collection("session").updateMany(
        { userId: session.user.id },
        { $set: { activeOrganizationId: orgId, updatedAt: now } }
      ),
      db.collection("user").updateOne(
        { $or: userConditions },
        { $set: { accountType: "founder", updatedAt: now } }
      ),
    ]);

    return NextResponse.json({
      success: true,
      message: `Organization "${cleanName}" created successfully!`,
      organization: {
        id: newOrg.id,
        name: newOrg.name,
        slug: newOrg.slug,
        logo: newOrg.logo,
        metadata: newOrg.metadata,
      },
    });
  } catch (err: any) {
    console.error("Error creating organization:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create organization" },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Permanently delete an organization (Strict Tier A Owner-only privilege)
 */
async function _DELETE(req: NextRequest) {
  try {
    const authResult = await requireAuthUser(req);
    if (!authResult.success) {
      return authResult.response;
    }
    const { session } = authResult.data;

    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId");

    if (!organizationId) {
      return NextResponse.json({ error: "organizationId is required" }, { status: 400 });
    }

    const db = await getDb();

    // 1. Verify caller is the Owner
    const userConditions: any[] = [{ userId: session.user.id }];
    if (ObjectId.isValid(session.user.id)) {
      userConditions.push({ userId: new ObjectId(session.user.id) });
    }
    const orgConditions: any[] = [{ organizationId }];
    if (ObjectId.isValid(organizationId)) {
      orgConditions.push({ organizationId: new ObjectId(organizationId) });
    }

    const member = await db.collection("member").findOne({
      $and: [{ $or: userConditions }, { $or: orgConditions }],
    });

    if (!member || member.role !== "owner") {
      return NextResponse.json(
        { error: "Forbidden: Only the organization owner can permanently delete the workspace." },
        { status: 403 }
      );
    }

    // 2. Resolve organization details and verify confirmation if active members exist
    const orgQuery = {
      $or: [
        { id: organizationId },
        ...(ObjectId.isValid(organizationId) ? [{ _id: new ObjectId(organizationId) }] : []),
      ],
    };

    const targetOrg = await db.collection("organization").findOne(orgQuery);
    if (!targetOrg) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const otherMembersCount = await db.collection("member").countDocuments({
      $and: [
        { $or: orgConditions },
        { id: { $ne: member.id } },
        ...(ObjectId.isValid(member.id) ? [{ _id: { $ne: new ObjectId(member.id) } }] : []),
      ],
    });

    const confirmation = searchParams.get("confirmation")?.trim();
    if (otherMembersCount > 0 && confirmation !== targetOrg.name) {
      return NextResponse.json(
        {
          error: `To permanently delete "${targetOrg.name}" with ${otherMembersCount} active member(s), please provide exact confirmation matching the workspace name.`,
          code: "CONFIRMATION_REQUIRED",
          requiredConfirmation: targetOrg.name,
          otherMembersCount,
        },
        { status: 400 }
      );
    }

    // 3. Cascade delete all tenant resources

    await Promise.all([
      db.collection("organization").deleteOne(orgQuery),
      db.collection("member").deleteMany({ $or: orgConditions }),
      db.collection("invitation").deleteMany({ $or: orgConditions }),
      db.collection("subscriptions").deleteMany({ $or: orgConditions }),
      db.collection("invoices").deleteMany({ $or: orgConditions }),
      db.collection("organization_customization").deleteMany({ $or: orgConditions }),
      db.collection("session").updateMany(
        { activeOrganizationId: organizationId },
        { $set: { activeOrganizationId: null } }
      ),
    ]);

    const res = NextResponse.json({
      success: true,
      message: "Organization and all related resources have been permanently deleted.",
    });

    // Clear active cookie if it matches deleted org
    res.cookies.delete("active_org_id");

    return res;
  } catch (err: any) {
    console.error("Error deleting organization:", err);
    return NextResponse.json({ error: err.message || "Failed to delete organization" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
export const DELETE = withApiLogging(_DELETE);
