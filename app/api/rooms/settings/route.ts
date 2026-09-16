import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getHotelSettings, updateHotelSettings } from "@/lib/features/rooms";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const settings = await getHotelSettings(org.id);
    return NextResponse.json({ settings });
  } catch (err: any) {
    console.error("Error fetching hotel settings:", err);
    return NextResponse.json({ error: err.message || "Failed to load hotel settings" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org, membership, session } = authResult.data;
    const user = session.user;

    const isSuperAdmin = Boolean((user as any)?.isSuperAdmin);


    // Allow owner, admin, manager, or superAdmin to toggle room management and change hold timer
    if (membership.role !== "owner" && membership.role !== "admin" && (membership.role as any) !== "manager" && !isSuperAdmin) {
      return NextResponse.json({ error: "Only property owners and administrators can configure lodging settings." }, { status: 403 });
    }

    // Strict Plan Gate: Only Grand Hotel & Lodge plans can activate rooms
    const body = await req.json();
    if (body.hasRooms && !authResult.data.planCapabilities?.hasRooms) {
      return NextResponse.json(
        {
          error: "Hotel lodging features are locked on your current plan. Please upgrade to the Grand Hotel & Lodge plan to activate rooms.",
          code: "HOTEL_PLAN_REQUIRED",
        },
        { status: 403 }
      );
    }
    const settings = await updateHotelSettings(org.id, {
      hasRooms: body.hasRooms !== undefined ? Boolean(body.hasRooms) : true,
      hotelName: body.hotelName,
      holdMinutes: body.holdMinutes ? Number(body.holdMinutes) : undefined,
      telebirrMerchantNumber: body.telebirrMerchantNumber,
      cbeAccountNumber: body.cbeAccountNumber,
    });

    return NextResponse.json({ settings });
  } catch (err: any) {
    console.error("Error updating hotel settings:", err);
    return NextResponse.json({ error: err.message || "Failed to update hotel settings" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
