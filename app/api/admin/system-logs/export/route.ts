import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { exportSystemLogs, SystemLogFilterOptions } from "@/lib/system-logger";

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
    const format = searchParams.get("format") === "json" ? "json" : "csv";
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

    const { content, contentType, filename } = await exportSystemLogs(filters, format);

    return new NextResponse(content, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err: any) {
    console.error("[SystemLogExport API] Error exporting system logs:", err);
    return NextResponse.json(
      { error: err.message || "Failed to export system activity logs" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
