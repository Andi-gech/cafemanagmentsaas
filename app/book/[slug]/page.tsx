import { Suspense } from "react";
import PublicBookingClient from "./booking-client";
import { getPublicOrgBySlug } from "@/lib/tenant";
import { getHotelRooms, getHotelSettings } from "@/lib/features/rooms";
import { getInternationalTodayDateStr, getInternationalTomorrowDateStr } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function PublicHotelBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const org = await getPublicOrgBySlug(slug);

  const initialTodayStr = getInternationalTodayDateStr();
  const initialTomorrowStr = getInternationalTomorrowDateStr();

  let initialRooms: any[] = [];
  let initialSettings: any = null;
  let hasRooms = false;

  if (org) {
    const rawSettings = await getHotelSettings(org.id);
    hasRooms = Boolean(rawSettings?.hasRooms);
    initialSettings = JSON.parse(JSON.stringify(rawSettings));
    if (hasRooms) {
      const rawRooms = await getHotelRooms(org.id, {
        checkInDate: initialTodayStr,
        checkOutDate: initialTomorrowStr,
      });
      initialRooms = JSON.parse(JSON.stringify(rawRooms));
    }
  }

  const initialRestaurant = org
    ? {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logo: org.logo || undefined,
        branding: org.branding,
      }
    : null;

  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "100vh",
            background: org?.branding?.menuBgColor || "#080b14",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#8b9ab8",
            fontFamily: "-apple-system, sans-serif",
            fontSize: 14,
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#ffffff", marginBottom: 8 }}>
              {org?.name || "Loading Reservation Portal"}
            </div>
            <div style={{ fontSize: 13, color: "#94a3b8" }}>Loading hotel room booking portal...</div>
          </div>
        </div>
      }
    >
      <PublicBookingClient
        slug={slug}
        initialRestaurant={initialRestaurant}
        initialRooms={initialRooms}
        initialSettings={initialSettings}
        initialHasRooms={hasRooms}
        initialTodayStr={initialTodayStr}
        initialTomorrowStr={initialTomorrowStr}
      />
    </Suspense>
  );
}
