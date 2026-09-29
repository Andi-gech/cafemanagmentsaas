import { getDb } from "@/lib/mongodb";
import { unstable_cache } from "next/cache";
import { revalidateTag } from "next/cache";

export async function getMenuItemsByOrg(
  organizationId: string,
  options?: {
    category?: MenuCategory;
    fastingOnly?: boolean;
    inStockOnly?: boolean;
  }
): Promise<MenuItem[]> {
  const fetcher = unstable_cache(
    async () => {
      const res = await _getMenuItemsByOrg(organizationId, options);
      return res.map(r => ({...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString()}));
    },
    [`menu-${organizationId}-${options?.category || 'ALL'}-${options?.fastingOnly || false}-${options?.inStockOnly || false}`],
    { tags: [`menu:${organizationId}`], revalidate: 3600 }
  );
  const data = await fetcher();
  return data.map((d: any) => ({
    ...d,
    createdAt: new Date(d.createdAt),
    updatedAt: new Date(d.updatedAt)
  }));
}
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";

export type MenuCategory = "TIBS" | "WOT" | "FASTING" | "BEVERAGE" | "COFFEE" | "EXTRAS";
export type PricingModel = "FIXED" | "BY_WEIGHT";
export type KitchenStation = "KITCHEN" | "BAR" | "BUTCHER";

export interface RecipeIngredient {
  inventoryItemId: string;
  ingredientName: string;
  quantity: number; // e.g. 0.018 for 18g coffee beans, 0.120 for 120ml milk, 1 for 1 injera
  unit: string; // "kg", "liter", "pcs", "g", "ml"
  unitCostETB?: number; // Snapshot of unit cost
}

export interface MenuItem {
  id: string;
  organizationId: string;
  nameEn: string;
  nameAm: string; // Ge'ez script
  category: MenuCategory;
  pricingModel: PricingModel;
  priceETB: number; // Price in Ethiopian Birr (per portion or per 1kg)
  unitOfMeasure: "PORTION" | "KG";
  isFasting: boolean; // True = Vegan / Ye-Tsom compliant
  station: KitchenStation;
  inStock: boolean; // Live "86" toggle
  descriptionEn?: string;
  descriptionAm?: string;
  imageUrl?: string;
  sortOrder?: number;
  // COGS & Recipe Bill of Materials (BOM)
  recipe?: RecipeIngredient[];
  targetCostETB?: number; // Direct fixed cost fallback
  calculatedCostETB?: number; // Sum of recipe ingredients
  grossMarginPercent?: number; // Profit margin percentage
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 3-Tier Enterprise Costing Engine:
 * Priority 1: Recipe Bill of Materials (BOM)
 * Priority 2: Direct Target Cost
 * Priority 3: Station Benchmark Heuristic Fallback
 */
export function computeItemCost(
  item: { priceETB: number; station: KitchenStation; recipe?: RecipeIngredient[]; targetCostETB?: number },
  inventoryMap?: Map<string, { unitCostETB: number }>
): { costETB: number; costMethod: "RECIPE_BOM" | "TARGET_COST" | "STATION_BENCHMARK"; marginPercent: number } {
  // 1. Priority 1: Recipe Bill of Materials (BOM)
  if (Array.isArray(item.recipe) && item.recipe.length > 0) {
    let bomCost = 0;
    for (const ing of item.recipe) {
      const invItem = inventoryMap?.get(ing.inventoryItemId);
      const unitCost = invItem ? invItem.unitCostETB : (ing.unitCostETB || 0);
      bomCost += (Number(ing.quantity) || 0) * unitCost;
    }
    bomCost = Math.round(bomCost * 100) / 100;
    const margin = item.priceETB > 0 ? Math.round(((item.priceETB - bomCost) / item.priceETB) * 1000) / 10 : 0;
    return { costETB: bomCost, costMethod: "RECIPE_BOM", marginPercent: margin };
  }

  // 2. Priority 2: Direct Target Cost
  if (item.targetCostETB !== undefined && item.targetCostETB > 0) {
    const cost = Math.round(item.targetCostETB * 100) / 100;
    const margin = item.priceETB > 0 ? Math.round(((item.priceETB - cost) / item.priceETB) * 1000) / 10 : 0;
    return { costETB: cost, costMethod: "TARGET_COST", marginPercent: margin };
  }

  // 3. Priority 3: Station Benchmark Ratio
  const ratio = item.station === "BUTCHER" ? 0.40 : item.station === "BAR" ? 0.28 : 0.35;
  const benchmarkCost = Math.round(item.priceETB * ratio * 100) / 100;
  const benchmarkMargin = Math.round((1 - ratio) * 1000) / 10;
  return { costETB: benchmarkCost, costMethod: "STATION_BENCHMARK", marginPercent: benchmarkMargin };
}

/**
 * Retrieve all menu items for an organization with optional category and fasting filters
 */
async function _getMenuItemsByOrg(
  organizationId: string,
  options?: {
    category?: MenuCategory;
    fastingOnly?: boolean;
    inStockOnly?: boolean;
  }
): Promise<MenuItem[]> {
  const db = await getDb();
  const query: any = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  if (options?.category) {
    query.category = options.category;
  }
  if (options?.fastingOnly) {
    query.isFasting = true;
  }
  if (options?.inStockOnly) {
    query.inStock = true;
  }

  const [list, inventoryDocs] = await Promise.all([
    db.collection("menu_items").find(query).sort({ sortOrder: 1, category: 1, nameEn: 1 }).toArray(),
    db.collection("inventory_items").find(query).toArray(),
  ]);

  const inventoryMap = new Map<string, { unitCostETB: number }>();
  for (const inv of inventoryDocs) {
    inventoryMap.set(String(inv.id || inv._id), { unitCostETB: Number(inv.unitCostETB) || 0 });
  }

  return list.map((item: any) => {
    const recipe: RecipeIngredient[] = Array.isArray(item.recipe)
      ? item.recipe.map((r: any) => ({
          inventoryItemId: String(r.inventoryItemId || ""),
          ingredientName: String(r.ingredientName || ""),
          quantity: Number(r.quantity) || 0,
          unit: String(r.unit || "kg"),
          unitCostETB: inventoryMap.get(String(r.inventoryItemId))?.unitCostETB ?? (Number(r.unitCostETB) || 0),
        }))
      : [];

    const targetCostETB = item.targetCostETB !== undefined && item.targetCostETB !== null ? Number(item.targetCostETB) : undefined;
    const computed = computeItemCost(
      {
        priceETB: Number(item.priceETB) || 0,
        station: item.station || "KITCHEN",
        recipe,
        targetCostETB,
      },
      inventoryMap
    );

    return {
      id: String(item.id || item._id),
      organizationId: String(item.organizationId),
      nameEn: item.nameEn || "Untitled Item",
      nameAm: item.nameAm || "",
      category: item.category || "WOT",
      pricingModel: item.pricingModel || "FIXED",
      priceETB: Number(item.priceETB) || 0,
      unitOfMeasure: item.unitOfMeasure || "PORTION",
      isFasting: Boolean(item.isFasting),
      station: item.station || "KITCHEN",
      inStock: item.inStock !== false,
      descriptionEn: item.descriptionEn || "",
      descriptionAm: item.descriptionAm || "",
      imageUrl: item.imageUrl || "",
      sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : 0,
      recipe,
      targetCostETB,
      calculatedCostETB: computed.costETB,
      grossMarginPercent: computed.marginPercent,
      createdAt: new Date(item.createdAt || Date.now()),
      updatedAt: new Date(item.updatedAt || Date.now()),
    };
  });
}

/**
 * Create a new menu item
 */
export async function createMenuItem(data: {
  organizationId: string;
  nameEn: string;
  nameAm?: string;
  category: MenuCategory;
  pricingModel?: PricingModel;
  priceETB: number;
  unitOfMeasure?: "PORTION" | "KG";
  isFasting?: boolean;
  station?: KitchenStation;
  descriptionEn?: string;
  descriptionAm?: string;
  imageUrl?: string;
  recipe?: RecipeIngredient[];
  targetCostETB?: number;
}): Promise<MenuItem> {
  const db = await getDb();
  const now = new Date();
  const id = randomUUID();
  const currentCount = await db.collection("menu_items").countDocuments({
    $or: [
      { organizationId: data.organizationId },
      ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : []),
    ],
  });

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    nameEn: data.nameEn.trim(),
    nameAm: (data.nameAm || "").trim(),
    category: data.category,
    pricingModel: data.pricingModel || (data.category === "TIBS" ? "BY_WEIGHT" : "FIXED"),
    priceETB: Number(data.priceETB) || 0,
    unitOfMeasure: data.unitOfMeasure || (data.category === "TIBS" ? "KG" : "PORTION"),
    isFasting: Boolean(data.isFasting),
    station: data.station || (data.category === "BEVERAGE" || data.category === "COFFEE" ? "BAR" : data.category === "TIBS" ? "BUTCHER" : "KITCHEN"),
    inStock: true,
    descriptionEn: (data.descriptionEn || "").trim(),
    descriptionAm: (data.descriptionAm || "").trim(),
    imageUrl: (data.imageUrl || "").trim(),
    sortOrder: currentCount,
    recipe: Array.isArray(data.recipe) ? data.recipe : [],
    targetCostETB: data.targetCostETB !== undefined ? Number(data.targetCostETB) : undefined,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("menu_items").insertOne(doc);
  revalidateTag(`menu:${data.organizationId}`);
  return { ...doc,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Update an existing menu item
 */
export async function updateMenuItem(
  organizationId: string,
  id: string,
  updates: Partial<Omit<MenuItem, "id" | "organizationId" | "createdAt">>
): Promise<MenuItem | null> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])] },
    ],
  };

  const payload: any = {
    ...updates,
    updatedAt: new Date(),
  };

  const res = await db.collection("menu_items").findOneAndUpdate(
    query,
    { $set: payload },
    { returnDocument: "after" }
  );

  if (!res) return null;
  return {
    id: String(res.id || res._id),
    organizationId: String(res.organizationId),
    nameEn: res.nameEn,
    nameAm: res.nameAm || "",
    category: res.category,
    pricingModel: res.pricingModel,
    priceETB: Number(res.priceETB),
    unitOfMeasure: res.unitOfMeasure,
    isFasting: Boolean(res.isFasting),
    station: res.station,
    inStock: res.inStock !== false,
    descriptionEn: res.descriptionEn,
    descriptionAm: res.descriptionAm,
    imageUrl: res.imageUrl,
    sortOrder: typeof res.sortOrder === "number" ? res.sortOrder : 0,
    recipe: res.recipe || [],
    targetCostETB: res.targetCostETB,
    createdAt: new Date(res.createdAt),
    updatedAt: new Date(res.updatedAt),
  };
}

/**
 * Save or update recipe bill of materials for a specific menu item
 */
export async function saveMenuItemRecipe(
  organizationId: string,
  itemId: string,
  recipe: RecipeIngredient[],
  targetCostETB?: number
): Promise<MenuItem | null> {
  return updateMenuItem(organizationId, itemId, {
    recipe,
    targetCostETB,
  });
}

/**
 * Toggle menu item stock status ("86" board)
 */
export async function toggleMenuItemStock(organizationId: string, id: string): Promise<boolean | null> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])] },
    ],
  };

  const current = await db.collection("menu_items").findOne(query);
  if (!current) return null;

  const nextState = current.inStock === false;
  await db.collection("menu_items").updateOne(query, {
    $set: { inStock: nextState, updatedAt: new Date() },
  });

  return nextState;
}

/**
 * Delete a menu item by ID
 */
export async function deleteMenuItemById(organizationId: string, id: string): Promise<boolean> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])] },
    ],
  };

  const res = await db.collection("menu_items").deleteOne(query);
  if (res.deletedCount > 0) revalidateTag(`menu:${organizationId}`);
  return res.deletedCount > 0;
}

/**
 * Persist reordered menu item IDs for an organization
 */
export async function reorderMenuItems(
  organizationId: string,
  orderedItemIds: string[]
): Promise<boolean> {
  if (!orderedItemIds.length) return true;
  const db = await getDb();

  const orgQuery = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const bulkOps = orderedItemIds.map((id, index) => ({
    updateOne: {
      filter: {
        ...orgQuery,
        $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])],
      },
      update: {
        $set: { sortOrder: index, updatedAt: new Date() },
      },
    },
  }));

  const res = await db.collection("menu_items").bulkWrite(bulkOps);
  return res.ok === 1 || res.modifiedCount > 0;
}


