import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { saveMenuItemRecipe, computeItemCost, RecipeIngredient } from "@/lib/features/menu";
import { getInventoryItems } from "@/lib/features/inventory";

export const dynamic = "force-dynamic";

async function _GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const db = await getDb();
    const query = {
      $and: [
        { $or: [{ organizationId: org.id }, ...(ObjectId.isValid(org.id) ? [{ organizationId: new ObjectId(org.id) }] : [])] },
        { $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])] },
      ],
    };

    const item = await db.collection("menu_items").findOne(query);
    if (!item) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }

    const inventory = await getInventoryItems(org.id);
    const inventoryMap = new Map(inventory.map((inv) => [inv.id, { unitCostETB: inv.unitCostETB }]));

    const recipe: RecipeIngredient[] = Array.isArray(item.recipe)
      ? item.recipe.map((r: any) => ({
          inventoryItemId: String(r.inventoryItemId || ""),
          ingredientName: String(r.ingredientName || ""),
          quantity: Number(r.quantity) || 0,
          unit: String(r.unit || "kg"),
          unitCostETB: inventoryMap.get(String(r.inventoryItemId))?.unitCostETB ?? (Number(r.unitCostETB) || 0),
        }))
      : [];

    const computed = computeItemCost(
      {
        priceETB: Number(item.priceETB) || 0,
        station: item.station || "KITCHEN",
        recipe,
        targetCostETB: item.targetCostETB,
      },
      inventoryMap
    );

    return NextResponse.json({
      itemId: id,
      recipe,
      targetCostETB: item.targetCostETB,
      calculatedCostETB: computed.costETB,
      marginPercent: computed.marginPercent,
      costMethod: computed.costMethod,
      inventoryItems: inventory.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        unit: i.unit,
        unitCostETB: i.unitCostETB,
        currentStock: i.currentStock,
      })),
    });
  } catch (err: any) {
    console.error("Error fetching menu item recipe:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch recipe" }, { status: 500 });
  }
}

async function _PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const body = await req.json();
    const recipeRaw = Array.isArray(body.recipe) ? body.recipe : [];
    const targetCostETB = body.targetCostETB !== undefined && body.targetCostETB !== null ? Number(body.targetCostETB) : undefined;

    const recipe: RecipeIngredient[] = recipeRaw.map((r: any) => ({
      inventoryItemId: String(r.inventoryItemId || "").trim(),
      ingredientName: String(r.ingredientName || "").trim(),
      quantity: Math.max(0, Number(r.quantity) || 0),
      unit: String(r.unit || "kg").trim(),
      unitCostETB: Math.max(0, Number(r.unitCostETB) || 0),
    }));

    const updated = await saveMenuItemRecipe(org.id, id, recipe, targetCostETB);
    if (!updated) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      item: updated,
    });
  } catch (err: any) {
    console.error("Error updating menu item recipe:", err);
    return NextResponse.json({ error: err.message || "Failed to update recipe" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const PUT = withApiLogging(_PUT);
