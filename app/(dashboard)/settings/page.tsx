"use client";

import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function SettingsDispatchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    let isMounted = true;

    async function dispatchToSovereignSettings() {
      try {
        const res = await fetch("/api/organization/list");
        if (!res.ok) {
          router.replace("/sign-in");
          return;
        }

        const data = await res.json();
        if (!isMounted) return;

        const queryString = searchParams.toString();
        const suffix = queryString ? `?${queryString}` : "";

        if (Array.isArray(data.organizations) && data.organizations.length > 0) {
          const activeOrg =
            data.organizations.find((o: any) => o.id === data.activeOrganizationId) ||
            data.organizations[0];
          const targetSlug = activeOrg.slug || activeOrg.id;
          router.replace(`/w/${targetSlug}/settings${suffix}`);
        } else {
          router.replace("/organization");
        }
      } catch (err) {
        if (isMounted) {
          router.replace("/sign-in");
        }
      }
    }

    dispatchToSovereignSettings();

    return () => {
      isMounted = false;
    };
  }, [router, searchParams]);

  return (
    <div
      style={{
        display: "flex",
        height: "60vh",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div className="spinner" style={{ width: 32, height: 32 }} />
      <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
        Loading account settings...
      </span>
    </div>
  );
}

export default function SettingsDispatchPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", height: "60vh", alignItems: "center", justifyContent: "center" }}>
          <div className="spinner" style={{ width: 32, height: 32 }} />
        </div>
      }
    >
      <SettingsDispatchContent />
    </Suspense>
  );
}
