"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function BillingDispatchPage() {
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;

    async function dispatchToSovereignBilling() {
      try {
        const res = await fetch("/api/organization/list");
        if (!res.ok) {
          router.replace("/sign-in");
          return;
        }

        const data = await res.json();
        if (!isMounted) return;

        if (Array.isArray(data.organizations) && data.organizations.length > 0) {
          const activeOrg =
            data.organizations.find((o: any) => o.id === data.activeOrganizationId) ||
            data.organizations[0];
          const targetSlug = activeOrg.slug || activeOrg.id;
          router.replace(`/w/${targetSlug}/billing`);
        } else {
          router.replace("/organization");
        }
      } catch (err) {
        if (isMounted) {
          router.replace("/sign-in");
        }
      }
    }

    dispatchToSovereignBilling();

    return () => {
      isMounted = false;
    };
  }, [router]);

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
        Navigating to workspace billing...
      </span>
    </div>
  );
}
