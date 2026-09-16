import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { generateFiscalZReportSummary } from "@/lib/features/fiscal";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { organizationId, shiftZReportId, startDate, endDate } = body;

    const authResult = await requireOrgAccess(req, {
      organizationId,
      requiredRole: ["owner", "admin", "member"],
    });
    if (!authResult.success) {
      return authResult.response;
    }

    const orgId = authResult.data.org.id || authResult.data.org._id?.toString();

    const zSummary = await generateFiscalZReportSummary({
      organizationId: orgId,
      shiftZReportId,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });

    return NextResponse.json({
      success: true,
      fiscalZReport: zSummary,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to generate fiscal Z-report" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
