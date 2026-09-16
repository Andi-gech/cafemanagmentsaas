import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getPublicOrgBySlug } from "@/lib/tenant";
import { getTableByNumber } from "@/lib/features/tables";
import { getActiveOrderByTable, settleOrder } from "@/lib/features/orders";
import { verifyChapaTransaction, getChapaTransaction } from "@/lib/chapa";
import { getDb } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

async function _POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string; tableNumber: string }> }
) {
  try {
    const { slug, tableNumber } = await params;
    const org = await getPublicOrgBySlug(slug);

    if (!org) {
      return NextResponse.json({ error: "Café not found" }, { status: 404 });
    }

    const num = parseInt(tableNumber, 10);
    if (isNaN(num)) {
      return NextResponse.json({ error: "Invalid table number" }, { status: 400 });
    }

    const table = await getTableByNumber(org.id, num);
    if (!table) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const { txRef } = body;

    if (!txRef) {
      return NextResponse.json({ error: "Transaction reference is required" }, { status: 400 });
    }

    // 1. Verify with Chapa
    const verifyResult = await verifyChapaTransaction(txRef);
    if (!verifyResult.success || verifyResult.status !== "success") {
      return NextResponse.json(
        {
          error: verifyResult.error || "Payment was not verified by Chapa",
          status: verifyResult.status,
        },
        { status: 400 }
      );
    }

    // 2. Retrieve metadata
    const txDoc = await getChapaTransaction(txRef);
    const meta = txDoc?.meta || verifyResult.raw?.meta || {};
    const tip = Number(meta.tipAmountETB) || 0;
    const cleanPhone = meta.customerPhone || "";
    const customerName = meta.customerName || "Table Diner";

    const db = await getDb();

    // Check if order was already settled with this txRef
    const alreadySettledOrder = await db.collection("orders").findOne({ txRef });
    if (alreadySettledOrder) {
      return NextResponse.json({
        success: true,
        alreadyProcessed: true,
        receipt: {
          txRef,
          orderId: alreadySettledOrder.id,
          orderNumber: alreadySettledOrder.orderNumber,
          tableNumber: num,
          tableName: table.name,
          cafeName: org.name,
          cafeSlug: org.slug,
          customerPhone: cleanPhone,
          customerName,
          paymentMethod: "CHAPA",
          items: alreadySettledOrder.items || [],
          subtotalETB: alreadySettledOrder.subtotalETB,
          vatAmountETB: alreadySettledOrder.vatAmountETB,
          tipAmountETB: alreadySettledOrder.tipAmountETB || tip,
          totalETB: alreadySettledOrder.totalETB,
          paidAt: alreadySettledOrder.paidAt || new Date().toISOString(),
        },
      });
    }

    // Retrieve active order
    const activeOrder = await getActiveOrderByTable(org.id, table.id);
    if (!activeOrder) {
      return NextResponse.json(
        { error: "No active order found for table, but payment was verified" },
        { status: 404 }
      );
    }

    // Settle order
    const settleResult = await settleOrder(org.id, activeOrder.id, {
      method: "CHAPA",
      tipAmountETB: tip,
      customerPhone: cleanPhone,
      txRef,
    });

    if (!settleResult.success) {
      return NextResponse.json(
        { error: settleResult.error || "Failed to finalize settled bill" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      receipt: {
        txRef,
        orderId: activeOrder.id,
        orderNumber: activeOrder.orderNumber,
        tableNumber: num,
        tableName: table.name,
        cafeName: org.name,
        cafeSlug: org.slug,
        customerPhone: cleanPhone,
        customerName,
        paymentMethod: "CHAPA",
        items: activeOrder.items.map((i) => ({
          nameEn: i.nameEn,
          nameAm: i.nameAm,
          quantity: i.quantity,
          priceETB: i.priceETB,
          lineTotal: i.priceETB * i.quantity,
        })),
        subtotalETB: activeOrder.subtotalETB,
        vatAmountETB: activeOrder.vatAmountETB,
        tipAmountETB: tip,
        totalETB: activeOrder.totalETB + tip,
        paidAt: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    console.error("Error verifying table payment:", err);
    return NextResponse.json(
      { error: err.message || "Failed to verify table bill payment" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
