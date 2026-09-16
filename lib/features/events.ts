import { getDb } from "@/lib/mongodb";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";

export * from "./event-types";
import {
  EventStatus,
  RsvpStatus,
  EventItem,
  EventRsvp,
  CreateEventInput,
  SubmitRsvpInput,
  EVENT_POSTER_PRESETS,
  slugifyTitle,
} from "./event-types";


/**
 * Creates an Event in MongoDB
 */
export async function createEvent(input: CreateEventInput): Promise<EventItem> {
  const db = await getDb();
  const col = db.collection<EventItem>("events");

  const id = randomUUID();

  // Create clean hotel-branded slug: e.g. "skylight-hotel-ethio-jazz-night"
  const orgPrefix = slugifyTitle(input.organizationSlug || "");
  const titleSlug = slugifyTitle(input.title) || "event";

  let baseSlug = orgPrefix && !titleSlug.startsWith(orgPrefix)
    ? `${orgPrefix}-${titleSlug}`
    : titleSlug;

  if (!baseSlug) baseSlug = "cafe-event";

  // Ensure slug uniqueness (in case the same hotel creates two events with the same name)
  let finalSlug = baseSlug;
  let counter = 2;
  while (await col.findOne({ slug: finalSlug })) {
    finalSlug = `${baseSlug}-${counter++}`;
  }

  const now = new Date();
  const startDate = new Date(input.startDate);
  const endDate = input.endDate ? new Date(input.endDate) : undefined;

  const eventDoc: EventItem = {
    id,
    organizationId: input.organizationId,
    organizationSlug: input.organizationSlug.toLowerCase(),
    title: input.title.trim(),
    titleAm: input.titleAm?.trim(),
    slug: finalSlug,
    description: input.description.trim(),
    descriptionAm: input.descriptionAm?.trim(),
    posterUrl: input.posterUrl.trim() || EVENT_POSTER_PRESETS[0].posterUrl,
    category: input.category || "LIVE_MUSIC",
    startDate,
    endDate,
    location: input.location.trim(),
    capacity: input.capacity && input.capacity > 0 ? input.capacity : undefined,
    currentRsvpCount: 0,
    priceETB: input.priceETB && input.priceETB > 0 ? input.priceETB : 0,
    isCoverChargePaidAtDoor: Boolean(input.isCoverChargePaidAtDoor),
    dressCode: input.dressCode?.trim(),
    status: input.status || "PUBLISHED",
    organizerContact: input.organizerContact,
    createdAt: now,
    updatedAt: now,
  };

  await col.insertOne(eventDoc as any);
  return eventDoc;
}

/**
 * Updates an Event in MongoDB
 */
export async function updateEvent(
  id: string,
  orgId: string,
  updates: Partial<EventItem>
): Promise<EventItem | null> {
  const db = await getDb();
  const col = db.collection<EventItem>("events");

  const filter: any = {
    $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])],
    $and: [
      {
        $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : [])],
      },
    ],
  };

  const cleanUpdates: any = {
    ...updates,
    updatedAt: new Date(),
  };
  delete cleanUpdates.id;
  delete cleanUpdates._id;
  delete cleanUpdates.organizationId;
  delete cleanUpdates.slug; // Keep slug stable

  if (cleanUpdates.startDate) cleanUpdates.startDate = new Date(cleanUpdates.startDate);
  if (cleanUpdates.endDate) cleanUpdates.endDate = new Date(cleanUpdates.endDate);

  await col.updateOne(filter, { $set: cleanUpdates });

  return col.findOne(filter);
}

/**
 * Deletes an Event
 */
export async function deleteEvent(id: string, orgId: string): Promise<boolean> {
  const db = await getDb();
  const col = db.collection<EventItem>("events");

  const filter: any = {
    $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])],
    $and: [
      {
        $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : [])],
      },
    ],
  };

  const res = await col.deleteOne(filter);
  return res.deletedCount > 0;
}

/**
 * Retrieves all events for an organization
 */
export async function getOrganizationEvents(orgId: string): Promise<EventItem[]> {
  const db = await getDb();
  const col = db.collection<EventItem>("events");

  const filter: any = {
    $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : [])],
  };

  return col.find(filter).sort({ startDate: 1 }).toArray();
}

/**
 * Retrieves public event details by slug
 */
export async function getPublicEventBySlug(
  slug: string
): Promise<{ event: EventItem | null; restaurantName?: string; spotsRemaining?: number }> {
  if (!slug || typeof slug !== "string") {
    return { event: null };
  }

  try {
    const db = await getDb();
    const col = db.collection<EventItem>("events");

    const cleanSlug = decodeURIComponent(slug).trim().toLowerCase();
    const rawSlug = slug.trim().toLowerCase();

    const event = await col.findOne({
      $or: [
        { slug: cleanSlug },
        { slug: rawSlug },
      ],
    });
    if (!event) return { event: null };

    // Fetch restaurant details
    let restaurantName = "Café & Restaurant";
    try {
      const org = await db.collection("organization").findOne({
        $or: [
          { slug: event.organizationSlug },
          { id: event.organizationId },
          ...(event.organizationId && ObjectId.isValid(event.organizationId)
            ? [{ _id: new ObjectId(event.organizationId) }]
            : []),
        ],
      });
      if (org?.name) {
        restaurantName = org.name;
      }
    } catch (orgErr) {
      console.error("Error fetching organization for event:", orgErr);
    }

    const spotsRemaining =
      event.capacity && event.capacity > 0
        ? Math.max(0, event.capacity - (event.currentRsvpCount || 0))
        : undefined;

    return {
      event,
      restaurantName,
      spotsRemaining,
    };
  } catch (err) {
    console.error("Error in getPublicEventBySlug:", err);
    return { event: null };
  }
}

/**
 * Generates an easy-to-read ticket confirmation code (e.g., RSVP-8F29K)
 */
function generateConfirmationCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "RSVP-";
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Submits a guest RSVP with capacity checks and creates a confirmation pass
 */
export async function submitEventRsvp(
  input: SubmitRsvpInput
): Promise<{ success: boolean; rsvp?: EventRsvp; error?: string }> {
  try {
    const db = await getDb();
    const eventCol = db.collection<EventItem>("events");
    const rsvpCol = db.collection<EventRsvp>("event_rsvps");

    // 1. Verify Event exists and is published
    const event = await eventCol.findOne({
      slug: input.eventSlug.toLowerCase(),
      status: "PUBLISHED",
    });

    if (!event) {
      return { success: false, error: "Event not found or RSVP registrations are closed." };
    }

    // 2. Capacity Check
    const partySize = Math.max(1, Math.min(20, Math.round(Number(input.partySize) || 1)));
    if (event.capacity && event.capacity > 0) {
      const remaining = event.capacity - (event.currentRsvpCount || 0);
      if (partySize > remaining) {
        return {
          success: false,
          error: remaining <= 0
            ? "This event is completely sold out! No spots remaining."
            : `Only ${remaining} spot${remaining === 1 ? "" : "s"} remaining for this event.`,
        };
      }
    }

    // 3. Create RSVP document
    const id = randomUUID();
    const confirmationCode = generateConfirmationCode();
    const now = new Date();

    const rsvpDoc: EventRsvp = {
      id,
      eventId: event.id,
      eventSlug: event.slug,
      organizationId: event.organizationId,
      organizationSlug: event.organizationSlug,
      guestName: input.guestName.trim().slice(0, 70),
      guestPhone: input.guestPhone.trim().slice(0, 30),
      guestEmail: input.guestEmail?.trim().slice(0, 80) || undefined,
      partySize,
      specialNotes: input.specialNotes?.trim().slice(0, 500) || undefined,
      confirmationCode,
      status: "CONFIRMED",
      clientIp: input.clientIp,
      createdAt: now,
      updatedAt: now,
    };

    await rsvpCol.insertOne(rsvpDoc as any);

    // 4. Atomically increment event currentRsvpCount
    await eventCol.updateOne(
      { id: event.id },
      {
        $inc: { currentRsvpCount: partySize },
        $set: { updatedAt: now },
      }
    );

    return { success: true, rsvp: rsvpDoc };
  } catch (err: any) {
    console.error("[EventRsvp] Error creating RSVP:", err);
    return { success: false, error: err.message || "Failed to submit RSVP" };
  }
}

/**
 * Retrieves all attendees/RSVPs for an event
 */
export async function getEventAttendees(
  eventId: string,
  orgId: string
): Promise<EventRsvp[]> {
  const db = await getDb();
  const col = db.collection<EventRsvp>("event_rsvps");

  const filter: any = {
    eventId,
    $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : [])],
  };

  return col.find(filter).sort({ createdAt: -1 }).toArray();
}

/**
 * 1-Tap Check-In for Door Attendants
 */
export async function checkInGuest(
  rsvpId: string,
  orgId: string,
  newStatus: RsvpStatus = "CHECKED_IN"
): Promise<boolean> {
  const db = await getDb();
  const col = db.collection<EventRsvp>("event_rsvps");

  const filter: any = {
    $or: [
      { id: rsvpId },
      { confirmationCode: rsvpId.toUpperCase() },
      ...(ObjectId.isValid(rsvpId) ? [{ _id: new ObjectId(rsvpId) }] : []),
    ],
    $and: [
      {
        $or: [{ organizationId: orgId }, ...(ObjectId.isValid(orgId) ? [{ organizationId: new ObjectId(orgId) }] : [])],
      },
    ],
  };

  const update: any = {
    status: newStatus,
    updatedAt: new Date(),
  };
  if (newStatus === "CHECKED_IN") {
    update.checkedInAt = new Date();
  }

  const res = await col.updateOne(filter, { $set: update });
  return res.modifiedCount > 0;
}
