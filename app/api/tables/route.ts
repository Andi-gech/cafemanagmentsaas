import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getTablesByOrg, createTable, TableSection } from "@/lib/features/tables";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const tables = await getTablesByOrg(org.id);
    return NextResponse.json({ tables });
  } catch (err: any) {
    console.error("Error fetching tables:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch tables" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const body = await req.json();

    if (!body?.tableNumber || isNaN(Number(body.tableNumber))) {
      return NextResponse.json({ error: "A valid table number is required" }, { status: 400 });
    }

    const table = await createTable({
      organizationId: org.id,
      tableNumber: Number(body.tableNumber),
      name: body.name,
      section: (body.section as TableSection) || "INDOORS",
      capacity: Number(body.capacity) || 4,
    });

    return NextResponse.json({ success: true, table });
  } catch (err: any) {
    console.error("Error creating table:", err);
    return NextResponse.json({ error: err.message || "Failed to create table" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
