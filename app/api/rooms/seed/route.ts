import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { seedSampleHotelRooms } from "@/lib/features/sample-rooms";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org, planCapabilities } = authResult.data;

    // Hotel plan gate check
    if (!planCapabilities?.hasRooms) {
      return NextResponse.json(
        {
          error: "Hotel lodging module is locked on your current plan. Upgrade to Grand Hotel & Lodge to unlock rooms.",
          code: "HOTEL_PLAN_REQUIRED",
        },
        { status: 403 }
      );
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Empty body is valid
    }

    const clearExisting = body.clearExisting !== false;

    const rooms = await seedSampleHotelRooms(org.id, { clearExisting });

    return NextResponse.json({
      success: true,
      count: rooms.length,
      message: `Successfully seeded ${rooms.length} luxury hotel rooms and suites.`,
      rooms,
    });
  } catch (err: any) {
    console.error("Error seeding sample hotel rooms:", err);
    return NextResponse.json({ error: err.message || "Failed to seed sample rooms" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
