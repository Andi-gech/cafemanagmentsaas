import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import {
  getAggregatedNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  clearNotifications,
} from "@/lib/features/notifications";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;

    const { org, session } = authResult.data;
    const data = await getAggregatedNotifications(org.id, session.user.id, org.slug);

    return NextResponse.json(data);
  } catch (err: any) {
    console.error("Error in GET /api/notifications:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch notifications" }, { status: 500 });
  }
}

async function _PATCH(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;

    const { org, session } = authResult.data;
    const body = await req.json();
    const { action, id, ids } = body || {};

    if (action === "mark_read" && id) {
      await markNotificationRead(org.id, session.user.id, id);
      return NextResponse.json({ success: true, marked: id });
    }

    if (action === "mark_all_read" && Array.isArray(ids)) {
      await markAllNotificationsRead(org.id, session.user.id, ids);
      return NextResponse.json({ success: true, count: ids.length });
    }

    if (action === "clear_all" && Array.isArray(ids)) {
      await clearNotifications(org.id, session.user.id, ids);
      return NextResponse.json({ success: true, count: ids.length });
    }

    return NextResponse.json({ error: "Invalid action or parameters" }, { status: 400 });
  } catch (err: any) {
    console.error("Error in PATCH /api/notifications:", err);
    return NextResponse.json({ error: err.message || "Failed to update notification" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const PATCH = withApiLogging(_PATCH);
