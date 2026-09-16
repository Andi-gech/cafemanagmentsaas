import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function _POST(request: NextRequest) {
  try {
    const reqHeaders = await headers();
    try {
      await auth.api.stopImpersonating({
        headers: reqHeaders,
      });
    } catch (err: any) {
      console.warn("[stop-impersonating] Server call note:", err?.message || err);
      return NextResponse.json({
        success: true,
        useClientSDK: true,
        redirectUrl: "/admin/users",
      });
    }

    return NextResponse.json({
      success: true,
      redirectUrl: "/admin/users",
    });
  } catch (error: any) {
    console.error("Error stopping impersonation:", error);
    return NextResponse.json(
      { error: error.message || "Failed to stop impersonation" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
