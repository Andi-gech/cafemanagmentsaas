import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { getSystemLogStats, SystemLogFilterOptions } from "@/lib/system-logger";

export const dynamic = "force-dynamic";

async function _GET(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json(
        { error: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const module = searchParams.get("module") || "all";
    const status = searchParams.get("status") || "all";
    const userId = searchParams.get("userId") || undefined;
    const organizationId = searchParams.get("organizationId") || undefined;
    const dateFrom = searchParams.get("dateFrom") || undefined;
    const dateTo = searchParams.get("dateTo") || undefined;

    const filters: SystemLogFilterOptions = {
      search,
      module,
      status,
      userId,
      organizationId,
      dateFrom,
      dateTo,
    };

    const stats = await getSystemLogStats(filters);

    return NextResponse.json({
      success: true,
      stats,
    });
  } catch (err: any) {
    console.error("[SystemLogStats API] Error compiling system activity stats:", err);
    return NextResponse.json(
      { error: err.message || "Failed to compile system log statistics" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET, { skipLogging: true });
