import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getMenuItemsByOrg, createMenuItem, MenuCategory } from "@/lib/features/menu";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category") as MenuCategory | null;
    const fastingOnly = searchParams.get("fastingOnly") === "true";

    const items = await getMenuItemsByOrg(org.id, {
      ...(category ? { category } : {}),
      ...(fastingOnly ? { fastingOnly: true } : {}),
    });

    return NextResponse.json({ items });
  } catch (err: any) {
    console.error("Error fetching menu items:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch menu items" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const body = await req.json();

    if (!body?.nameEn || typeof body.nameEn !== "string" || body.nameEn.trim().length === 0) {
      return NextResponse.json({ error: "Item name (English) is required" }, { status: 400 });
    }

    if (body.priceETB === undefined || isNaN(Number(body.priceETB)) || Number(body.priceETB) < 0) {
      return NextResponse.json({ error: "A valid positive price in ETB is required" }, { status: 400 });
    }

    const item = await createMenuItem({
      organizationId: org.id,
      nameEn: body.nameEn,
      nameAm: body.nameAm,
      category: body.category || "WOT",
      pricingModel: body.pricingModel || "FIXED",
      priceETB: Number(body.priceETB),
      unitOfMeasure: body.unitOfMeasure || (body.pricingModel === "BY_WEIGHT" ? "KG" : "PORTION"),
      isFasting: Boolean(body.isFasting),
      station: body.station || "KITCHEN",
      descriptionEn: body.descriptionEn,
      descriptionAm: body.descriptionAm,
      imageUrl: body.imageUrl,
      recipe: Array.isArray(body.recipe) ? body.recipe : undefined,
      targetCostETB: body.targetCostETB !== undefined && body.targetCostETB !== null ? Number(body.targetCostETB) : undefined,
    });

    return NextResponse.json({ success: true, item });
  } catch (err: any) {
    console.error("Error creating menu item:", err);
    return NextResponse.json({ error: err.message || "Failed to create menu item" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
