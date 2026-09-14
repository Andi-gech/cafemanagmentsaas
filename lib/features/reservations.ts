import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";

export type ReservationStatus = "CONFIRMED" | "SEATED" | "CANCELLED" | "COMPLETED";

export interface Reservation {
  id: string;
  organizationId: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  partySize: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm e.g. "19:30"
  tableNumber?: number;
  roomNumber?: string; // If hotel guest
  notes?: string;
  status: ReservationStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create a new table or room dining reservation
 */
export async function createReservation(data: {
  organizationId: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  partySize: number;
  date: string;
  time: string;
  tableNumber?: number;
  roomNumber?: string;
  notes?: string;
}): Promise<Reservation> {
  const db = await getDb();
  const id = randomUUID();
  const now = new Date();

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    guestName: data.guestName.trim(),
    guestPhone: data.guestPhone.trim(),
    guestEmail: data.guestEmail ? data.guestEmail.trim().toLowerCase() : undefined,
    partySize: Math.max(1, Number(data.partySize) || 1),
    date: data.date,
    time: data.time,
    tableNumber: data.tableNumber ? Number(data.tableNumber) : undefined,
    roomNumber: data.roomNumber ? String(data.roomNumber).trim() : undefined,
    notes: data.notes ? data.notes.trim() : "",
    status: "CONFIRMED" as ReservationStatus,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("reservations").insertOne(doc);
  return doc;
}

/**
 * Get reservations for an organization, optionally filtered by date or status
 */
export async function getReservations(
  organizationId: string,
  options?: { date?: string; status?: ReservationStatus; limit?: number }
): Promise<Reservation[]> {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const query: any = { ...orgFilter };

  if (options?.date) {
    query.date = options.date;
  }
  if (options?.status) {
    query.status = options.status;
  }

  const docs = await db
    .collection("reservations")
    .find(query)
    .sort({ date: 1, time: 1 })
    .limit(options?.limit || 50)
    .toArray();

  return docs.map((d: any) => ({
    id: d.id || d._id.toString(),
    organizationId: d.organizationId,
    guestName: d.guestName,
    guestPhone: d.guestPhone,
    partySize: Number(d.partySize) || 1,
    date: d.date,
    time: d.time,
    tableNumber: d.tableNumber ? Number(d.tableNumber) : undefined,
    roomNumber: d.roomNumber,
    notes: d.notes,
    status: d.status,
    createdAt: new Date(d.createdAt),
    updatedAt: new Date(d.updatedAt),
  }));
}

/**
 * Update reservation status (e.g. mark SEATED, CANCELLED, or COMPLETED)
 */
export async function updateReservationStatus(
  organizationId: string,
  reservationId: string,
  status: ReservationStatus,
  tableNumber?: number
): Promise<boolean> {
  const db = await getDb();
  const updateData: any = {
    status,
    updatedAt: new Date(),
  };

  if (tableNumber) {
    updateData.tableNumber = Number(tableNumber);
  }

  const res = await db.collection("reservations").updateOne(
    {
      id: reservationId,
      $or: [
        { organizationId },
        ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
      ],
    },
    { $set: updateData }
  );

  return res.matchedCount > 0;
}
