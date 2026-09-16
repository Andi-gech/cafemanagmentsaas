import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { querySystemLogs, clearSystemLogs, SystemLogFilterOptions } from "@/lib/system-logger";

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
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10)));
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

    const result = await querySystemLogs(filters, { page, limit });

    return NextResponse.json({
      success: true,
      logs: result.logs,
      pagination: result.pagination,
    });
  } catch (err: any) {
    console.error("[SystemLogs API] Error retrieving system logs:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load system activity logs" },
      { status: 500 }
    );
  }
}

async function _DELETE(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json(
        { error: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const module = searchParams.get("module") || "all";
    const status = searchParams.get("status") || "all";
    const purgeAll = searchParams.get("all") === "true";

    const filters: SystemLogFilterOptions = purgeAll
      ? {}
      : {
          module: module !== "all" ? module : undefined,
          status: status !== "all" ? status : undefined,
        };

    const result = await clearSystemLogs(filters);

    return NextResponse.json({
      success: true,
      message: `Successfully cleared ${result.deletedCount} activity logs`,
      deletedCount: result.deletedCount,
    });
  } catch (err: any) {
    console.error("[SystemLogs API] Error clearing system logs:", err);
    return NextResponse.json(
      { error: err.message || "Failed to clear system activity logs" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const DELETE = withApiLogging(_DELETE);
