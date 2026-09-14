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

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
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

export async function POST(req: NextRequest) {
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

    return NextResponse.json({ success: true, reservation });
  } catch (err: any) {
    console.error("Error creating reservation:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create reservation" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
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

    return NextResponse.json({ success });
  } catch (err: any) {
    console.error("Error updating reservation:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update reservation" },
      { status: 500 }
    );
  }
}
