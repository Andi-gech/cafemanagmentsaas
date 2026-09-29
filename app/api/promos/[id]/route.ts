import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { updatePromoCode, deletePromoCode } from "@/lib/features/promos";

export const dynamic = "force-dynamic";

async function _PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    
    const body = await req.json();
    await updatePromoCode(params.id, {
      ...(body.code !== undefined && { code: body.code }),
      ...(body.discount !== undefined && { discount: body.discount }),
      ...(body.isActive !== undefined && { isActive: body.isActive }),
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error updating promo code:", err);
    return NextResponse.json({ error: err.message || "Failed to update promo code" }, { status: 500 });
  }
}

async function _DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;

    await deletePromoCode(params.id);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error deleting promo code:", err);
    return NextResponse.json({ error: err.message || "Failed to delete promo code" }, { status: 500 });
  }
}

export const PATCH = withApiLogging(_PATCH);
export const DELETE = withApiLogging(_DELETE);
