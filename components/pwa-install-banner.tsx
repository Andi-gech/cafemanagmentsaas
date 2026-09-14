"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, X, Share } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    // Check if user already dismissed install banner recently
    const dismissed = localStorage.getItem("cafeos_pwa_dismissed");
    if (dismissed && Date.now() - parseInt(dismissed, 10) < 7 * 24 * 60 * 60 * 1000) {
      return; // Dismissed within the last 7 days
    }

    // Check if app is already running in standalone mode (installed)
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      return;
    }

    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isAppleDevice = /iphone|ipad|ipod/.test(userAgent);
    const isSafari = /safari/.test(userAgent) && !/chrome|crios|fxios/.test(userAgent);
    
    if (isAppleDevice && isSafari) {
      setIsIOS(true);
      // Show iOS banner after a short 3-second delay
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 3000);
      return () => clearTimeout(timer);
    }

    // Listen for BeforeInstallPromptEvent on Chrome/Edge/Android
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }

    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === "accepted") {
      setIsVisible(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setIsVisible(false);
    setShowIOSGuide(false);
    localStorage.setItem("cafeos_pwa_dismissed", Date.now().toString());
  };

  if (!isVisible) return null;

  return (
    <>
      <div
        style={{
          position: "fixed",
          bottom: "20px",
          right: "20px",
          zIndex: 9999,
          maxWidth: "380px",
          width: "calc(100% - 40px)",
          backgroundColor: "#161d26",
          border: "1px solid rgba(54, 200, 25, 0.3)",
          borderRadius: "16px",
          padding: "16px",
          boxShadow: "0 16px 40px rgba(0, 0, 0, 0.5), 0 0 20px rgba(54, 200, 25, 0.15)",
          backdropFilter: "blur(12px)",
          color: "#ffffff",
          animation: "slideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1)",
          fontFamily: "var(--font-roboto), -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
          {/* App Icon */}
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "10px",
              overflow: "hidden",
              flexShrink: 0,
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              position: "relative",
            }}
          >
            <Image
              src="/icons/icon-192x192.png"
              alt="CaféOS App Icon"
              width={44}
              height={44}
              style={{ objectFit: "cover" }}
            />
          </div>

          {/* Details */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "14px", fontWeight: 700, color: "#ffffff", letterSpacing: "-0.2px" }}>
                Install CaféOS
              </span>
              <button
                onClick={handleDismiss}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#64748b",
                  cursor: "pointer",
                  padding: "2px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                aria-label="Dismiss banner"
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: "4px 0 12px", fontSize: "12px", color: "#94a3b8", lineHeight: 1.4 }}>
              Fast-launch POS, floor plans, and kitchen display directly from your desktop or home screen.
            </p>

            {/* Action Buttons */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                onClick={handleInstallClick}
                style={{
                  padding: "7px 14px",
                  borderRadius: "8px",
                  backgroundColor: "#36c819",
                  color: "#0e1217",
                  fontSize: "12px",
                  fontWeight: 700,
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  transition: "background-color 0.2s ease",
                }}
                onMouseOver={(e) => (e.currentTarget.style.backgroundColor = "#2ea114")}
                onMouseOut={(e) => (e.currentTarget.style.backgroundColor = "#36c819")}
              >
                <Download size={14} />
                <span>{isIOS ? "How to Install" : "Install App"}</span>
              </button>

              <button
                onClick={handleDismiss}
                style={{
                  padding: "7px 12px",
                  borderRadius: "8px",
                  backgroundColor: "transparent",
                  color: "#94a3b8",
                  fontSize: "12px",
                  fontWeight: 500,
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  cursor: "pointer",
                }}
              >
                Not Now
              </button>
            </div>
          </div>
        </div>

        {/* iOS Install Instructions Modal/Dropdown */}
        {showIOSGuide && (
          <div
            style={{
              marginTop: "12px",
              paddingTop: "12px",
              borderTop: "1px solid rgba(255, 255, 255, 0.1)",
              fontSize: "12px",
              color: "#cbd5e1",
              lineHeight: 1.5,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#4ade80", fontWeight: 600, marginBottom: "4px" }}>
              <Share size={14} />
              <span>To install on iOS:</span>
            </div>
            1. Tap the Safari <strong>Share</strong> button below.<br />
            2. Scroll down and tap <strong>Add to Home Screen</strong>.
          </div>
        )}
      </div>

      <style jsx global>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
}
