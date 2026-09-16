import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getInventoryItems, createInventoryItem } from "@/lib/features/inventory";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const items = await getInventoryItems(org.id);
    return NextResponse.json({ items });
  } catch (err: any) {
    console.error("Error fetching inventory items:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch inventory items" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const body = await req.json();
    if (!body.name || !body.category || !body.unit) {
      return NextResponse.json({ error: "Item name, category, and unit of measure are required" }, { status: 400 });
    }

    const item = await createInventoryItem({
      organizationId: org.id,
      name: body.name,
      category: body.category,
      unit: body.unit,
      unitCostETB: Number(body.unitCostETB) || 0,
      currentStock: Number(body.currentStock) || 0,
      minAlertThreshold: Number(body.minAlertThreshold) || 0,
      isHighValue: body.isHighValue !== undefined ? Boolean(body.isHighValue) : undefined,
    });

    return NextResponse.json({ success: true, item });
  } catch (err: any) {
    console.error("Error creating inventory item:", err);
    return NextResponse.json({ error: err.message || "Failed to create inventory item" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
