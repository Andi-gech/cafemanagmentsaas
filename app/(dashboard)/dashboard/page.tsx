"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function DashboardDispatchPage() {
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;

    async function dispatchToWorkspace() {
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
          router.replace(`/w/${targetSlug}/dashboard`);
        } else if (Array.isArray(data.pendingInvitations) && data.pendingInvitations.length > 0) {
          // If user has pending invitations, forward directly to the invitation review screen
          router.replace(`/invite/${data.pendingInvitations[0].id}`);
        } else {
          // Guide user to explicitly create/name their workspace rather than auto-provisioning a generic placeholder
          router.replace("/organization");
        }
      } catch (err) {
        if (isMounted) {
          router.replace("/sign-in");
        }
      }
    }

    dispatchToWorkspace();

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
        Loading your workspace...
      </span>
    </div>
  );
}
