import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess, buildOrgLookupConditions } from "@/lib/tenant";
import { getHotelRooms, createHotelRoom, getHotelSettings } from "@/lib/features/rooms";
import { getDb } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const publicSlug = searchParams.get("slug");
    const checkInDate = searchParams.get("checkInDate") || undefined;
    const checkOutDate = searchParams.get("checkOutDate") || undefined;

    if (publicSlug) {
      // Public online booking query by organization slug or name
      const db = await getDb();
      const orgDoc = await db.collection("organization").findOne({ $or: buildOrgLookupConditions(publicSlug) });
      if (!orgDoc) {
        return NextResponse.json({ error: "Hotel property not found" }, { status: 404 });
      }
      const orgId = orgDoc.id || String(orgDoc._id);
      const settings = await getHotelSettings(orgId);
      if (!settings.hasRooms) {
        return NextResponse.json({ rooms: [], hasRooms: false, message: "Hotel lodging is currently not active for this property." });
      }
      const rooms = await getHotelRooms(orgId, { checkInDate, checkOutDate });
      const meta = orgDoc.metadata || {};
      const branding = {
        name: orgDoc.name,
        logo: orgDoc.logo,
        primaryColor: meta.themeColor || meta.primaryColor || "#36c819",
        accentColor: meta.secondaryColor || meta.accentColor || "#10b981",
        tagline: meta.tagline || "Luxury Hotel & Lodge Suites",
        menuBgColor: meta.menuBgColor || "#080b14",
        menuBgOpacity: typeof meta.menuBgOpacity === "number" ? meta.menuBgOpacity : 0,
        menuBgPattern: meta.menuBgPattern || "NONE",
      };

      const restaurant = {
        id: orgId,
        name: orgDoc.name,
        slug: orgDoc.slug,
        logo: orgDoc.logo,
        branding,
      };

      return NextResponse.json(
        {
          rooms,
          hasRooms: true,
          settings,
          restaurant,
          org: restaurant,
        },
        {
          headers: {
            "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60",
          },
        }
      );
    }

    // Authenticated staff/owner workspace query
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org, planCapabilities } = authResult.data;

    // Strict Plan Gate: Cafe-only tenants cannot access hotel room inventory
    if (!planCapabilities?.hasRooms) {
      return NextResponse.json({
        rooms: [],
        hasRooms: false,
        isLocked: true,
        upgradeRequired: true,
        message: "Hotel lodging module is locked on your current plan. Upgrade to Grand Hotel & Lodge to unlock rooms, Fayda ID intake, and room folios.",
      });
    }

    const settings = await getHotelSettings(org.id);
    const rooms = await getHotelRooms(org.id, { checkInDate, checkOutDate });
    return NextResponse.json({
      rooms,
      hasRooms: settings.hasRooms,
      settings,
      restaurant: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logo: org.logo,
        branding: org.branding,
      },
      org,
    });
  } catch (err: any) {
    console.error("Error fetching hotel rooms:", err);
    return NextResponse.json({ error: err.message || "Failed to load hotel rooms" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org, planCapabilities } = authResult.data;

    // Strict Plan Gate: Prevent room creation on Cafe-only plan
    if (!planCapabilities?.hasRooms) {
      return NextResponse.json(
        {
          error: "Hotel lodging features are locked on your current plan. Please upgrade to the Grand Hotel & Lodge plan to create and manage rooms.",
          code: "HOTEL_PLAN_REQUIRED",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    if (!body.roomNumber || !body.roomNumber.trim()) {
      return NextResponse.json({ error: "Room number is required" }, { status: 400 });
    }

    const room = await createHotelRoom(org.id, {
      roomNumber: body.roomNumber,
      floor: Number(body.floor) || 1,
      type: body.type || "STANDARD",
      pricePerNightETB: Number(body.pricePerNightETB) || 0,
      capacity: Number(body.capacity) || 2,
      amenities: Array.isArray(body.amenities) ? body.amenities : [],
      images: Array.isArray(body.images) ? body.images : [],
      descriptionEn: body.descriptionEn,
      descriptionAm: body.descriptionAm,
      featured: Boolean(body.featured),
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch (err: any) {
    console.error("Error creating hotel room:", err);
    return NextResponse.json({ error: err.message || "Failed to create hotel room" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
