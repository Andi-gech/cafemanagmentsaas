import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getPromoCodesByOrg, createPromoCode } from "@/lib/features/promos";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const promos = await getPromoCodesByOrg(org.id);
    return NextResponse.json({ promos });
  } catch (err: any) {
    console.error("Error fetching promos:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch promos" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const body = await req.json();

    if (!body?.code || !body?.discount) {
      return NextResponse.json({ error: "Code and discount are required" }, { status: 400 });
    }

    const promo = await createPromoCode({
      organizationId: org.id,
      code: body.code,
      discount: body.discount,
    });

    return NextResponse.json({ success: true, promo });
  } catch (err: any) {
    console.error("Error creating promo code:", err);
    return NextResponse.json({ error: err.message || "Failed to create promo code" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
