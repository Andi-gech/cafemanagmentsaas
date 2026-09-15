import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { querySystemLogs, SystemLogFilterOptions } from "@/lib/system-logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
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
