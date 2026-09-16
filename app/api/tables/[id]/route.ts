import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { updateTable, deleteTableById, transferTableOrder } from "@/lib/features/tables";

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

    if (body.action === "transfer") {
      if (!body.toTableId) {
        return NextResponse.json({ error: "Destination table ID is required" }, { status: 400 });
      }
      const transferRes = await transferTableOrder(org.id, id, body.toTableId);
      if (!transferRes.success) {
        return NextResponse.json({ error: transferRes.error || "Failed to transfer table" }, { status: 400 });
      }
      return NextResponse.json({ success: true, message: "Table transferred successfully" });
    }

    const updated = await updateTable(org.id, id, {
      ...(body.name ? { name: body.name.trim() } : {}),
      ...(body.section ? { section: body.section } : {}),
      ...(body.capacity !== undefined ? { capacity: Number(body.capacity) } : {}),
      ...(body.status ? { status: body.status } : {}),
    });

    if (!updated) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, table: updated });
  } catch (err: any) {
    console.error("Error updating table:", err);
    return NextResponse.json({ error: err.message || "Failed to update table" }, { status: 500 });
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

    const deleted = await deleteTableById(org.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Table deleted successfully" });
  } catch (err: any) {
    console.error("Error deleting table:", err);
    return NextResponse.json({ error: err.message || "Failed to delete table" }, { status: 500 });
  }
}

export const PATCH = withApiLogging(_PATCH);
export const DELETE = withApiLogging(_DELETE);
