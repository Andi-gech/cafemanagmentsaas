import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { recordDamagedStock, getDamagedRecords, deleteDamagedStock } from "@/lib/features/inventory";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || undefined;
    const startDate = searchParams.get("startDate") || undefined;
    const endDate = searchParams.get("endDate") || undefined;

    const damages = await getDamagedRecords(org.id, { date, startDate, endDate });
    return NextResponse.json({ damages });
  } catch (err: any) {
    console.error("Error fetching damaged stock logs:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch damaged logs" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org, session } = authResult.data;

    const body = await req.json();
    if (!body.itemId || !body.itemName || !body.quantity || !body.reason) {
      return NextResponse.json(
        { error: "Item ID, Item Name, Quantity, and Damage Reason are required" },
        { status: 400 }
      );
    }

    const record = await recordDamagedStock({
      organizationId: org.id,
      itemId: body.itemId,
      itemName: body.itemName,
      date: body.date,
      quantity: Number(body.quantity),
      unit: body.unit || "KG",
      estimatedCostETB: Number(body.estimatedCostETB) || 0,
      reason: body.reason,
      notes: body.notes,
      recordedBy: session.user.name || "Manager",
    });

    return NextResponse.json({ success: true, record });
  } catch (err: any) {
    console.error("Error recording damaged stock:", err);
    return NextResponse.json({ error: err.message || "Failed to log damaged stock" }, { status: 500 });
  }
}

async function _DELETE(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Damage record ID is required" }, { status: 400 });
    }

    const success = await deleteDamagedStock(org.id, id);
    if (!success) {
      return NextResponse.json({ error: "Record not found or already removed" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error deleting damaged stock log:", err);
    return NextResponse.json({ error: err.message || "Failed to delete damaged log" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
export const DELETE = withApiLogging(_DELETE);
