import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { recordInventoryIntake, getIntakeRecords } from "@/lib/features/inventory";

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
    const itemId = searchParams.get("itemId") || undefined;

    const records = await getIntakeRecords(org.id, {
      date,
      startDate,
      endDate,
      itemId,
    });

    return NextResponse.json({ records });
  } catch (err: any) {
    console.error("Error fetching intake records:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch intake records" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org, session } = authResult.data;

    const body = await req.json();
    if (!body.itemId) {
      return NextResponse.json({ error: "Inventory Item ID is required" }, { status: 400 });
    }

    const qty = Number(body.quantity);
    if (isNaN(qty) || qty <= 0) {
      return NextResponse.json({ error: "A valid positive quantity is required" }, { status: 400 });
    }

    const unitCost = Number(body.unitCostETB);
    if (isNaN(unitCost) || unitCost < 0) {
      return NextResponse.json({ error: "A valid unit cost in ETB is required" }, { status: 400 });
    }

    const result = await recordInventoryIntake({
      organizationId: org.id,
      itemId: body.itemId,
      quantity: qty,
      unitCostETB: unitCost,
      supplierName: body.supplierName,
      invoiceNumber: body.invoiceNumber,
      notes: body.notes,
      recordedBy: session.user.name || session.user.email || "Manager",
      date: body.date,
    });

    return NextResponse.json({
      success: true,
      intake: result.intakeRecord,
      item: result.updatedItem,
    });
  } catch (err: any) {
    console.error("Error recording inventory intake:", err);
    return NextResponse.json({ error: err.message || "Failed to record delivery intake" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
