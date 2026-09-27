"use client";

import { siteConfig } from "@/config/site";
import { useLanguage } from "@/lib/i18n";

interface FooterProps {
  className?: string;
}

export default function LandingFooter({ className = "" }: FooterProps) {
  const { t, locale } = useLanguage();

  return (
    <footer className={`landing-footer ${className}`}>
      <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}>
        {/* Brand & Value summary strip */}
        <div
          style={{
            padding: "16px 20px",
            borderRadius: 10,
            background: "var(--landing-surface-card)",
            border: "1px solid var(--landing-border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            fontSize: 12.5,
          }}
        >
          <div>
            <span style={{ fontWeight: 700, color: "var(--landing-text-title)" }}>
              {siteConfig.name} Cloud:
            </span>{" "}
            <span style={{ color: "var(--landing-text-muted)" }}>
              {locale === "am"
                ? "ለካፌዎች፣ ለቡና ቤቶችና ለሬስቶራንቶች የተሟላ የሽያጭ፣ የወጥ ቤት፣ የክምችትና የክፍያ አስተዳደር መፍትሔ።"
                : "Dedicated cloud operating system for cafés, coffee shops, and restaurants. Built for speed, reliability, and financial control."}
            </span>
          </div>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <span style={{ color: "var(--landing-border-active)", fontWeight: 600, fontSize: 12 }}>
              ● Addis Ababa, Ethiopia
            </span>
          </div>
        </div>

        {/* Bottom copyright and links */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <div style={{ color: "var(--landing-footer-text, var(--text-muted))" }}>
            © {new Date().getFullYear()} {siteConfig.name}. {t("landingCopyright")}
          </div>
          <div style={{ display: "flex", gap: 24, fontSize: 13 }}>
            <a href="#features" style={{ color: "var(--landing-text-muted, var(--text-secondary))", textDecoration: "none", transition: "color 0.15s ease" }}>
              {t("landingFeatures")}
            </a>
            <a href="#how-it-works" style={{ color: "var(--landing-text-muted, var(--text-secondary))", textDecoration: "none", transition: "color 0.15s ease" }}>
              {t("landingWorkflows")}
            </a>
            <a href="#inventory" style={{ color: "var(--landing-text-muted, var(--text-secondary))", textDecoration: "none", transition: "color 0.15s ease" }}>
              {t("landingInventoryNav")}
            </a>
            <a href="#pricing" style={{ color: "var(--landing-text-muted, var(--text-secondary))", textDecoration: "none", transition: "color 0.15s ease" }}>
              {t("landingPricing")}
            </a>
            <a href="#faq" style={{ color: "var(--landing-text-muted, var(--text-secondary))", textDecoration: "none", transition: "color 0.15s ease" }}>
              FAQ
            </a>
            <a href="/sign-in" style={{ color: "var(--landing-text-muted, var(--text-secondary))", textDecoration: "none", transition: "color 0.15s ease" }}>
              {t("landingSignIn")}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
