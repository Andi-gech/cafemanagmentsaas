"use client";

import Link from "next/link";
import { siteConfig } from "@/config/site";
import { useLanguage } from "@/lib/i18n";
import { Globe } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

interface NavbarProps {
  className?: string;
}

export default function LandingNavbar({ className = "" }: NavbarProps) {
  const { locale, toggleLocale, t } = useLanguage();

  return (
    <header className={`landing-header ${className}`}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 7,
            background: "var(--landing-border-active)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 16,
            fontWeight: 800,
            color: "#ffffff",
          }}
        >
          {siteConfig.name[0]}
        </div>
        <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.02em", color: "var(--landing-text-title)" }}>
          {siteConfig.name}
        </span>
      </div>

      <nav className="landing-nav-links">
        <a href="#features" className="landing-nav-link">
          {t("landingFeatures")}
        </a>
        <a href="#how-it-works" className="landing-nav-link">
          {t("landingWorkflows")}
        </a>
        <a href="#inventory" className="landing-nav-link">
          {t("landingInventoryNav")}
        </a>
        <a href="#pricing" className="landing-nav-link">
          {t("landingPricing")}
        </a>
        <a href="#faq" className="landing-nav-link">
          FAQ
        </a>
      </nav>

      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {/* Language Switcher Button */}
        <button
          id="btn-landing-language"
          onClick={toggleLocale}
          className="btn btn-ghost btn-sm"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12.5,
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid var(--landing-border)",
            background: "var(--landing-surface-elevated)",
            color: "var(--landing-text-muted)",
          }}
          title={t("switchLanguage")}
        >
          <Globe size={13} style={{ color: "var(--landing-border-active)" }} />
          <span style={{ fontWeight: 600 }}>{locale === "en" ? "አማርኛ" : "English"}</span>
        </button>

        {/* Theme Toggle */}
        <ThemeToggle />

        <Link
          href="/sign-in"
          style={{
            fontSize: 13.5,
            color: "var(--landing-text-muted)",
            textDecoration: "none",
            fontWeight: 500,
            padding: "6px 12px",
            transition: "color 0.15s ease",
          }}
        >
          {t("landingSignIn")}
        </Link>
        <Link
          href="/sign-up?plan=cafe"
          className="landing-btn-primary"
          style={{
            fontSize: 13,
            padding: "7px 16px",
            borderRadius: 6,
          }}
        >
          {t("landingGetStarted")}
        </Link>
      </div>
    </header>
  );
}
