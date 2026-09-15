import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import {
  getSubscriptionByOrg,
  isSubscriptionActive,
  getSubscriptionBillingState,
  Subscription,
  SubscriptionBillingDetails,
} from "@/lib/subscriptions";
import { isSuperAdminEmail } from "@/lib/admin";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";
import { getTenantPlanCapabilities, PlanCapabilities } from "@/lib/features/plan-gate";
import { normalizeRole, normalizeRoles, HospitalityRole } from "@/lib/features/rbac";
import {
  recordSystemActivity,
  inferModuleFromPath,
  deriveActionName,
  extractClientIp,
  sanitizePayload,
} from "@/lib/system-logger";

export interface TenantContext {
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
    role?: string;
    isSuperAdmin?: boolean;
    emailVerified?: boolean;
  };
  org: {
    id: string;
    name: string;
    slug: string;
    logo?: string | null;
    metadata?: any;
    branding?: {
      id?: string;
      name?: string;
      logo?: string;
      themeColor?: string;
      secondaryColor?: string;
      themeMode?: string;
      primaryColor?: string;
      accentColor?: string;
      tagline?: string;
      openingTime?: string;
      closingTime?: string;
      managerPin?: string;
      menuBgColor?: string;
      menuBgColorLight?: string;
      menuBgOpacity?: number;
      menuBgPattern?: string;
      menuPatternCount?: number;
    };
  };
  membership: {
    id: string;
    role: HospitalityRole | "admin" | "member";
    roles?: HospitalityRole[];
    userId: string;
    organizationId: string;
  };
  subscription: Subscription | null;
  billingDetails?: SubscriptionBillingDetails;
  planCapabilities?: PlanCapabilities;
  seatInfo?: {
    activeMembers: number;
    maxSeats: number;
    isOverQuota: boolean;
  };
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildOrgLookupConditions(identifier: string): any[] {
  if (!identifier) return [];
  const cleanSlug = decodeURIComponent(identifier).trim();
  const slugified = cleanSlug.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-");
  const normalizedSpaces = cleanSlug.replace(/-/g, " ");

  const conditions: any[] = [
    { slug: cleanSlug },
    { slug: slugified },
    { aliases: cleanSlug },
    { aliases: slugified },
    { id: cleanSlug },
  ];

  if (ObjectId.isValid(cleanSlug)) {
    conditions.push({ _id: new ObjectId(cleanSlug) });
  }

  // Case-insensitive match on slug
  conditions.push({
    slug: { $regex: new RegExp(`^${escapeRegex(slugified)}$`, "i") },
  });

  // Case-insensitive match on org name (e.g. "Nay cafe")
  conditions.push({
    name: { $regex: new RegExp(`^${escapeRegex(cleanSlug)}$`, "i") },
  });
  conditions.push({
    name: { $regex: new RegExp(`^${escapeRegex(normalizedSpaces)}$`, "i") },
  });

  return conditions;
}

/**
 * Data Access Layer (DAL) for scoped multi-tenant resolution.
 * Memoized per-request using React cache() to prevent redundant DB roundtrips.
 */
export const getTenantContext = cache(
  async (orgSlug: string): Promise<TenantContext | null> => {
    if (!orgSlug) return null;

    // 1. Resolve active user session
    const headerList = await headers();
    const session = await auth.api.getSession({ headers: headerList });
    if (!session?.user) {
      return null;
    }

    const db = await getDb();

    // 2. Find Organization by slug, alias, name, or ID
    const orgConditions = buildOrgLookupConditions(orgSlug);
    const orgDoc = await db.collection("organization").findOne({ $or: orgConditions });
    if (!orgDoc) {
      return null;
    }

    const orgId = orgDoc.id || orgDoc._id.toString();

    // 3. Verify user membership in this organization
    const userQuery: any[] = [{ userId: session.user.id }];
    if (ObjectId.isValid(session.user.id)) {
      userQuery.push({ userId: new ObjectId(session.user.id) });
    }

    const orgQuery: any[] = [{ organizationId: orgId }];
    if (ObjectId.isValid(orgId)) {
      orgQuery.push({ organizationId: new ObjectId(orgId) });
    }
    if (orgDoc._id) {
      orgQuery.push({ organizationId: orgDoc._id.toString() });
    }

    const memberDoc = await db.collection("member").findOne({
      $and: [
        { $or: userQuery },
        { $or: orgQuery }
      ]
    });

    if (!memberDoc) {
      // User is authenticated but NOT a member of this tenant
      return null;
    }

    // 4. Resolve Subscription
    const subscription = await getSubscriptionByOrg(orgId);
    const isSuperAdmin = isSuperAdminEmail(session.user.email);

    // If tenant is administratively suspended, deny non-super-admin ingress
    if (subscription && subscription.allowedAccess === false && !isSuperAdmin) {
      return null;
    }

    // 5. Resolve Customization / Branding directly from organization.metadata (Single Source of Truth)
    const meta = orgDoc.metadata || {};
    const themeColor = meta.themeColor || meta.primaryColor || "#36c819";
    const secondaryColor = meta.secondaryColor || meta.accentColor || "#8b5cf6";
    const themeMode = meta.themeMode || "light";
    const tagline = meta.tagline || "";

    const branding = {
      id: orgId,
      name: orgDoc.name,
      logo: orgDoc.logo,
      themeColor,
      secondaryColor,
      themeMode,
      primaryColor: themeColor,
      accentColor: secondaryColor,
      tagline,
      managerPin: meta.managerPin || "",
      openingTime: meta.openingTime || "07:00",
      closingTime: meta.closingTime || "23:00",
      menuBgColor: meta.menuBgColor || "#080b14",
      menuBgColorLight: meta.menuBgColorLight || "#f8fafc",
      menuBgOpacity: typeof meta.menuBgOpacity === "number" ? meta.menuBgOpacity : 0,
      menuBgPattern: meta.menuBgPattern || "NONE",
      menuPatternCount: typeof meta.menuPatternCount === "number" ? meta.menuPatternCount : 0,
    };

    // 6. Resolve Seat Compliance & Over-Quota Status
    let seatInfo: { activeMembers: number; maxSeats: number; isOverQuota: boolean } | undefined;
    if (subscription?.plan === "free") {
      const freeMaxSeats = SUBSCRIPTION_CONFIG.plans.free.maxSeats;
      const activeMembers = await db.collection("member").countDocuments({ $or: orgQuery });
      seatInfo = {
        activeMembers,
        maxSeats: freeMaxSeats,
        isOverQuota: activeMembers > freeMaxSeats,
      };
    }

    let isEmailVerified = Boolean(session.user.emailVerified);
    if (!isEmailVerified) {
      const userCondition: any[] = [{ userId: session.user.id }];
      if (ObjectId.isValid(session.user.id)) {
        userCondition.push({ userId: new ObjectId(session.user.id) });
      }
      const googleAccount = await db.collection("account").findOne({
        providerId: "google",
        $or: userCondition,
      });
      if (googleAccount) {
        isEmailVerified = true;
        const uFilter = ObjectId.isValid(session.user.id)
          ? { $or: [{ _id: new ObjectId(session.user.id) }, { id: session.user.id }] }
          : { id: session.user.id };
        db.collection("user").updateOne(uFilter, { $set: { emailVerified: true } }).catch(() => {});
      }
    }

      const memberRoles = normalizeRoles(memberDoc.roles || memberDoc.role);
      return {
        user: {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          image: session.user.image,
          role: (session.user as any).role,
          isSuperAdmin,
          emailVerified: (session.user as any).emailVerified,
        },
        org: {
          id: orgId,
          name: orgDoc.name,
          slug: orgDoc.slug,
          logo: orgDoc.logo,
          metadata: orgDoc.metadata,
          branding,
        },
        membership: {
          id: memberDoc.id || memberDoc._id.toString(),
          role: memberRoles[0] || "cashier",
          roles: memberRoles,
          userId: session.user.id,
          organizationId: orgId,
        },
        subscription,
        billingDetails: getSubscriptionBillingState(subscription),
        planCapabilities: getTenantPlanCapabilities(subscription, orgDoc),
        seatInfo,
      };
  }
);

export interface PublicOrgContext {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
  branding: {
    name: string;
    logo?: string;
    primaryColor: string;
    accentColor: string;
    tagline: string;
    menuBgColor?: string;
    menuBgColorLight?: string;
    menuBgOpacity?: number;
    menuBgPattern?: string;
    menuPatternCount?: number;
  };
}

export const getPublicOrgBySlug = cache(
  async (orgSlug: string): Promise<PublicOrgContext | null> => {
    if (!orgSlug) return null;

    const db = await getDb();
    const orgConditions = buildOrgLookupConditions(orgSlug);
    const orgDoc = await db.collection("organization").findOne({ $or: orgConditions });
    if (!orgDoc) {
      return null;
    }

    const orgId = orgDoc.id || orgDoc._id.toString();
    const orgQuery: any[] = [{ organizationId: orgId }];
    if (ObjectId.isValid(orgId)) {
      orgQuery.push({ organizationId: new ObjectId(orgId) });
    }
    if (orgDoc._id) {
      orgQuery.push({ organizationId: orgDoc._id.toString() });
    }

    const meta = orgDoc.metadata || {};
    const primaryColor = meta.themeColor || meta.primaryColor || "#36c819";
    const accentColor = meta.accentColor || meta.themeColor || "#10b981";
    const tagline = meta.tagline || "";
    const menuBgColor = meta.menuBgColor || "#080b14";
    const menuBgColorLight = meta.menuBgColorLight || "#f8fafc";
    const menuBgOpacity = typeof meta.menuBgOpacity === "number" ? meta.menuBgOpacity : 0;
    const menuBgPattern = meta.menuBgPattern || "NONE";
    const menuPatternCount = typeof meta.menuPatternCount === "number" ? meta.menuPatternCount : 0;

    return {
      id: orgId,
      name: orgDoc.name,
      slug: orgDoc.slug,
      logo: orgDoc.logo,
      branding: {
        name: orgDoc.name,
        logo: orgDoc.logo,
        primaryColor,
        accentColor,
        tagline,
        menuBgColor,
        menuBgColorLight,
        menuBgOpacity,
        menuBgPattern,
        menuPatternCount,
      },
    };
  }
);

export const checkUserOrgMembership = cache(
  async (userId: string, orgId: string): Promise<boolean> => {
    if (!userId || !orgId) return false;
    const db = await getDb();

    const userQuery: any[] = [{ userId }];
    if (ObjectId.isValid(userId)) {
      userQuery.push({ userId: new ObjectId(userId) });
    }

    const orgQuery: any[] = [{ organizationId: orgId }];
    if (ObjectId.isValid(orgId)) {
      orgQuery.push({ organizationId: new ObjectId(orgId) });
    }

    const memberDoc = await db.collection("member").findOne({
      $and: [{ $or: userQuery }, { $or: orgQuery }],
    });

    return !!memberDoc;
  }
);

export interface OrgAccessResult {
  session: {
    user: {
      id: string;
      name: string;
      email: string;
      role?: string;
      image?: string | null;
      isSuperAdmin?: boolean;
    };
  };
  org: any;
  membership: {
    id: string;
    role: HospitalityRole | "admin" | "member";
    roles?: HospitalityRole[];
    userId: string;
    organizationId: string;
  };
  subscription?: Subscription | null;
  billingDetails?: SubscriptionBillingDetails;
  planCapabilities?: PlanCapabilities;
  isOverQuota?: boolean;
  seatInfo?: {
    activeMembers: number;
    maxSeats: number;
  };
}

export type OrgAccessResponse =
  | { success: true; data: OrgAccessResult }
  | { success: false; response: import("next/server").NextResponse };

export interface AuthUserResult {
  session: {
    user: {
      id: string;
      name: string;
      email: string;
      role?: string;
      image?: string | null;
      isSuperAdmin?: boolean;
    };
    session?: any;
  };
  dbUser: any;
}

export type AuthUserResponse =
  | { success: true; data: AuthUserResult }
  | { success: false; response: import("next/server").NextResponse };

/**
 * Standardized user authentication and runtime security guard.
 * Validates active session and enforces database ban check across all devices.
 * If user is banned, purges active sessions and blocks with 403 Forbidden.
 */
export async function requireAuthUser(
  req?: import("next/server").NextRequest
): Promise<AuthUserResponse> {
  const { NextResponse } = await import("next/server");
  const headerList = await headers();
  const session = await auth.api.getSession({ headers: headerList });

  if (!session?.user) {
    return {
      success: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const db = await getDb();

  // Enforce Ban Check on Database User
  const userLookupConditions: any[] = [{ id: session.user.id }];
  if (ObjectId.isValid(session.user.id)) {
    userLookupConditions.push({ _id: new ObjectId(session.user.id) });
  }
  const dbUser = await db.collection("user").findOne({ $or: userLookupConditions });

  if (dbUser?.banned) {
    // Purge active sessions for banned user immediately across all devices
    const userSessionConditions: any[] = [{ userId: session.user.id }];
    if (ObjectId.isValid(session.user.id)) {
      userSessionConditions.push({ userId: new ObjectId(session.user.id) });
    }
    await db.collection("session").deleteMany({ $or: userSessionConditions });

    return {
      success: false,
      response: NextResponse.json(
        { error: `Forbidden: User account is suspended. ${dbUser.banReason || ""}`.trim() },
        { status: 403 }
      ),
    };
  }

  const isSuperAdmin = isSuperAdminEmail(session.user.email);

  return {
    success: true,
    data: {
      session: {
        user: {
          id: session.user.id,
          name: session.user.name || "User",
          email: session.user.email,
          role: (session.user as any).role,
          image: session.user.image,
          isSuperAdmin,
        },
        session: (session as any).session,
      },
      dbUser,
    },
  };
}

/**
 * Standardized tenant access guard for API routes.
 * Enforces explicit Header-First or Parameter tenant scoping, validates session,
 * checks membership roles, and blocks banned or administratively frozen workspaces.
 */
export async function requireOrgAccess(
  req: import("next/server").NextRequest,
  options?: {
    organizationId?: string | null;
    requiredRole?: (HospitalityRole | "admin" | "member")[];
  }
): Promise<OrgAccessResponse> {
  const { NextResponse } = await import("next/server");

  // 1. Authenticate caller and enforce user-level ban checks
  const userAuth = await requireAuthUser(req);
  if (!userAuth.success) {
    return userAuth;
  }

  const { session } = userAuth.data;
  const isSuperAdmin = Boolean(session.user.isSuperAdmin);

  const db = await getDb();

  // 2. Explicit Tenant Scope (Header-First with Parameter Fallback - NO ambient cookies or DB guessing)
  const headerOrgId = req.headers.get("x-organization-id")?.trim();
  const { searchParams } = new URL(req.url);
  const orgId = options?.organizationId || headerOrgId || searchParams.get("organizationId");

  if (!orgId) {
    return {
      success: false,
      response: NextResponse.json(
        { error: "Bad Request: An explicit organizationId parameter or x-organization-id header is required." },
        { status: 400 }
      ),
    };
  }

  const orgConditions = buildOrgLookupConditions(orgId);
  const orgDoc = await db.collection("organization").findOne({ $or: orgConditions });

  if (!orgDoc) {
    return {
      success: false,
      response: NextResponse.json({ error: "Organization not found" }, { status: 404 }),
    };
  }

  const resolvedOrgId = orgDoc.id || orgDoc._id.toString();

  // 3. Verify caller membership in this organization
  const userQuery: any[] = [{ userId: session.user.id }];
  if (ObjectId.isValid(session.user.id)) {
    userQuery.push({ userId: new ObjectId(session.user.id) });
  }

  const orgQuery: any[] = [{ organizationId: resolvedOrgId }];
  if (ObjectId.isValid(resolvedOrgId)) {
    orgQuery.push({ organizationId: new ObjectId(resolvedOrgId) });
  }
  if (orgDoc._id) {
    orgQuery.push({ organizationId: orgDoc._id.toString() });
  }

  let memberDoc: any = await db.collection("member").findOne({
    $and: [{ $or: userQuery }, { $or: orgQuery }],
  });

  // Break-glass support: Super admins can inspect workspaces without prior membership
  if (!memberDoc && isSuperAdmin) {
    memberDoc = {
      id: "super-admin-break-glass",
      role: "admin",
      userId: session.user.id,
      organizationId: resolvedOrgId,
    };
  }

  if (!memberDoc) {
    return {
      success: false,
      response: NextResponse.json(
        { error: "Forbidden: You are not a member of this workspace" },
        { status: 403 }
      ),
    };
  }

  const memberRoles = normalizeRoles(memberDoc.roles || memberDoc.role);
  const primaryRole = memberRoles[0] || "cashier";

  if (options?.requiredRole && options.requiredRole.length > 0) {
    const isAllowed =
      isSuperAdmin ||
      options.requiredRole.some((reqRole) => {
        if (reqRole === "admin") return memberRoles.includes("manager") || memberRoles.includes("owner");
        if (reqRole === "member") return true;
        return memberRoles.includes(normalizeRole(reqRole));
      });

    if (!isAllowed) {
      return {
        success: false,
        response: NextResponse.json(
          { error: `Forbidden: Action requires one of [${options.requiredRole.join(", ")}] roles` },
          { status: 403 }
        ),
      };
    }
  }

  // 4. Runtime Subscription & Suspension Enforcement
  const subscription = await getSubscriptionByOrg(resolvedOrgId);

  // Administrative Suspension Freeze Gate (423 Locked)
  if (subscription && subscription.allowedAccess === false && !isSuperAdmin) {
    return {
      success: false,
      response: NextResponse.json(
        { error: "Locked: Workspace access has been administratively suspended." },
        { status: 423 }
      ),
    };
  }

  // Delinquent Subscription Gate (402 Payment Required for mutations on non-billing endpoints)
  const isBillingRoute =
    req.nextUrl.pathname.startsWith("/api/subscriptions") ||
    req.nextUrl.pathname.startsWith("/api/organization/set-active");
  const isStateMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);

  if (
    subscription &&
    !isSubscriptionActive(subscription) &&
    isStateMutation &&
    !isBillingRoute &&
    !isSuperAdmin
  ) {
    return {
      success: false,
      response: NextResponse.json(
        {
          error: "Payment Required: Workspace subscription has expired. Modifications are disabled until the plan is renewed.",
          code: "SUBSCRIPTION_EXPIRED",
        },
        { status: 402 }
      ),
    };
  }

  // 5. Over-Quota Seat Limit Gate for Free Tier Workspaces (402 Payment Required for non-exempt mutations)
  // Workspaces exceeding the seat quota are put into a read-only soft lock, but CAN remove members, delete the org, or upgrade.
  const isExemptMutation =
    isBillingRoute ||
    (req.nextUrl.pathname === "/api/organization/members" && req.method === "DELETE") ||
    (req.nextUrl.pathname === "/api/organization/create" && req.method === "DELETE") ||
    (req.nextUrl.pathname === "/api/organization/invite" && req.method === "DELETE");

  let isOverQuota = false;
  let seatInfo: { activeMembers: number; maxSeats: number } | undefined;

  if (subscription && subscription.plan === "free") {
    const freeMaxSeats = SUBSCRIPTION_CONFIG.plans.free.maxSeats;
    if (isStateMutation || isBillingRoute) {
      const activeMembersCount = await db.collection("member").countDocuments({
        $or: orgQuery,
      });
      seatInfo = { activeMembers: activeMembersCount, maxSeats: freeMaxSeats };
      if (activeMembersCount > freeMaxSeats) {
        isOverQuota = true;
        if (isStateMutation && !isExemptMutation && !isSuperAdmin) {
          const excess = activeMembersCount - freeMaxSeats;
          return {
            success: false,
            response: NextResponse.json(
              {
                error: `Payment Required: Workspace has ${activeMembersCount} active members, exceeding the Free plan limit of ${freeMaxSeats}. Modifications are restricted until ${excess} member(s) are removed or the workspace is upgraded to a paid plan.`,
                code: "OVER_QUOTA_SEATS_EXCEEDED",
                activeMembers: activeMembersCount,
                maxSeats: freeMaxSeats,
                excessMembers: excess,
              },
              { status: 402 }
            ),
          };
        }
      }
    }
  }

  // 6. Comprehensive Audit Logging for 100% User State Mutations
  if (isStateMutation) {
    (async () => {
      try {
        let bodyData: any = undefined;
        try {
          bodyData = await req.clone().json();
        } catch {
          // Ignore non-json bodies
        }

        await recordSystemActivity({
          userId: session.user.id,
          userEmail: session.user.email,
          userName: session.user.name || "User",
          userRole: primaryRole,
          organizationId: resolvedOrgId,
          organizationName: orgDoc.name,
          organizationSlug: orgDoc.slug,
          module: inferModuleFromPath(req.nextUrl.pathname),
          action: deriveActionName(req.method, req.nextUrl.pathname),
          method: req.method,
          path: req.nextUrl.pathname,
          statusCode: 200,
          status: "SUCCESS",
          ip: extractClientIp(req.headers),
          userAgent: req.headers.get("user-agent") || undefined,
          details: bodyData ? sanitizePayload(bodyData) : undefined,
        });
      } catch (logErr) {
        console.error("[requireOrgAccess] Activity log recording error:", logErr);
      }
    })();
  }

  return {
    success: true,
    data: {
      session: {
        user: {
          id: session.user.id,
          name: session.user.name || "User",
          email: session.user.email,
          role: (session.user as any).role,
          image: session.user.image,
          isSuperAdmin,
        },
      },
      org: orgDoc,
      membership: {
        id: memberDoc.id || memberDoc._id?.toString() || "membership",
        role: primaryRole,
        roles: memberRoles,
        userId: session.user.id,
        organizationId: resolvedOrgId,
      },
      subscription,
      billingDetails: getSubscriptionBillingState(subscription),
      planCapabilities: getTenantPlanCapabilities(subscription, orgDoc),
      isOverQuota,
      seatInfo,
    },
  };
}



