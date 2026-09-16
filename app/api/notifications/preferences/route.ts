import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from "@/lib/features/notifications";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;

    const { org, session } = authResult.data;
    const preferences = await getNotificationPreferences(session.user.id, org.id);

    return NextResponse.json({ preferences });
  } catch (err: any) {
    console.error("Error in GET /api/notifications/preferences:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch preferences" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;

    const { org, session } = authResult.data;
    const body = await req.json();
    const { preferences } = body || {};

    if (!preferences || typeof preferences !== "object") {
      return NextResponse.json({ error: "Preferences payload required" }, { status: 400 });
    }

    const updated = await saveNotificationPreferences(session.user.id, org.id, preferences);

    return NextResponse.json({ success: true, preferences: updated });
  } catch (err: any) {
    console.error("Error in POST /api/notifications/preferences:", err);
    return NextResponse.json({ error: err.message || "Failed to save preferences" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
