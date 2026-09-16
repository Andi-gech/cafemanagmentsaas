import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { reorderMenuItems } from "@/lib/features/menu";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const body = await req.json();
    const itemIds = body?.itemIds;

    if (!Array.isArray(itemIds)) {
      return NextResponse.json(
        { error: "itemIds must be an array of string IDs" },
        { status: 400 }
      );
    }

    const success = await reorderMenuItems(org.id, itemIds);
    return NextResponse.json({ success, count: itemIds.length });
  } catch (err: any) {
    console.error("Error reordering menu items:", err);
    return NextResponse.json(
      { error: err.message || "Failed to reorder menu items" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
