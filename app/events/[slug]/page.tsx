import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublicEventBySlug } from "@/lib/features/events";
import EventClientView from "./event-client";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  try {
    const resolved = await params;
    const slug = resolved?.slug;
    if (!slug) {
      return { title: "Event - CaféOS" };
    }

    const { event, restaurantName } = await getPublicEventBySlug(slug);

    if (!event) {
      return { title: "Event Not Found - CaféOS" };
    }

    const title = `${event.title || "Special Event"} - ${restaurantName || "Café & Restaurant"}`;
    const description = (event.description || "").slice(0, 160) || "Join us for this special event!";

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        ...(event.posterUrl ? { images: [event.posterUrl] } : {}),
      },
    };
  } catch (err) {
    console.error("Error generating event metadata:", err);
    return { title: "Event - CaféOS" };
  }
}

export default async function PublicEventLandingPage({
  params,
}: PageProps) {
  const resolved = await params;
  const slug = resolved?.slug;
  if (!slug) {
    notFound();
  }

  const { event, restaurantName, spotsRemaining } = await getPublicEventBySlug(slug);

  if (!event) {
    notFound();
  }

  const toIso = (val?: string | Date) => {
    if (!val) return undefined;
    try {
      return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
    } catch {
      return new Date().toISOString();
    }
  };

  // Safe JSON serialization to eliminate MongoDB BSON ObjectIds & prototype methods
  const rawEvent = JSON.parse(JSON.stringify(event));
  const serializedEvent = {
    ...rawEvent,
    id: rawEvent.id || String(rawEvent._id || ""),
    startDate: toIso(event.startDate) || new Date().toISOString(),
    endDate: toIso(event.endDate),
    rsvpCutoffDate: toIso(event.rsvpCutoffDate),
    createdAt: toIso(event.createdAt) || new Date().toISOString(),
    updatedAt: toIso(event.updatedAt) || new Date().toISOString(),
  };
  delete serializedEvent._id;

  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "100vh",
            background: "#080b14",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#94a3b8",
            fontFamily: "-apple-system, sans-serif",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#ffffff", marginBottom: 8 }}>
              {event.title || "Event Details"}
            </div>
            <div style={{ fontSize: 13, color: "#94a3b8" }}>Loading event details & RSVP...</div>
          </div>
        </div>
      }
    >
      <EventClientView
        initialEvent={serializedEvent}
        restaurantName={restaurantName || "Café & Restaurant"}
        initialSpotsRemaining={spotsRemaining}
      />
    </Suspense>
  );
}
