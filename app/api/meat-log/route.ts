import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import {
  saveDailyMeatLog,
  getDailyMeatLogs,
  calculateSoldMeatKgToday,
} from "@/lib/features/meat-log";
import { recordSystemActivity, extractClientIp } from "@/lib/system-logger";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId") || req.headers.get("x-organization-id");

    if (!orgId) {
      return NextResponse.json({ error: "Missing organizationId" }, { status: 400 });
    }

    const logs = await getDailyMeatLogs(orgId);
    const soldTodayKg = await calculateSoldMeatKgToday(orgId);

    return NextResponse.json({ logs, soldTodayKg });
  } catch (err: any) {
    console.error("Error loading meat logs:", err);
    return NextResponse.json({ error: "Failed to load meat logs" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      organizationId,
      date,
      meatType,
      morningIntakeKg,
      eveningRemainingKg,
      notes,
      recordedBy,
    } = body;

    if (!organizationId || morningIntakeKg === undefined) {
      return NextResponse.json(
        { error: "OrganizationId and morningIntakeKg are required" },
        { status: 400 }
      );
    }

    const log = await saveDailyMeatLog({
      organizationId,
      date,
      meatType,
      morningIntakeKg: Number(morningIntakeKg),
      eveningRemainingKg: eveningRemainingKg !== undefined ? Number(eveningRemainingKg) : 0,
      notes,
      recordedBy,
    });

    recordSystemActivity({
      userId: recordedBy || "chef",
      userEmail: "kitchen@cafe.local",
      userName: recordedBy || "Kitchen Butcher",
      userRole: "chef",
      organizationId,
      module: "INVENTORY",
      action: "MEAT_LOG_RECORDED",
      method: "POST",
      path: "/api/meat-log",
      statusCode: 201,
      status: "SUCCESS",
      ip: extractClientIp(req.headers),
      userAgent: req.headers.get("user-agent") || undefined,
      details: {
        date,
        meatType,
        morningIntakeKg,
        eveningRemainingKg,
        notes,
      },
    }).catch(() => {});

    return NextResponse.json({ success: true, log });
  } catch (err: any) {
    console.error("Error saving daily meat log:", err);
    return NextResponse.json(
      { error: err.message || "Failed to save meat log" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
