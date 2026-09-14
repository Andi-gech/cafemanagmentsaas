import { Suspense } from "react";
import PublicMenuClient from "./menu-client";
import { getPublicOrgBySlug } from "@/lib/tenant";
import { getMenuItemsByOrg } from "@/lib/features/menu";
import { toEthiopianTime, EAT_OFFSET_MS } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function StandalonePublicMenuPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const org = await getPublicOrgBySlug(slug);

  let initialItems: any[] = [];
  if (org) {
    const rawItems = await getMenuItemsByOrg(org.id, { inStockOnly: true });
    initialItems = JSON.parse(JSON.stringify(rawItems));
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

  // Determine Ethiopian Fasting day (Wednesday / Friday in East Africa Time UTC+3)
  const nowEAT = toEthiopianTime(new Date());
  const eatDate = new Date(nowEAT.utcDate.getTime() + EAT_OFFSET_MS);
  const eatDay = eatDate.getUTCDay(); // 0 = Sun, 3 = Wed, 5 = Fri
  const isFastingDay = eatDay === 3 || eatDay === 5;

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
              {org?.name || "Loading Menu"}
            </div>
            <div style={{ fontSize: 13, color: "#94a3b8" }}>Loading digital menu...</div>
          </div>
        </div>
      }
    >
      <PublicMenuClient
        slug={slug}
        initialRestaurant={initialRestaurant}
        initialItems={initialItems}
        initialIsFastingDay={isFastingDay}
      />
    </Suspense>
  );
}
