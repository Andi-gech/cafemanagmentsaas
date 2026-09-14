"use client";

import { useEffect, useState } from "react";
import { Info, AlertTriangle, AlertOctagon, Clock, X } from "lucide-react";

interface Broadcast {
  id: string;
  title: string;
  message: string;
  type: "info" | "warning" | "maintenance" | "critical";
  dismissible: boolean;
}

export default function SystemBroadcastBanner() {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);

  useEffect(() => {
    fetch("/api/broadcasts/active")
      .then((res) => res.json())
      .then((data) => {
        if (data.broadcasts && Array.isArray(data.broadcasts)) {
          // Filter out locally dismissed broadcasts
          const active = data.broadcasts.filter(
            (b: Broadcast) => !localStorage.getItem(`dismissed_broadcast_${b.id}`)
          );
          setBroadcasts(active);
        }
      })
      .catch(() => {});
  }, []);

  const handleDismiss = (id: string) => {
    localStorage.setItem(`dismissed_broadcast_${id}`, "true");
    setBroadcasts((prev) => prev.filter((b) => b.id !== id));
  };

  if (broadcasts.length === 0) return null;

  return (
    <div style={{ position: "sticky", top: 0, zIndex: 99990, width: "100%" }}>
      {broadcasts.map((b) => {
        let bg = "linear-gradient(90deg, #1e3a8a, #2563eb)";
        let Icon = Info;

        if (b.type === "warning") {
          bg = "linear-gradient(90deg, #854d0e, #d97706)";
          Icon = AlertTriangle;
        } else if (b.type === "maintenance") {
          bg = "linear-gradient(90deg, #374151, #4b5563)";
          Icon = Clock;
        } else if (b.type === "critical") {
          bg = "linear-gradient(90deg, #991b1b, #dc2626)";
          Icon = AlertOctagon;
        }

        return (
          <div
            key={b.id}
            style={{
              background: bg,
              color: "#ffffff",
              padding: "7px 16px",
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              borderBottom: "1px solid rgba(255, 255, 255, 0.15)",
              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
              fontFamily: "var(--font-sans), sans-serif",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1 }}>
              <Icon size={16} style={{ flexShrink: 0 }} />
              <div>
                <strong>{b.title}</strong> — {b.message}
              </div>
            </div>

            {b.dismissible && (
              <button
                onClick={() => handleDismiss(b.id)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#ffffff",
                  cursor: "pointer",
                  padding: 3,
                  display: "flex",
                  alignItems: "center",
                  opacity: 0.8,
                }}
                title="Dismiss announcement"
              >
                <X size={15} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
