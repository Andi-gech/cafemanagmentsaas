import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getPublicOrgBySlug } from "@/lib/tenant";
import { getTableByNumber } from "@/lib/features/tables";
import { getActiveOrderByTable } from "@/lib/features/orders";
import { getMenuItemsByOrg } from "@/lib/features/menu";

export const dynamic = "force-dynamic";

async function _GET(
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

    // Fetch active order for this table if any
    let activeOrder = null;
    if (table.status === "OCCUPIED" || table.status === "BILL_REQUESTED") {
      activeOrder = await getActiveOrderByTable(org.id, table.id);
    }

    // Fetch active menu items
    const menuItems = await getMenuItemsByOrg(org.id, { inStockOnly: true });

    return NextResponse.json({
      cafe: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logo: org.logo,
        branding: org.branding,
      },
      table: {
        id: table.id,
        tableNumber: table.tableNumber,
        name: table.name,
        section: table.section,
        status: table.status,
      },
      activeOrder,
      menuItems,
    });
  } catch (err: any) {
    console.error("Error loading table digital session:", err);
    return NextResponse.json({ error: "Failed to load table session" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
