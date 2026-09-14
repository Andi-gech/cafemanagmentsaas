"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { WifiOff, RotateCcw, Home, Utensils, CheckCircle2 } from "lucide-react";

export default function OfflinePage() {
  const [isRetrying, setIsRetrying] = useState(false);
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      // Test connectivity with a fast HEAD/GET
      await fetch("/favicon.svg?t=" + Date.now(), { cache: "no-store" });
      setIsOnline(true);
      window.location.reload();
    } catch {
      setIsRetrying(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(ellipse at top, #16202c 0%, #0e1217 100%)",
        color: "#ffffff",
        fontFamily: "var(--font-roboto), -apple-system, BlinkMacSystemFont, sans-serif",
        padding: "24px",
      }}
    >
      <div
        style={{
          maxWidth: "480px",
          width: "100%",
          textAlign: "center",
          background: "rgba(22, 28, 36, 0.75)",
          border: "1px solid rgba(54, 200, 25, 0.25)",
          borderRadius: "24px",
          padding: "40px 32px",
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.45), 0 0 32px rgba(54, 200, 25, 0.12)",
          backdropFilter: "blur(16px)",
        }}
      >
        {/* Animated Icon Emblem */}
        <div
          style={{
            width: "88px",
            height: "88px",
            margin: "0 auto 24px",
            borderRadius: "50%",
            background: isOnline
              ? "rgba(34, 197, 94, 0.15)"
              : "rgba(239, 68, 68, 0.15)",
            border: isOnline
              ? "2px solid #22c55e"
              : "2px solid rgba(239, 68, 68, 0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: isOnline
              ? "0 0 28px rgba(34, 197, 94, 0.3)"
              : "0 0 28px rgba(239, 68, 68, 0.2)",
            transition: "all 0.3s ease",
          }}
        >
          {isOnline ? (
            <CheckCircle2 size={42} color="#22c55e" />
          ) : (
            <WifiOff size={42} color="#ef4444" />
          )}
        </div>

        {/* Title */}
        <h1
          style={{
            fontSize: "26px",
            fontWeight: 700,
            marginBottom: "12px",
            color: "#ffffff",
            letterSpacing: "-0.5px",
          }}
        >
          {isOnline ? "Connection Restored!" : "You're Operating Offline"}
        </h1>

        <p
          style={{
            fontSize: "15px",
            color: "#94a3b8",
            lineHeight: 1.6,
            marginBottom: "32px",
          }}
        >
          {isOnline
            ? "Reconnected to the network. Refreshing CaféOS automatically..."
            : "No active internet connection was detected. Previously loaded floor plans and menus remain accessible."}
        </p>

        {/* Operational Tips Banner */}
        <div
          style={{
            background: "rgba(54, 200, 25, 0.08)",
            border: "1px solid rgba(54, 200, 25, 0.2)",
            borderRadius: "14px",
            padding: "16px",
            marginBottom: "32px",
            textAlign: "left",
            fontSize: "13px",
            color: "#cbd5e1",
            lineHeight: 1.5,
          }}
        >
          <div
            style={{
              fontWeight: 600,
              color: "#4ade80",
              marginBottom: "6px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Utensils size={15} />
            <span>CaféOS Offline Safeguard</span>
          </div>
          <div>
            Your local session is safely preserved. Once connection resumes, table billing and kitchen tickets will sync with the central server.
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <button
            onClick={handleRetry}
            disabled={isRetrying}
            style={{
              width: "100%",
              padding: "14px 20px",
              borderRadius: "12px",
              background: "#36c819",
              color: "#0e1217",
              fontWeight: 600,
              fontSize: "15px",
              border: "none",
              cursor: isRetrying ? "wait" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              transition: "transform 0.15s ease, background-color 0.2s ease",
              boxShadow: "0 4px 16px rgba(54, 200, 25, 0.35)",
            }}
            onMouseOver={(e) => (e.currentTarget.style.background = "#2ea114")}
            onMouseOut={(e) => (e.currentTarget.style.background = "#36c819")}
          >
            <RotateCcw
              size={18}
              style={{
                animation: isRetrying ? "spin 1s linear infinite" : "none",
              }}
            />
            {isRetrying ? "Testing Connection..." : "Retry Connection"}
          </button>

          <Link
            href="/dashboard"
            style={{
              width: "100%",
              padding: "13px 20px",
              borderRadius: "12px",
              background: "rgba(255, 255, 255, 0.06)",
              color: "#e2e8f0",
              fontWeight: 500,
              fontSize: "14px",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              textDecoration: "none",
              transition: "background-color 0.2s ease",
            }}
            onMouseOver={(e) =>
              (e.currentTarget.style.background = "rgba(255, 255, 255, 0.1)")
            }
            onMouseOut={(e) =>
              (e.currentTarget.style.background = "rgba(255, 255, 255, 0.06)")
            }
          >
            <Home size={16} />
            Return to Dashboard
          </Link>
        </div>
      </div>

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
