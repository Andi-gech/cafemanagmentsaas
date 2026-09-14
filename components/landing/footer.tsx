"use client";

import { siteConfig } from "@/config/site";
import { useLanguage } from "@/lib/i18n";

interface FooterProps {
  className?: string;
}

export default function LandingFooter({ className = "" }: FooterProps) {
  const { t } = useLanguage();

  return (
    <footer className={`landing-footer ${className}`}>
      <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
        <div style={{ color: "var(--landing-footer-text, var(--text-muted))" }}>
          © {new Date().getFullYear()} {siteConfig.name}. {t("landingCopyright")}
        </div>
        <div style={{ display: "flex", gap: 24, fontSize: 13 }}>
          <a href="#features" style={{ color: "var(--landing-text-muted, var(--text-secondary))", textDecoration: "none", transition: "color 0.15s ease" }}>
            {t("landingFeatures")}
          </a>
          <a href="#pricing" style={{ color: "var(--landing-text-muted, var(--text-secondary))", textDecoration: "none", transition: "color 0.15s ease" }}>
            {t("landingPricing")}
          </a>
          <a href="/sign-in" style={{ color: "var(--landing-text-muted, var(--text-secondary))", textDecoration: "none", transition: "color 0.15s ease" }}>
            {t("landingSignIn")}
          </a>
        </div>
      </div>
    </footer>
  );
}
