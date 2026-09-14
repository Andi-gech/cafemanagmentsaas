"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { ShieldAlert, LogOut, Loader2, UserCheck } from "lucide-react";

export default function ImpersonationBanner() {
  const { data: session, isPending } = authClient.useSession();
  const [stopping, setStopping] = useState(false);

  // If loading or no session, do not render
  if (isPending || !session?.user) {
    return null;
  }

  // Detect impersonation state from Better Auth session
  const impersonatedBy = (session.session as any)?.impersonatedBy;

  if (!impersonatedBy) {
    return null;
  }

  const handleStopImpersonation = async () => {
    if (stopping) return;
    setStopping(true);

    try {
      // 1. Try server route
      const res = await fetch("/api/admin/impersonate/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json().catch(() => ({}));

      // 2. Also invoke client SDK to guarantee client-side cookies & state sync
      try {
        await authClient.admin.stopImpersonating();
      } catch (clientErr) {
        console.warn("Client stopImpersonating warning:", clientErr);
      }

      window.location.href = data.redirectUrl || "/admin/users";
    } catch (err) {
      console.error("Failed to stop impersonation:", err);
      // Emergency client fallback
      try {
        await authClient.admin.stopImpersonating();
      } finally {
        window.location.href = "/admin/users";
      }
    }
  };

  return (
    <aside
      aria-label="Super Admin Impersonation Notice"
      style={{
        position: "sticky",
        top: 0,
        zIndex: 99999,
        width: "100%",
        background: "linear-gradient(90deg, #78350f 0%, #b45309 40%, #92400e 100%)",
        color: "#ffffff",
        boxShadow: "0 4px 16px rgba(0, 0, 0, 0.25)",
        borderBottom: "1px solid rgba(254, 243, 199, 0.3)",
        padding: "8px 16px",
        fontSize: "13px",
        fontFamily: "var(--font-sans), sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "1400px",
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: 1, minWidth: "260px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "26px",
              height: "26px",
              borderRadius: "50%",
              background: "rgba(254, 240, 138, 0.2)",
              flexShrink: 0,
            }}
          >
            <ShieldAlert size={16} color="#fef08a" />
          </div>

          <div style={{ lineHeight: 1.4 }}>
            <span style={{ fontWeight: 700, color: "#fef08a", letterSpacing: "0.3px", marginRight: "6px" }}>
              IMPERSONATION ACTIVE:
            </span>
            <span>
              Acting as <strong style={{ textDecoration: "underline" }}>{session.user.name || "User"}</strong>{" "}
              <span style={{ opacity: 0.85 }}>({session.user.email})</span>
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button
            id="btn-exit-impersonation"
            onClick={handleStopImpersonation}
            disabled={stopping}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "5px 14px",
              borderRadius: "6px",
              border: "1px solid #fef08a",
              background: "#ffffff",
              color: "#78350f",
              fontWeight: 700,
              fontSize: "12px",
              cursor: stopping ? "not-allowed" : "pointer",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
              transition: "all 0.15s ease",
            }}
          >
            {stopping ? (
              <>
                <Loader2 size={13} className="spinner" />
                Restoring Session...
              </>
            ) : (
              <>
                <LogOut size={13} />
                Exit & Return to Super Admin
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
