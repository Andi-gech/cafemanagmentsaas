import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { checkOutGuest } from "@/lib/features/rooms";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const body = await req.json();
    const result = await checkOutGuest(org.id, id, {
      paymentMethod: body.paymentMethod || "CASH",
      totalSettledETB: Number(body.totalSettledETB) || 0,
      notes: body.notes,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error || "Failed to complete check out" }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "Guest successfully checked out. Room is now queued for housekeeping." });
  } catch (err: any) {
    console.error("Error during room check-out:", err);
    return NextResponse.json({ error: err.message || "Failed to check out guest" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
