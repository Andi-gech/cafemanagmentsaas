"use client";

import { useEffect, useState } from "react";
import { WifiOff, Wifi, CheckCircle } from "lucide-react";

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [isOffline, setIsOffline] = useState(false);
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    // 1. Register Service Worker
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js")
          .then((registration) => {
            // Check for updates periodically
            registration.addEventListener("updatefound", () => {
              const newWorker = registration.installing;
              if (newWorker) {
                newWorker.addEventListener("statechange", () => {
                  if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                    // Tell worker to skip waiting
                    newWorker.postMessage({ type: "SKIP_WAITING" });
                  }
                });
              }
            });
          })
          .catch((error) => {
            console.warn("[CaféOS PWA] Service worker registration error:", error);
          });
      });
    }

    // 2. Connectivity Listeners
    setIsOffline(!navigator.onLine);

    const handleOffline = () => {
      setIsOffline(true);
      setShowReconnected(false);
    };

    const handleOnline = () => {
      setIsOffline(false);
      setShowReconnected(true);
      const timer = setTimeout(() => {
        setShowReconnected(false);
      }, 4000);
      return () => clearTimeout(timer);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return (
    <>
      {/* Offline Toast Banner */}
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            top: "16px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 99999,
            backgroundColor: "#dc2626",
            color: "#ffffff",
            padding: "10px 20px",
            borderRadius: "9999px",
            boxShadow: "0 10px 30px rgba(220, 38, 38, 0.4)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "13px",
            fontWeight: 600,
            animation: "slideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
            letterSpacing: "0.2px",
          }}
        >
          <WifiOff size={16} />
          <span>Offline Mode &bull; Cached floor & POS data active</span>
        </div>
      )}

      {/* Back Online Toast */}
      {showReconnected && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            top: "16px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 99999,
            backgroundColor: "#16a34a",
            color: "#ffffff",
            padding: "10px 20px",
            borderRadius: "9999px",
            boxShadow: "0 10px 30px rgba(22, 163, 74, 0.4)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "13px",
            fontWeight: 600,
            animation: "slideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <CheckCircle size={16} />
          <span>Back Online &bull; Cloud sync restored</span>
        </div>
      )}

      {children}

      <style jsx global>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translate(-50%, -20px);
          }
          to {
            opacity: 1;
            transform: translate(-50%, 0);
          }
        }
      `}</style>
    </>
  );
}
