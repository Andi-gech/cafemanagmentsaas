import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getRoomFolio } from "@/lib/features/rooms";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const folio = await getRoomFolio(org.id, id);
    if (!folio) {
      return NextResponse.json({ error: "No active stay or room found" }, { status: 404 });
    }

    return NextResponse.json({ folio });
  } catch (err: any) {
    console.error("Error retrieving room folio:", err);
    return NextResponse.json({ error: err.message || "Failed to load room folio" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
