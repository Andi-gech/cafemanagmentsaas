import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import {
  getFiscalSettings,
  saveFiscalSettings,
  getFiscalCounters,
} from "@/lib/features/fiscal";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedOrgId = searchParams.get("organizationId");

    const authResult = await requireOrgAccess(req, {
      organizationId: requestedOrgId,
    });
    if (!authResult.success) {
      return authResult.response;
    }

    const orgId = authResult.data.org.id || authResult.data.org._id?.toString();
    const [settings, counters] = await Promise.all([
      getFiscalSettings(orgId),
      getFiscalCounters(orgId),
    ]);

    return NextResponse.json({
      settings,
      counters,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to load fiscal settings" },
      { status: 500 }
    );
  }
}

async function _POST(req: NextRequest) {
  try {
    const body = await req.json();
    const requestedOrgId = body.organizationId;

    const authResult = await requireOrgAccess(req, {
      organizationId: requestedOrgId,
      requiredRole: ["owner", "admin"],
    });
    if (!authResult.success) {
      return authResult.response;
    }

    const orgId = authResult.data.org.id || authResult.data.org._id?.toString();

    // Basic validation for 10-digit TIN if provided
    const tin = body.tinNumber ? String(body.tinNumber).trim() : "";
    if (tin && !/^\d{10}$/.test(tin)) {
      return NextResponse.json(
        { error: "Ethiopian TIN must be exactly 10 digits" },
        { status: 400 }
      );
    }

    const saved = await saveFiscalSettings(orgId, {
      tinNumber: tin,
      vatNumber: body.vatNumber,
      isVatRegistered: body.isVatRegistered !== false,
      mrc: body.mrc,
      terminalId: body.terminalId,
      deviceSerial: body.deviceSerial,
      mode: body.mode,
      printerProtocol: body.printerProtocol,
      baudRate: body.baudRate,
      taxOffice: body.taxOffice,
      businessLegalName: body.businessLegalName,
      tradeName: body.tradeName,
      businessAddress: body.businessAddress,
    });

    const counters = await getFiscalCounters(orgId);

    return NextResponse.json({
      success: true,
      message: "Fiscal settings saved successfully",
      settings: saved,
      counters,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to save fiscal settings" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
