import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { updateMenuItem, toggleMenuItemStock, deleteMenuItemById } from "@/lib/features/menu";

export const dynamic = "force-dynamic";

async function _PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const body = await req.json();

    // If request is purely toggling stock
    if (body.action === "toggleStock") {
      const updatedStock = await toggleMenuItemStock(org.id, id);
      if (updatedStock === null) {
        return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, inStock: updatedStock });
    }

    const updated = await updateMenuItem(org.id, id, {
      ...(body.nameEn ? { nameEn: body.nameEn.trim() } : {}),
      ...(body.nameAm !== undefined ? { nameAm: body.nameAm.trim() } : {}),
      ...(body.category ? { category: body.category } : {}),
      ...(body.pricingModel ? { pricingModel: body.pricingModel } : {}),
      ...(body.priceETB !== undefined ? { priceETB: Number(body.priceETB) } : {}),
      ...(body.unitOfMeasure ? { unitOfMeasure: body.unitOfMeasure } : {}),
      ...(body.isFasting !== undefined ? { isFasting: Boolean(body.isFasting) } : {}),
      ...(body.station ? { station: body.station } : {}),
      ...(body.descriptionEn !== undefined ? { descriptionEn: body.descriptionEn.trim() } : {}),
      ...(body.descriptionAm !== undefined ? { descriptionAm: body.descriptionAm.trim() } : {}),
      ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl.trim() } : {}),
      ...(body.inStock !== undefined ? { inStock: Boolean(body.inStock) } : {}),
      ...(Array.isArray(body.recipe) ? { recipe: body.recipe } : {}),
      ...(body.targetCostETB !== undefined ? { targetCostETB: body.targetCostETB === null ? undefined : Number(body.targetCostETB) } : {}),
    });

    if (!updated) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, item: updated });
  } catch (err: any) {
    console.error("Error updating menu item:", err);
    return NextResponse.json({ error: err.message || "Failed to update menu item" }, { status: 500 });
  }
}

async function _DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const deleted = await deleteMenuItemById(org.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Item deleted successfully" });
  } catch (err: any) {
    console.error("Error deleting menu item:", err);
    return NextResponse.json({ error: err.message || "Failed to delete menu item" }, { status: 500 });
  }
}

export const PATCH = withApiLogging(_PATCH);
export const DELETE = withApiLogging(_DELETE);
