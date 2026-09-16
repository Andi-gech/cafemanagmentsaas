import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getActiveOrdersByOrg, createOrUpdateOrder } from "@/lib/features/orders";
import { KitchenStation } from "@/lib/features/menu";
import { withApiLogging } from "@/lib/api-logger";

export const dynamic = "force-dynamic";

export const GET = withApiLogging(async function GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const { searchParams } = new URL(req.url);
    const station = searchParams.get("station") as KitchenStation | null;

    const orders = await getActiveOrdersByOrg(org.id, {
      ...(station ? { station } : {}),
    });

    return NextResponse.json({ orders });
  } catch (err: any) {
    console.error("Error fetching orders:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch orders" }, { status: 500 });
  }
});

export const POST = withApiLogging(async function POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org, session, planCapabilities } = authResult.data;

    const body = await req.json();

    // Strict Plan Gate: Room Service requires Grand Hotel & Lodge plan
    if ((body.orderType === "ROOM_SERVICE" || body.roomNumber) && !planCapabilities?.hasRooms) {
      return NextResponse.json(
        {
          error: "In-room dining and room service orders require the Grand Hotel & Lodge plan. Please upgrade your subscription.",
          code: "HOTEL_PLAN_REQUIRED",
        },
        { status: 403 }
      );
    }

    if (!body?.tableId || !body?.tableNumber || !Array.isArray(body?.items) || body.items.length === 0) {
      return NextResponse.json({ error: "Table ID, table number, and order items are required" }, { status: 400 });
    }

    const order = await createOrUpdateOrder({
      organizationId: org.id,
      tableId: body.tableId,
      tableNumber: Number(body.tableNumber),
      tableName: body.tableName || (body.roomNumber ? `Room ${body.roomNumber}` : `Table ${body.tableNumber}`),
      orderType: body.orderType,
      roomNumber: body.roomNumber,
      serviceChargeRate: body.serviceChargeRate,
      serverName: session.user.name || "Staff",
      items: body.items,
    });

    return NextResponse.json({ success: true, order });
  } catch (err: any) {
    console.error("Error creating order:", err);
    return NextResponse.json({ error: err.message || "Failed to create order" }, { status: 500 });
  }
});
