import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { checkUserOrgMembership } from "@/lib/tenant";
import { withApiLogging } from "@/lib/api-logger";
import {
  issueSpinCode,
  redeemPrizeClaim,
  getLuckySpinConfig,
} from "@/lib/features/lucky-spin";

/**
 * POST /api/organization/lucky-spin/codes
 * Waiter / POS triggers issuance of a single-use spin code for a qualifying bill
 */
async function _POST(req: NextRequest) {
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
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const billAmountETB = Number(body.billAmountETB || 0);
    const config = await getLuckySpinConfig(orgId);

    if (!config.enabled) {
      return NextResponse.json({ error: "Lucky Spin is disabled for this location" }, { status: 400 });
    }

    // Check if bill qualifies (must meet minSpendETB, default 1500 ETB)
    if (billAmountETB < (config.minSpendETB || 1500)) {
      return NextResponse.json(
        {
          error: `Bill amount (${billAmountETB} ETB) does not meet minimum threshold of ${config.minSpendETB} ETB`,
        },
        { status: 400 }
      );
    }

    const spinCode = await issueSpinCode({
      organizationId: orgId,
      billAmountETB,
      orderId: body.orderId,
      tableNumber: body.tableNumber,
      issuedByStaff: session.user.name || session.user.email || "Waiter",
    });

    return NextResponse.json({
      success: true,
      spinCode,
      message: `Lucky Spin Code generated for bill of ${billAmountETB} ETB`,
    });
  } catch (err: any) {
    console.error("POST /api/organization/lucky-spin/codes error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

/**
 * PATCH /api/organization/lucky-spin/codes
 * Cashier / Waiter verifies and marks a prize voucher as redeemed
 */
async function _PATCH(req: NextRequest) {
  try {
    const headerList = await headers();
    const session = await auth.api.getSession({ headers: headerList });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const orgId = body.organizationId || headerList.get("x-organization-id");
    const claimCode = body.claimCode;

    if (!orgId || !claimCode) {
      return NextResponse.json({ error: "Organization ID and Claim Code are required" }, { status: 400 });
    }

    const isMember = await checkUserOrgMembership(session.user.id, orgId);
    if (!isMember) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const result = await redeemPrizeClaim({
      organizationId: orgId,
      claimCode,
      staffId: session.user.id,
      staffName: session.user.name || session.user.email || "Staff Member",
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, claim: result.claim });
  } catch (err: any) {
    console.error("PATCH /api/organization/lucky-spin/codes error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST, { action: "POST_ORGANIZATION_LUCKY_SPIN_CODE" });
export const PATCH = withApiLogging(_PATCH, { action: "PATCH_ORGANIZATION_LUCKY_SPIN_REDEEM" });
