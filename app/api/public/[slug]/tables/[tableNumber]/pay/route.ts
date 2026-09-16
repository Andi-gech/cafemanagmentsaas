import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getPublicOrgBySlug } from "@/lib/tenant";
import { getTableByNumber } from "@/lib/features/tables";
import { getActiveOrderByTable, settleOrder } from "@/lib/features/orders";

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

    const activeOrder = await getActiveOrderByTable(org.id, table.id);
    if (!activeOrder) {
      return NextResponse.json(
        { error: `No active bill found for Table #${num}` },
        { status: 400 }
      );
    }

    const body = await req.json();
    const {
      phoneNumber,
      paymentMethod = "TELEBIRR",
      tipAmountETB = 0,
      customerName = "Guest Diner",
    } = body;

    if (!phoneNumber || typeof phoneNumber !== "string" || phoneNumber.trim().length < 9) {
      return NextResponse.json(
        { error: "Please enter a valid Ethiopian phone number (e.g. 09... or 07...)" },
        { status: 400 }
      );
    }

    const cleanPhone = phoneNumber.trim();
    const validMethod = ["TELEBIRR", "CHAPA", "CBE_BIRR", "CASH"].includes(paymentMethod)
      ? paymentMethod
      : "TELEBIRR";

    const tip = Math.max(0, Number(tipAmountETB) || 0);
    const billTotal = activeOrder.totalETB + tip;

    // If customer selected Chapa, initialize real hosted checkout gateway
    if (validMethod === "CHAPA") {
      const { initializeChapaTransaction, getBaseAppUrl } = await import("@/lib/chapa");
      const baseUrl = getBaseAppUrl();
      const txRef = `BILL-${org.slug || "org"}-T${num}-${Date.now()}`;
      const returnUrl = `${baseUrl}/menu/${slug}?table=${num}&payment=chapa_success&tx_ref=${encodeURIComponent(txRef)}`;
      const callbackUrl = `${baseUrl}/api/payments/chapa/webhook`;

      const chapaResult = await initializeChapaTransaction({
        amount: billTotal,
        currency: "ETB",
        email: `${cleanPhone.replace(/\D/g, "")}@guest.cafeos.et`,
        firstName: customerName.split(" ")[0] || "Guest",
        lastName: customerName.split(" ").slice(1).join(" ") || `Table ${num}`,
        phoneNumber: cleanPhone,
        txRef,
        returnUrl,
        callbackUrl,
        customization: {
          title: org.name,
          description: `Table #${num} Dining Bill (${billTotal.toLocaleString()} ETB)`,
        },
        meta: {
          type: "TABLE_BILL",
          organizationId: org.id,
          orgSlug: org.slug,
          tableId: table.id,
          tableNumber: num,
          orderId: activeOrder.id,
          tipAmountETB: tip,
          customerPhone: cleanPhone,
          customerName,
          totalETB: billTotal,
        },
      });

      return NextResponse.json({
        success: true,
        isChapa: true,
        checkoutUrl: chapaResult.checkoutUrl,
        txRef,
      });
    }

    // Direct settlement for manual Telebirr, CBE Birr, or Cash
    const prefix = validMethod === "TELEBIRR" ? "TEL" : "CBE";
    const txRef = `${prefix}-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;

    const result = await settleOrder(org.id, activeOrder.id, {
      method: validMethod as any,
      tipAmountETB: tip,
      customerPhone: cleanPhone,
      txRef,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Failed to settle payment" },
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
        paymentMethod: validMethod,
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
    console.error("Public table payment error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to process payment" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
