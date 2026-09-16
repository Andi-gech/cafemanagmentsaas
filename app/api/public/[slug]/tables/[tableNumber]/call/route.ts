import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getPublicOrgBySlug } from "@/lib/tenant";
import { getTableByNumber } from "@/lib/features/tables";
import { createServiceCall, ServiceCallType } from "@/lib/features/service-calls";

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
    const tableName = table ? table.name : `Table #${num}`;

    const body = await req.json();
    const type = (body.type || "CALL_WAITER") as ServiceCallType;
    const customNote = body.customNote || "";

    const call = await createServiceCall({
      organizationId: org.id,
      tableNumber: num,
      tableName,
      type,
      customNote,
    });

    return NextResponse.json({
      success: true,
      message: "Server notified! Someone will assist you shortly.",
      call,
    });
  } catch (err: any) {
    console.error("Error creating service call:", err);
    return NextResponse.json(
      { error: err.message || "Failed to notify server" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
