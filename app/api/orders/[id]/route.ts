import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { bumpOrderItemStatus, settleOrder, OrderItemStatus } from "@/lib/features/orders";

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

    // 1. KDS Item status bump (e.g. from SENT -> READY)
    if (body.action === "bumpItem") {
      if (!body.itemId || !body.status) {
        return NextResponse.json({ error: "Item ID and new status are required" }, { status: 400 });
      }
      const success = await bumpOrderItemStatus(
        org.id,
        id,
        body.itemId,
        body.status as OrderItemStatus
      );
      if (!success) {
        return NextResponse.json({ error: "Failed to update item status" }, { status: 404 });
      }
      return NextResponse.json({ success: true, message: "Item status updated" });
    }

    // 2. Settle and Close Order (Cash, Telebirr, CBE)
    if (body.action === "settle") {
      if (!body.paymentMethod) {
        return NextResponse.json({ error: "Payment method is required" }, { status: 400 });
      }
      const res = await settleOrder(org.id, id, {
        method: body.paymentMethod,
        tipAmountETB: Number(body.tipAmountETB) || 0,
        txRef: body.txRef,
      });

      if (!res.success) {
        return NextResponse.json({ error: res.error || "Failed to settle order" }, { status: 400 });
      }
      return NextResponse.json({ success: true, message: "Order settled successfully" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    console.error("Error updating order:", err);
    return NextResponse.json({ error: err.message || "Failed to update order" }, { status: 500 });
  }
}

export const PATCH = withApiLogging(_PATCH);
