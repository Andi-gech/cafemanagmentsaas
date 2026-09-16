import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import {
  createReservation,
  getReservations,
  updateReservationStatus,
  ReservationStatus,
} from "@/lib/features/reservations";

import { sendReservationConfirmationEmail } from "@/lib/email";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { recordSystemActivity, extractClientIp } from "@/lib/system-logger";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organizationId") || req.headers.get("x-organization-id");
    const date = searchParams.get("date") || undefined;
    const status = (searchParams.get("status") as ReservationStatus) || undefined;

    if (!orgId) {
      return NextResponse.json({ error: "Missing organizationId" }, { status: 400 });
    }

    const reservations = await getReservations(orgId, { date, status });
    return NextResponse.json({ reservations });
  } catch (err: any) {
    console.error("Error fetching reservations:", err);
    return NextResponse.json({ error: "Failed to load reservations" }, { status: 500 });
  }
}

async function _POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      organizationId,
      guestName,
      guestPhone,
      guestEmail,
      partySize,
      date,
      time,
      tableNumber,
      roomNumber,
      notes,
    } = body;

    if (!organizationId || !guestName || !guestPhone || !date || !time) {
      return NextResponse.json(
        { error: "Guest name, phone, date, and time are required" },
        { status: 400 }
      );
    }

    const reservation = await createReservation({
      organizationId,
      guestName,
      guestPhone,
      guestEmail,
      partySize: Number(partySize) || 1,
      date,
      time,
      tableNumber: tableNumber ? Number(tableNumber) : undefined,
      roomNumber,
      notes,
    });

    if (guestEmail && typeof guestEmail === "string" && guestEmail.includes("@")) {
      try {
        const db = await getDb();
        const orgConditions: any[] = [{ id: organizationId }];
        if (ObjectId.isValid(organizationId)) {
          orgConditions.push({ _id: new ObjectId(organizationId) });
        }
        const orgDoc = await db.collection("organization").findOne({ $or: orgConditions });
        const orgName = orgDoc?.name || "Our Café";

        await sendReservationConfirmationEmail({
          to: guestEmail.trim(),
          guestName: guestName.trim(),
          orgName,
          date,
          time,
          partySize: Number(partySize) || 1,
          tableNumber: tableNumber ? Number(tableNumber) : undefined,
          roomNumber,
          notes,
        });
      } catch (mailErr) {
        console.warn("[Reservation API] Non-blocking confirmation email failed:", mailErr);
      }
    }

    recordSystemActivity({
      userId: guestEmail || guestPhone || "guest",
      userEmail: guestEmail || "guest@booking.local",
      userName: guestName || "Guest",
      userRole: "guest",
      organizationId,
      module: "RESERVATIONS",
      action: "RESERVATION_CREATE",
      method: "POST",
      path: "/api/reservations",
      statusCode: 201,
      status: "SUCCESS",
      ip: extractClientIp(req.headers),
      userAgent: req.headers.get("user-agent") || undefined,
      details: {
        reservationId: reservation.id,
        guestName,
        partySize,
        date,
        time,
        tableNumber,
        roomNumber,
      },
    }).catch(() => {});

    return NextResponse.json({ success: true, reservation });
  } catch (err: any) {
    console.error("Error creating reservation:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create reservation" },
      { status: 500 }
    );
  }
}

async function _PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { organizationId, reservationId, status, tableNumber } = body;

    if (!organizationId || !reservationId || !status) {
      return NextResponse.json(
        { error: "OrganizationId, reservationId, and status are required" },
        { status: 400 }
      );
    }

    const success = await updateReservationStatus(
      organizationId,
      reservationId,
      status as ReservationStatus,
      tableNumber
    );

    recordSystemActivity({
      userId: "staff",
      userEmail: "host@cafe.local",
      userName: "Host Staff",
      userRole: "host",
      organizationId,
      module: "RESERVATIONS",
      action: `RESERVATION_${status}`,
      method: "PATCH",
      path: "/api/reservations",
      statusCode: 200,
      status: "SUCCESS",
      ip: extractClientIp(req.headers),
      userAgent: req.headers.get("user-agent") || undefined,
      details: { reservationId, status, tableNumber },
    }).catch(() => {});

    return NextResponse.json({ success });
  } catch (err: any) {
    console.error("Error updating reservation:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update reservation" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
export const PATCH = withApiLogging(_PATCH);
