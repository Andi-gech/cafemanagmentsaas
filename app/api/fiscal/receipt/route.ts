import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { issueFiscalReceipt } from "@/lib/features/fiscal";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { organizationId, orderId, cashTenderedETB, cashierName } = body;

    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
    }

    const authResult = await requireOrgAccess(req, { organizationId });
    if (!authResult.success) {
      return authResult.response;
    }

    const orgId = authResult.data.org.id || authResult.data.org._id?.toString();

    const receipt = await issueFiscalReceipt({
      organizationId: orgId,
      orderId,
      cashTenderedETB: cashTenderedETB ? Number(cashTenderedETB) : undefined,
      cashierName: cashierName || authResult.data.session?.user?.name || "Cashier",
    });

    return NextResponse.json({
      success: true,
      receipt,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to issue fiscal receipt" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedOrgId = searchParams.get("organizationId");
    const orderId = searchParams.get("orderId");
    const fsNumber = searchParams.get("fsNumber");

    const authResult = await requireOrgAccess(req, { organizationId: requestedOrgId });
    if (!authResult.success) {
      return authResult.response;
    }

    const orgId = authResult.data.org.id || authResult.data.org._id?.toString();
    const db = await getDb();

    const orgFilter = {
      $or: [
        { organizationId: orgId },
        ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : []),
      ],
    };

    const query: any = { ...orgFilter };
    if (orderId) {
      query.orderId = orderId;
    } else if (fsNumber) {
      query.fsNumber = Number(fsNumber);
    } else {
      return NextResponse.json({ error: "orderId or fsNumber parameter required" }, { status: 400 });
    }

    const receipt = await db.collection("fiscal_receipts").findOne(query);
    if (!receipt) {
      return NextResponse.json({ error: "Fiscal receipt not found" }, { status: 404 });
    }

    return NextResponse.json({ receipt });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to fetch fiscal receipt" },
      { status: 500 }
    );
  }
}
