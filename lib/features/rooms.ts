import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";
import { toEthiopianTime, getInternationalTodayDateStr, getInternationalTomorrowDateStr } from "@/lib/time";

export type RoomStatus = "AVAILABLE" | "OCCUPIED" | "CLEANING" | "RESERVED" | "MAINTENANCE";
export type RoomType = "STANDARD" | "DELUXE" | "SUITE" | "EXECUTIVE" | "TWIN";

export interface ActiveGuestStay {
  id: string;
  guestName: string;
  guestPhone: string;
  faydaId: string; // Ethiopian National Digital ID (FAN / Fayda ID Number)
  checkInDate: string; // YYYY-MM-DD
  checkInTime: string; // HH:mm
  expectedCheckOutDate: string; // YYYY-MM-DD
  actualCheckOutDate?: string;
  numberOfGuests: number;
  nightlyRateETB: number;
  advanceDepositETB: number;
  notes?: string;
  checkedInBy: string;
  status: "CHECKED_IN" | "CHECKED_OUT";
  paymentMethod?: "CASH" | "TELEBIRR" | "CBE_BIRR" | "CARD" | "CHAPA";
  totalSettledETB?: number;
  createdAt: Date;
}

export interface UpcomingReservationSummary {
  id: string;
  guestName: string;
  guestPhone?: string;
  faydaId?: string;
  checkInDate: string;
  expectedCheckOutDate: string;
  status: string;
  paymentMethod?: string;
}

export interface HotelRoom {
  id: string;
  organizationId: string;
  roomNumber: string; // e.g. "101", "204", "VIP-1"
  floor: number;
  type: RoomType;
  pricePerNightETB: number;
  capacity: number;
  status: RoomStatus;
  currentStay?: ActiveGuestStay | null;
  upcomingReservations?: UpcomingReservationSummary[];
  isAvailableForDates?: boolean;
  conflictReason?: string;
  amenities?: string[];
  images?: string[]; // Online gallery photo URLs
  descriptionEn?: string;
  descriptionAm?: string;
  featured?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface HotelSettings {
  organizationId: string;
  hasRooms: boolean; // Owner toggle
  hotelName?: string;
  holdMinutes: number; // Admin set minutes to hold room before payment (e.g. 15 min)
  telebirrMerchantNumber?: string;
  cbeAccountNumber?: string;
  defaultCheckInTime?: string;
  defaultCheckOutTime?: string;
  updatedAt: Date;
}

export interface RoomHold {
  id: string;
  organizationId: string;
  roomId: string;
  roomNumber: string;
  guestName: string;
  guestPhone: string;
  faydaId: string;
  checkInDate: string;
  expectedCheckOutDate: string;
  numberOfGuests: number;
  totalPriceETB: number;
  holdMinutes: number;
  expiresAt: Date;
  status: "HELD" | "CONFIRMED_PAID" | "EXPIRED" | "CANCELLED";
  paymentDetails?: {
    method: "TELEBIRR" | "CBE_BIRR" | "CARD" | "CHAPA" | "CASH";
    txRef?: string;
    paidAt?: Date;
  };
  createdAt: Date;
}

export interface RoomFolioSummary {
  room: HotelRoom;
  stay: ActiveGuestStay;
  nightsStayed: number;
  accommodationChargesETB: number;
  roomServiceOrders: Array<{
    orderId: string;
    orderNumber: number;
    totalETB: number;
    itemsCount: number;
    createdAt: string;
    itemsSummary: string;
  }>;
  totalRoomServiceETB: number;
  advanceDepositETB: number;
  netTotalPayableETB: number;
}

/**
 * Get or initialize hotel lodging settings (e.g. hasRooms toggle and hold timer)
 */
export async function getHotelSettings(organizationId: string): Promise<HotelSettings> {
  const db = await getDb();
  const query = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const doc = await db.collection("hotel_settings").findOne(query);
  if (!doc) {
    return {
      organizationId,
      hasRooms: false,
      holdMinutes: 15,
      defaultCheckInTime: "14:00",
      defaultCheckOutTime: "11:00",
      updatedAt: new Date(),
    };
  }

  return {
    organizationId: String(doc.organizationId),
    hasRooms: Boolean(doc.hasRooms),
    hotelName: doc.hotelName,
    holdMinutes: Number(doc.holdMinutes) || 15,
    telebirrMerchantNumber: doc.telebirrMerchantNumber,
    cbeAccountNumber: doc.cbeAccountNumber,
    defaultCheckInTime: doc.defaultCheckInTime || "14:00",
    defaultCheckOutTime: doc.defaultCheckOutTime || "11:00",
    updatedAt: new Date(doc.updatedAt || Date.now()),
  };
}

/**
 * Update hotel lodging settings (Owner toggle and hold minutes)
 */
export async function updateHotelSettings(
  organizationId: string,
  data: {
    hasRooms: boolean;
    hotelName?: string;
    holdMinutes?: number;
    telebirrMerchantNumber?: string;
    cbeAccountNumber?: string;
  }
): Promise<HotelSettings> {
  const db = await getDb();
  const now = new Date();

  await db.collection("hotel_settings").updateOne(
    { organizationId },
    {
      $set: {
        organizationId,
        hasRooms: Boolean(data.hasRooms),
        ...(data.hotelName !== undefined ? { hotelName: data.hotelName } : {}),
        ...(data.holdMinutes !== undefined ? { holdMinutes: Math.max(1, Number(data.holdMinutes)) } : {}),
        ...(data.telebirrMerchantNumber !== undefined ? { telebirrMerchantNumber: data.telebirrMerchantNumber.trim() } : {}),
        ...(data.cbeAccountNumber !== undefined ? { cbeAccountNumber: data.cbeAccountNumber.trim() } : {}),
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  return getHotelSettings(organizationId);
}

/**
 * Automatically release expired holds back to AVAILABLE status
 */
export async function releaseExpiredHolds(organizationId: string): Promise<number> {
  const db = await getDb();
  const now = new Date();

  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const expired = await db
    .collection("room_holds")
    .find({
      ...orgFilter,
      status: "HELD",
      expiresAt: { $lte: now },
    })
    .toArray();

  if (expired.length === 0) return 0;

  for (const h of expired) {
    await db.collection("room_holds").updateOne(
      { id: h.id },
      { $set: { status: "EXPIRED", expiredAt: now } }
    );

    // Reset room status if still marked RESERVED and no active guest checked in
    await db.collection("hotel_rooms").updateOne(
      { id: h.roomId, status: "RESERVED", currentStay: null },
      { $set: { status: "AVAILABLE", updatedAt: now } }
    );
  }

  return expired.length;
}

/**
 * Check if two ISO date strings (YYYY-MM-DD) overlap as [checkIn, checkOut) intervals.
 * In hospitality standard logic, departure day does not conflict with arrival day.
 */
export function doDateRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA < endB && endA > startB;
}

/**
 * Determine if a specific room is available for a requested [checkInDate, expectedCheckOutDate).
 */
export async function isRoomAvailableForDates(
  organizationId: string,
  roomId: string,
  checkInDate: string,
  expectedCheckOutDate: string,
  excludeHoldId?: string
): Promise<{ available: boolean; conflictReason?: string; conflictingBooking?: any }> {
  const room = await getHotelRoomById(organizationId, roomId);
  if (!room) return { available: false, conflictReason: "Room not found" };

  if (room.status === "MAINTENANCE") {
    return { available: false, conflictReason: "Room is currently under maintenance" };
  }

  const db = await getDb();
  const now = new Date();

  // 1. Check in-house active stay (if physically checked in today)
  if (room.currentStay && room.currentStay.status === "CHECKED_IN") {
    const stay = room.currentStay;
    if (doDateRangesOverlap(checkInDate, expectedCheckOutDate, stay.checkInDate, stay.expectedCheckOutDate)) {
      return {
        available: false,
        conflictReason: `Occupied by in-house guest (${stay.checkInDate} to ${stay.expectedCheckOutDate})`,
        conflictingBooking: stay,
      };
    }
  }

  // 2. Check active 15-minute unexpired online holds
  const holdQuery: any = {
    roomId: room.id,
    status: "HELD",
    expiresAt: { $gt: now },
  };
  if (excludeHoldId) {
    holdQuery.id = { $ne: excludeHoldId };
  }
  const activeHolds = await db.collection("room_holds").find(holdQuery).toArray();
  for (const h of activeHolds) {
    if (doDateRangesOverlap(checkInDate, expectedCheckOutDate, h.checkInDate, h.expectedCheckOutDate)) {
      return {
        available: false,
        conflictReason: `Temporarily held for another guest (${h.checkInDate} to ${h.expectedCheckOutDate})`,
        conflictingBooking: h,
      };
    }
  }

  // 3. Check confirmed bookings (paid or guaranteed)
  const confirmedBookings = await db
    .collection("room_bookings")
    .find({
      roomId: room.id,
      status: { $in: ["CONFIRMED", "CHECKED_IN"] },
    })
    .toArray();

  for (const b of confirmedBookings) {
    if (doDateRangesOverlap(checkInDate, expectedCheckOutDate, b.checkInDate, b.expectedCheckOutDate)) {
      return {
        available: false,
        conflictReason: `Already booked from ${b.checkInDate} to ${b.expectedCheckOutDate}`,
        conflictingBooking: b,
      };
    }
  }

  return { available: true };
}

/**
 * Get all rooms for an organization (with hold releases verified and date availability calculated)
 */
export async function getHotelRooms(
  organizationId: string,
  filter?: { checkInDate?: string; checkOutDate?: string }
): Promise<HotelRoom[]> {
  await releaseExpiredHolds(organizationId);

  const db = await getDb();
  const now = new Date();
  const todayStr = getInternationalTodayDateStr();

  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  // 1. Automatic PMS Reconciliation:
  // Decouple future reservations from physical room status today.
  // If a room was flagged OCCUPIED but stay starts in the future, decouple so today's room is AVAILABLE.
  await Promise.all([
    db.collection("hotel_rooms").updateMany(
      {
        ...orgFilter,
        "currentStay.checkInDate": { $gt: todayStr },
      },
      {
        $set: {
          status: "AVAILABLE",
          currentStay: null,
          updatedAt: now,
        },
      }
    ),
    db.collection("room_bookings").updateMany(
      {
        ...orgFilter,
        checkInDate: { $gt: todayStr },
        status: "CHECKED_IN",
      },
      {
        $set: {
          status: "CONFIRMED",
          updatedAt: now,
        },
      }
    ),
  ]);

  // 2. Fetch all room documents
  const docs = await db.collection("hotel_rooms").find(orgFilter).sort({ floor: 1, roomNumber: 1 }).toArray();

  // 3. Fetch all active upcoming bookings & holds for this property
  const [upcomingBookings, activeHolds] = await Promise.all([
    db
      .collection("room_bookings")
      .find({
        ...orgFilter,
        status: { $in: ["CONFIRMED", "CHECKED_IN"] },
        expectedCheckOutDate: { $gte: todayStr },
      })
      .toArray(),
    db
      .collection("room_holds")
      .find({
        ...orgFilter,
        status: "HELD",
        expiresAt: { $gt: now },
      })
      .toArray(),
  ]);

  return docs.map((doc: any) => {
    const roomId = String(doc.id || doc._id);

    // Map upcoming reservations for this room
    const roomBookings = upcomingBookings.filter((b: any) => b.roomId === roomId || b.roomNumber === doc.roomNumber);
    const roomHolds = activeHolds.filter((h: any) => h.roomId === roomId || h.roomNumber === doc.roomNumber);

    const upcomingReservations: UpcomingReservationSummary[] = [
      ...roomBookings.map((b: any) => ({
        id: String(b.id || b._id),
        guestName: b.guestName || "Reserved Guest",
        guestPhone: b.guestPhone,
        faydaId: b.faydaId,
        checkInDate: b.checkInDate,
        expectedCheckOutDate: b.expectedCheckOutDate,
        status: b.status,
        paymentMethod: b.paymentMethod,
      })),
      ...roomHolds.map((h: any) => ({
        id: String(h.id || h._id),
        guestName: h.guestName || "Pending Guest",
        guestPhone: h.guestPhone,
        faydaId: h.faydaId,
        checkInDate: h.checkInDate,
        expectedCheckOutDate: h.expectedCheckOutDate,
        status: "HELD",
      })),
    ].sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));

    // Calculate date availability if requested
    let isAvailableForDates = doc.status !== "MAINTENANCE";
    let conflictReason: string | undefined = undefined;

    if (filter?.checkInDate && filter?.checkOutDate) {
      const checkIn = filter.checkInDate;
      const checkOut = filter.checkOutDate;

      // Check against current physical stay if active today
      if (doc.currentStay && doc.currentStay.status === "CHECKED_IN") {
        if (doDateRangesOverlap(checkIn, checkOut, doc.currentStay.checkInDate, doc.currentStay.expectedCheckOutDate)) {
          isAvailableForDates = false;
          conflictReason = `Occupied until ${doc.currentStay.expectedCheckOutDate}`;
        }
      }

      // Check against upcoming bookings
      if (isAvailableForDates) {
        for (const b of roomBookings) {
          if (doDateRangesOverlap(checkIn, checkOut, b.checkInDate, b.expectedCheckOutDate)) {
            isAvailableForDates = false;
            conflictReason = `Booked from ${b.checkInDate} to ${b.expectedCheckOutDate}`;
            break;
          }
        }
      }

      // Check against active holds
      if (isAvailableForDates) {
        for (const h of roomHolds) {
          if (doDateRangesOverlap(checkIn, checkOut, h.checkInDate, h.expectedCheckOutDate)) {
            isAvailableForDates = false;
            conflictReason = `Held until payment (${h.checkInDate} to ${h.expectedCheckOutDate})`;
            break;
          }
        }
      }
    }

    return {
      id: roomId,
      organizationId: String(doc.organizationId),
      roomNumber: String(doc.roomNumber),
      floor: Number(doc.floor) || 1,
      type: (doc.type || "STANDARD") as RoomType,
      pricePerNightETB: Number(doc.pricePerNightETB) || 0,
      capacity: Number(doc.capacity) || 2,
      status: (doc.status || "AVAILABLE") as RoomStatus,
      currentStay: doc.currentStay || null,
      upcomingReservations,
      isAvailableForDates,
      conflictReason,
      amenities: doc.amenities || [],
      images: doc.images || [],
      descriptionEn: doc.descriptionEn || "",
      descriptionAm: doc.descriptionAm || "",
      featured: Boolean(doc.featured),
      createdAt: new Date(doc.createdAt || Date.now()),
      updatedAt: new Date(doc.updatedAt || Date.now()),
    };
  });
}

/**
 * Get single hotel room by ID
 */
export async function getHotelRoomById(organizationId: string, roomId: string): Promise<HotelRoom | null> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      {
        $or: [
          { id: roomId },
          { _id: roomId as any },
          ...(ObjectId.isValid(roomId) ? [{ _id: new ObjectId(roomId) }] : []),
          { roomNumber: roomId },
        ],
      },
    ],
  };

  const doc = await db.collection("hotel_rooms").findOne(query);
  if (!doc) return null;

  return {
    id: String(doc.id || doc._id),
    organizationId: String(doc.organizationId),
    roomNumber: String(doc.roomNumber),
    floor: Number(doc.floor) || 1,
    type: (doc.type || "STANDARD") as RoomType,
    pricePerNightETB: Number(doc.pricePerNightETB) || 0,
    capacity: Number(doc.capacity) || 2,
    status: (doc.status || "AVAILABLE") as RoomStatus,
    currentStay: doc.currentStay || null,
    amenities: doc.amenities || [],
    images: doc.images || [],
    descriptionEn: doc.descriptionEn || "",
    descriptionAm: doc.descriptionAm || "",
    featured: Boolean(doc.featured),
    createdAt: new Date(doc.createdAt || Date.now()),
    updatedAt: new Date(doc.updatedAt || Date.now()),
  };
}

/**
 * Create a new hotel room
 */
export async function createHotelRoom(
  organizationId: string,
  data: {
    roomNumber: string;
    floor: number;
    type: RoomType;
    pricePerNightETB: number;
    capacity?: number;
    amenities?: string[];
    images?: string[];
    descriptionEn?: string;
    descriptionAm?: string;
    featured?: boolean;
  }
): Promise<HotelRoom> {
  const db = await getDb();
  const now = new Date();
  const id = "rm_" + randomUUID();

  const doc: any = {
    _id: id,
    id,
    organizationId,
    roomNumber: data.roomNumber.trim(),
    floor: Number(data.floor) || 1,
    type: data.type || "STANDARD",
    pricePerNightETB: Number(data.pricePerNightETB) || 0,
    capacity: Number(data.capacity) || 2,
    status: "AVAILABLE",
    currentStay: null,
    amenities: data.amenities || [],
    images: data.images || [],
    descriptionEn: data.descriptionEn?.trim() || "",
    descriptionAm: data.descriptionAm?.trim() || "",
    featured: Boolean(data.featured),
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("hotel_rooms").insertOne(doc);

  return {
    id,
    organizationId,
    roomNumber: doc.roomNumber,
    floor: doc.floor,
    type: doc.type,
    pricePerNightETB: doc.pricePerNightETB,
    capacity: doc.capacity,
    status: doc.status,
    currentStay: null,
    amenities: doc.amenities,
    images: doc.images,
    descriptionEn: doc.descriptionEn,
    descriptionAm: doc.descriptionAm,
    featured: doc.featured,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Update hotel room details
 */
export async function updateHotelRoom(
  organizationId: string,
  roomId: string,
  data: Partial<Pick<HotelRoom, "roomNumber" | "floor" | "type" | "pricePerNightETB" | "capacity" | "amenities" | "images" | "descriptionEn" | "descriptionAm" | "featured">>
): Promise<HotelRoom | null> {
  const db = await getDb();
  const now = new Date();

  const updateFields: any = { updatedAt: now };
  if (data.roomNumber !== undefined) updateFields.roomNumber = data.roomNumber.trim();
  if (data.floor !== undefined) updateFields.floor = Number(data.floor);
  if (data.type !== undefined) updateFields.type = data.type;
  if (data.pricePerNightETB !== undefined) updateFields.pricePerNightETB = Number(data.pricePerNightETB);
  if (data.capacity !== undefined) updateFields.capacity = Number(data.capacity);
  if (data.amenities !== undefined) updateFields.amenities = data.amenities;
  if (data.images !== undefined) updateFields.images = data.images;
  if (data.descriptionEn !== undefined) updateFields.descriptionEn = data.descriptionEn.trim();
  if (data.descriptionAm !== undefined) updateFields.descriptionAm = data.descriptionAm.trim();
  if (data.featured !== undefined) updateFields.featured = Boolean(data.featured);

  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      {
        $or: [
          { id: roomId },
          { _id: roomId as any },
          ...(ObjectId.isValid(roomId) ? [{ _id: new ObjectId(roomId) }] : []),
          { roomNumber: roomId },
        ],
      },
    ],
  };

  await db.collection("hotel_rooms").updateOne(query, { $set: updateFields });
  return getHotelRoomById(organizationId, roomId);
}

/**
 * Delete a hotel room
 */
export async function deleteHotelRoom(organizationId: string, roomId: string): Promise<boolean> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      {
        $or: [
          { id: roomId },
          { _id: roomId as any },
          ...(ObjectId.isValid(roomId) ? [{ _id: new ObjectId(roomId) }] : []),
          { roomNumber: roomId },
        ],
      },
    ],
  };

  const res = await db.collection("hotel_rooms").deleteOne(query);
  return res.deletedCount > 0;
}

/**
 * Check In Guest to Room with Phone and Fayda ID
 */
export async function checkInGuest(
  organizationId: string,
  roomId: string,
  data: {
    guestName: string;
    guestPhone: string;
    faydaId: string;
    checkInDate: string;
    expectedCheckOutDate: string;
    nightlyRateETB?: number;
    advanceDepositETB?: number;
    numberOfGuests?: number;
    notes?: string;
    checkedInBy?: string;
  }
): Promise<{ success: boolean; room?: HotelRoom; stay?: ActiveGuestStay; error?: string }> {
  const room = await getHotelRoomById(organizationId, roomId);
  if (!room) return { success: false, error: "Room not found" };

  if (room.status === "OCCUPIED" && room.currentStay) {
    return { success: false, error: `Room ${room.roomNumber} is currently occupied by another in-house guest (${room.currentStay.guestName})` };
  }

  const checkInTargetDate = data.checkInDate || getInternationalTodayDateStr();
  const checkOutTargetDate = data.expectedCheckOutDate || getInternationalTomorrowDateStr();

  const availability = await isRoomAvailableForDates(
    organizationId,
    room.id,
    checkInTargetDate,
    checkOutTargetDate
  );
  if (!availability.available) {
    return {
      success: false,
      error: `Room ${room.roomNumber} cannot be checked in for these dates: ${availability.conflictReason}`,
    };
  }

  const now = new Date();
  const stayId = "stay_" + randomUUID();
  const checkInTime = toEthiopianTime(now).western24h;

  const activeStay: ActiveGuestStay = {
    id: stayId,
    guestName: data.guestName.trim(),
    guestPhone: data.guestPhone.trim(),
    faydaId: data.faydaId.trim().toUpperCase(),
    checkInDate: data.checkInDate || getInternationalTodayDateStr(),
    checkInTime,
    expectedCheckOutDate: data.expectedCheckOutDate || getInternationalTomorrowDateStr(),
    numberOfGuests: Number(data.numberOfGuests) || 1,
    nightlyRateETB: data.nightlyRateETB !== undefined ? Number(data.nightlyRateETB) : room.pricePerNightETB,
    advanceDepositETB: Number(data.advanceDepositETB) || 0,
    notes: data.notes?.trim() || "",
    checkedInBy: data.checkedInBy || "Front Desk",
    status: "CHECKED_IN",
    createdAt: now,
  };

  const db = await getDb();

  // 1. Update room status to OCCUPIED and store currentStay
  await db.collection("hotel_rooms").updateOne(
    { id: room.id },
    {
      $set: {
        status: "OCCUPIED",
        currentStay: activeStay,
        updatedAt: now,
      },
    }
  );

  // 2. Insert into room bookings historical ledger
  await db.collection("room_bookings").insertOne({
    _id: stayId as any,
    organizationId,
    roomId: room.id,
    roomNumber: room.roomNumber,
    ...activeStay,
  });

  const updatedRoom = await getHotelRoomById(organizationId, roomId);
  return { success: true, room: updatedRoom || undefined, stay: activeStay };
}

/**
 * Calculate live Folio statement (Accommodation + Room Service F&B orders)
 */
export async function getRoomFolio(organizationId: string, roomId: string): Promise<RoomFolioSummary | null> {
  const room = await getHotelRoomById(organizationId, roomId);
  if (!room || !room.currentStay) return null;

  const stay = room.currentStay;

  // Calculate nights stayed
  const inDate = new Date(stay.checkInDate);
  const today = new Date();
  const diffTime = Math.max(0, today.getTime() - inDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  const nightsStayed = Math.max(1, diffDays);

  const accommodationChargesETB = nightsStayed * (stay.nightlyRateETB || room.pricePerNightETB);

  // Find room service orders associated with this room since check-in
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const orders = await db
    .collection("orders")
    .find({
      ...orgFilter,
      roomNumber: room.roomNumber,
      createdAt: { $gte: new Date(stay.createdAt) },
    })
    .sort({ createdAt: -1 })
    .toArray();

  let totalRoomServiceETB = 0;
  const roomServiceOrders = orders.map((o: any) => {
    const total = Number(o.totalETB) || 0;
    totalRoomServiceETB += total;
    const itemsSummary = (o.items || []).map((i: any) => `${i.quantity}x ${i.nameEn}`).join(", ");
    return {
      orderId: String(o.id || o._id),
      orderNumber: Number(o.orderNumber) || 0,
      totalETB: total,
      itemsCount: (o.items || []).length,
      createdAt: new Date(o.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      itemsSummary,
    };
  });

  const advanceDepositETB = Number(stay.advanceDepositETB) || 0;
  const netTotalPayableETB = Math.max(0, accommodationChargesETB + totalRoomServiceETB - advanceDepositETB);

  return {
    room,
    stay,
    nightsStayed,
    accommodationChargesETB,
    roomServiceOrders,
    totalRoomServiceETB,
    advanceDepositETB,
    netTotalPayableETB,
  };
}

/**
 * Check Out Guest, settle payment, archive booking, and transition room to CLEANING
 */
export async function checkOutGuest(
  organizationId: string,
  roomId: string,
  data: {
    paymentMethod: "CASH" | "TELEBIRR" | "CBE_BIRR" | "CARD";
    totalSettledETB: number;
    notes?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  const room = await getHotelRoomById(organizationId, roomId);
  if (!room) return { success: false, error: "Room not found" };
  if (!room.currentStay) return { success: false, error: "Room has no active checked-in guest" };

  const now = new Date();
  const actualCheckOutDate = getInternationalTodayDateStr();
  const stayId = room.currentStay.id;

  const db = await getDb();

  // 1. Update historical booking record
  await db.collection("room_bookings").updateOne(
    { id: stayId },
    {
      $set: {
        status: "CHECKED_OUT",
        actualCheckOutDate,
        paymentMethod: data.paymentMethod,
        totalSettledETB: Number(data.totalSettledETB) || 0,
        checkoutNotes: data.notes?.trim() || "",
        checkedOutAt: now,
      },
    }
  );

  // 2. Transition room status to CLEANING and clear currentStay
  await db.collection("hotel_rooms").updateOne(
    { id: room.id },
    {
      $set: {
        status: "CLEANING",
        currentStay: null,
        updatedAt: now,
      },
    }
  );

  return { success: true };
}

/**
 * Update room status (e.g. Housekeeping marking CLEANING -> AVAILABLE)
 */
export async function updateRoomStatus(
  organizationId: string,
  roomId: string,
  status: RoomStatus
): Promise<boolean> {
  const db = await getDb();
  const now = new Date();

  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      {
        $or: [
          { id: roomId },
          { _id: roomId as any },
          ...(ObjectId.isValid(roomId) ? [{ _id: new ObjectId(roomId) }] : []),
          { roomNumber: roomId },
        ],
      },
    ],
  };

  const res = await db.collection("hotel_rooms").updateOne(
    query,
    {
      $set: {
        status,
        updatedAt: now,
      },
    }
  );

  return res.modifiedCount > 0;
}

/**
 * Create a temporary online room hold (e.g. 15 min countdown set by admin)
 */
export async function createRoomHold(
  organizationId: string,
  roomId: string,
  data: {
    guestName: string;
    guestPhone: string;
    faydaId: string;
    checkInDate: string;
    expectedCheckOutDate: string;
    numberOfGuests?: number;
  }
): Promise<{ success: boolean; hold?: RoomHold; error?: string }> {
  // First release any expired holds
  await releaseExpiredHolds(organizationId);

  const room = await getHotelRoomById(organizationId, roomId);
  if (!room) return { success: false, error: "Room not found" };

  // Check if room is available for the requested date interval
  const availability = await isRoomAvailableForDates(
    organizationId,
    room.id,
    data.checkInDate,
    data.expectedCheckOutDate
  );

  if (!availability.available) {
    return {
      success: false,
      error: `Room ${room.roomNumber} is ${availability.conflictReason?.toLowerCase() || "unavailable for the selected dates"}.`,
    };
  }

  const settings = await getHotelSettings(organizationId);
  const holdMinutes = settings.holdMinutes || 15;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + holdMinutes * 60 * 1000);
  const id = "hold_" + randomUUID();

  // Calculate nights
  const dIn = new Date(data.checkInDate);
  const dOut = new Date(data.expectedCheckOutDate);
  const diffTime = Math.max(0, dOut.getTime() - dIn.getTime());
  const nights = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  const totalPriceETB = nights * room.pricePerNightETB;

  const hold: RoomHold = {
    id,
    organizationId,
    roomId: room.id,
    roomNumber: room.roomNumber,
    guestName: data.guestName.trim(),
    guestPhone: data.guestPhone.trim(),
    faydaId: data.faydaId.trim().toUpperCase(),
    checkInDate: data.checkInDate,
    expectedCheckOutDate: data.expectedCheckOutDate,
    numberOfGuests: Number(data.numberOfGuests) || 1,
    totalPriceETB,
    holdMinutes,
    expiresAt,
    status: "HELD",
    createdAt: now,
  };

  const db = await getDb();
  await db.collection("room_holds").insertOne({ _id: id as any, ...hold });

  // Only temporarily mark room as RESERVED if the hold starts TODAY
  const todayStr = getInternationalTodayDateStr();
  if (data.checkInDate <= todayStr && data.expectedCheckOutDate > todayStr) {
    await db.collection("hotel_rooms").updateOne(
      { id: room.id },
      { $set: { status: "RESERVED", updatedAt: now } }
    );
  }

  return { success: true, hold };
}

/**
 * Retrieve a specific room hold and calculate seconds remaining
 */
export async function getRoomHoldById(
  holdId: string
): Promise<{ hold: RoomHold | null; secondsRemaining: number; isExpired: boolean }> {
  const db = await getDb();
  const doc = await db.collection("room_holds").findOne({
    $or: [
      { id: holdId },
      { _id: holdId as any },
      ...(ObjectId.isValid(holdId) ? [{ _id: new ObjectId(holdId) }] : []),
    ],
  });
  if (!doc) return { hold: null, secondsRemaining: 0, isExpired: true };

  const now = new Date();
  const expiresAt = new Date(doc.expiresAt);
  const secondsRemaining = Math.max(0, Math.floor((expiresAt.getTime() - now.getTime()) / 1000));
  const isExpired = secondsRemaining <= 0 || doc.status === "EXPIRED";

  if (isExpired && doc.status === "HELD") {
    await db.collection("room_holds").updateOne(
      {
        $or: [
          { id: holdId },
          { _id: holdId as any },
          ...(ObjectId.isValid(holdId) ? [{ _id: new ObjectId(holdId) }] : []),
        ],
      },
      { $set: { status: "EXPIRED" } }
    );
    await db.collection("hotel_rooms").updateOne(
      {
        $or: [
          { id: doc.roomId },
          { _id: doc.roomId as any },
          { roomNumber: doc.roomNumber },
        ],
        status: "RESERVED",
        currentStay: null,
      },
      { $set: { status: "AVAILABLE", updatedAt: now } }
    );
  }

  const hold: RoomHold = {
    id: doc.id,
    organizationId: doc.organizationId,
    roomId: doc.roomId,
    roomNumber: doc.roomNumber,
    guestName: doc.guestName,
    guestPhone: doc.guestPhone,
    faydaId: doc.faydaId,
    checkInDate: doc.checkInDate,
    expectedCheckOutDate: doc.expectedCheckOutDate,
    numberOfGuests: doc.numberOfGuests,
    totalPriceETB: doc.totalPriceETB,
    holdMinutes: doc.holdMinutes,
    expiresAt: new Date(doc.expiresAt),
    status: isExpired && doc.status === "HELD" ? "EXPIRED" : doc.status,
    paymentDetails: doc.paymentDetails,
    createdAt: new Date(doc.createdAt),
  };

  return { hold, secondsRemaining, isExpired };
}

/**
 * Confirm guest payment for a held room and finalize booking
 */
export async function confirmRoomHoldPayment(
  holdId: string,
  paymentData: {
    method: "TELEBIRR" | "CBE_BIRR" | "CARD" | "CHAPA" | "CASH";
    txRef?: string;
  }
): Promise<{ success: boolean; bookingId?: string; error?: string }> {
  const { hold, isExpired } = await getRoomHoldById(holdId);
  if (!hold) return { success: false, error: "Reservation hold not found" };
  if (isExpired) return { success: false, error: "Reservation hold has expired. Please select the room again." };
  if (hold.status === "CONFIRMED_PAID") {
    return { success: true, bookingId: hold.id };
  }

  const now = new Date();
  const db = await getDb();

  // 1. Update hold status
  await db.collection("room_holds").updateOne(
    {
      $or: [
        { id: hold.id },
        { _id: hold.id as any },
        ...(ObjectId.isValid(hold.id) ? [{ _id: new ObjectId(hold.id) }] : []),
      ],
    },
    {
      $set: {
        status: "CONFIRMED_PAID",
        paymentDetails: {
          method: paymentData.method,
          txRef: paymentData.txRef?.trim() || `TX-${Date.now().toString().slice(-6)}`,
          paidAt: now,
        },
        confirmedAt: now,
      },
    }
  );

  const todayStr = getInternationalTodayDateStr();
  const isStayActiveToday = hold.checkInDate <= todayStr && hold.expectedCheckOutDate > todayStr;

  // 2. Formulate active stay / confirmed booking
  const checkInTime = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  const activeStay: ActiveGuestStay = {
    id: hold.id,
    guestName: hold.guestName,
    guestPhone: hold.guestPhone,
    faydaId: hold.faydaId,
    checkInDate: hold.checkInDate,
    checkInTime,
    expectedCheckOutDate: hold.expectedCheckOutDate,
    numberOfGuests: hold.numberOfGuests,
    nightlyRateETB: hold.totalPriceETB,
    advanceDepositETB: hold.totalPriceETB,
    notes: `Online Direct Booking (Paid via ${paymentData.method})`,
    checkedInBy: "Online Self-Service",
    status: "CHECKED_IN",
    paymentMethod: paymentData.method,
    totalSettledETB: hold.totalPriceETB,
    createdAt: now,
  };

  // 3. Mark room as OCCUPIED ONLY if the guest's stay is active today!
  // If the reservation is in the future (e.g. Sep 13), the room stays AVAILABLE today!
  if (isStayActiveToday) {
    await db.collection("hotel_rooms").updateOne(
      {
        $or: [
          { id: hold.roomId },
          { _id: hold.roomId as any },
          { roomNumber: hold.roomNumber },
        ],
      },
      {
        $set: {
          status: "OCCUPIED",
          currentStay: activeStay,
          updatedAt: now,
        },
      }
    );
  } else {
    // For future dates: Keep the physical room AVAILABLE for today!
    await db.collection("hotel_rooms").updateOne(
      {
        $or: [
          { id: hold.roomId },
          { _id: hold.roomId as any },
          { roomNumber: hold.roomNumber },
        ],
        currentStay: null,
      },
      {
        $set: {
          status: "AVAILABLE",
          updatedAt: now,
        },
      }
    );
  }

  // 4. Save to room_bookings ledger (CONFIRMED for future, CHECKED_IN if today)
  await db.collection("room_bookings").updateOne(
    { _id: hold.id as any },
    {
      $set: {
        ...activeStay,
        _id: hold.id as any,
        id: hold.id,
        organizationId: hold.organizationId,
        roomId: hold.roomId,
        roomNumber: hold.roomNumber,
        status: isStayActiveToday ? "CHECKED_IN" : "CONFIRMED",
      },
    },
    { upsert: true }
  );

  return { success: true, bookingId: hold.id };
}

/**
 * Retrieve all historical and upcoming room bookings for an organization
 */
export async function getRoomBookings(
  organizationId: string,
  options?: { status?: string; checkInDate?: string; roomId?: string }
): Promise<any[]> {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const query: any = { ...orgFilter };
  if (options?.status) query.status = options.status;
  if (options?.roomId) query.roomId = options.roomId;
  if (options?.checkInDate) query.checkInDate = options.checkInDate;

  const bookings = await db
    .collection("room_bookings")
    .find(query)
    .sort({ checkInDate: -1, createdAt: -1 })
    .toArray();

  return bookings.map((b: any) => ({
    id: String(b.id || b._id),
    organizationId: String(b.organizationId),
    roomId: String(b.roomId),
    roomNumber: String(b.roomNumber),
    guestName: b.guestName,
    guestPhone: b.guestPhone,
    faydaId: b.faydaId,
    checkInDate: b.checkInDate,
    checkInTime: b.checkInTime,
    expectedCheckOutDate: b.expectedCheckOutDate,
    actualCheckOutDate: b.actualCheckOutDate,
    numberOfGuests: Number(b.numberOfGuests) || 1,
    nightlyRateETB: Number(b.nightlyRateETB) || 0,
    advanceDepositETB: Number(b.advanceDepositETB) || 0,
    notes: b.notes || "",
    status: b.status,
    paymentMethod: b.paymentMethod,
    totalSettledETB: Number(b.totalSettledETB) || 0,
    createdAt: b.createdAt,
  }));
}
