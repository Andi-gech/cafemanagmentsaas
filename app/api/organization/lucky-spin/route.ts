import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { checkUserOrgMembership } from "@/lib/tenant";
import { withApiLogging } from "@/lib/api-logger";
import {
  getLuckySpinConfig,
  updateLuckySpinConfig,
  getLuckySpinAudit,
} from "@/lib/features/lucky-spin";

async function _GET(req: NextRequest) {
  try {
    const headerList = await headers();
    const session = await auth.api.getSession({ headers: headerList });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId") || headerList.get("x-organization-id");
    if (!orgId) {
      return NextResponse.json({ error: "Organization ID is required" }, { status: 400 });
    }

    const isMember = await checkUserOrgMembership(session.user.id, orgId);
    if (!isMember) {
      return NextResponse.json({ error: "Forbidden: Not a member of this organization" }, { status: 403 });
    }

    const [config, audit] = await Promise.all([
      getLuckySpinConfig(orgId),
      getLuckySpinAudit(orgId),
    ]);

    return NextResponse.json({ config, audit });
  } catch (err: any) {
    console.error("GET /api/organization/lucky-spin error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

async function _PATCH(req: NextRequest) {
  try {
    const headerList = await headers();
    const session = await auth.api.getSession({ headers: headerList });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const orgId = body.organizationId || headerList.get("x-organization-id");
    if (!orgId) {
      return NextResponse.json({ error: "Organization ID is required" }, { status: 400 });
    }

    const isMember = await checkUserOrgMembership(session.user.id, orgId);
    if (!isMember) {
      return NextResponse.json({ error: "Forbidden: Not a member of this organization" }, { status: 403 });
    }

    const allowedUpdates: any = {};
    if (typeof body.enabled === "boolean") allowedUpdates.enabled = body.enabled;
    if (typeof body.minSpendETB === "number") allowedUpdates.minSpendETB = Math.max(100, body.minSpendETB);
    if (typeof body.voucherExpiryDays === "number") allowedUpdates.voucherExpiryDays = Math.max(1, body.voucherExpiryDays);
    if (Array.isArray(body.prizes)) allowedUpdates.prizes = body.prizes;

    const updated = await updateLuckySpinConfig(orgId, allowedUpdates);
    return NextResponse.json({ success: true, config: updated });
  } catch (err: any) {
    console.error("PATCH /api/organization/lucky-spin error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET, { action: "GET_ORGANIZATION_LUCKY_SPIN" });
export const PATCH = withApiLogging(_PATCH, { action: "PATCH_ORGANIZATION_LUCKY_SPIN" });
