"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, PlayCircle, KeyRound, Sparkles } from "lucide-react";
import { siteConfig } from "@/config/site";
import { useLanguage } from "@/lib/i18n";

interface HeroProps {
  className?: string;
}

export default function HeroSection({ className = "" }: HeroProps) {
  const { t, locale } = useLanguage();
  const { hero } = siteConfig;
  const [showDemoModal, setShowDemoModal] = useState(false);

  return (
    <section className={`landing-hero ${className}`}>
      {/* Top Badge */}
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 7,
          padding: "5px 14px",
          borderRadius: 20,
          background: "rgba(54, 200, 25, 0.12)",
          border: "1px solid rgba(54, 200, 25, 0.3)",
          color: "var(--landing-border-active)",
          fontSize: 12.5,
          fontWeight: 600,
          marginBottom: 20,
        }}
      >
        <Sparkles size={13} />
        <span>{hero.badge}</span>
      </div>

      {/* Main Headline */}
      <h1 className="landing-hero-title">{t("landingHeroTitle")}</h1>

      {/* Subtitle */}
      <p className="landing-hero-subtitle">{t("landingHeroSubtitle")}</p>

      {/* Action Buttons */}
      <div className="landing-hero-actions">
        <Link href={hero.primaryCta.href} className="landing-btn-primary">
          <span>{t("landingLaunchCafe")}</span>
          <ArrowRight size={15} />
        </Link>
        <button
          type="button"
          onClick={() => setShowDemoModal(true)}
          className="landing-btn-secondary"
          style={{ cursor: "pointer" }}
        >
          <PlayCircle size={16} style={{ color: "var(--landing-border-active)" }} />
          <span>{t("landingOpenRegister")}</span>
        </button>
      </div>

      {/* 5-Step Rapid Onboarding Roadmap */}
      <div className="landing-hero-steps-container">
        <div className="landing-hero-steps">
          <div className="landing-step-badge">
            <span className="step-num">1</span>
            <span>{t("landingStep1")}</span>
          </div>
          <span className="step-arrow">→</span>
          <div className="landing-step-badge">
            <span className="step-num">2</span>
            <span>{t("landingStep2")}</span>
          </div>
          <span className="step-arrow">→</span>
          <div className="landing-step-badge">
            <span className="step-num">3</span>
            <span>{t("landingStep3")}</span>
          </div>
          <span className="step-arrow">→</span>
          <div className="landing-step-badge">
            <span className="step-num">4</span>
            <span>{t("landingStep4")}</span>
          </div>
        </div>
      </div>

      {/* Trust & Operational Proof Strip */}
      <div className="landing-hero-trust">
        <div className="landing-trust-item">
          <CheckCircle2 size={15} className="landing-trust-icon" />
          <span>{t("landingTrustTrial")}</span>
        </div>
        <div className="landing-trust-item">
          <CheckCircle2 size={15} className="landing-trust-icon" />
          <span>{t("landingTrustPayments")}</span>
        </div>
        <div className="landing-trust-item">
          <CheckCircle2 size={15} className="landing-trust-icon" />
          <span>{t("landingTrustOffline")}</span>
        </div>
        <div className="landing-trust-item">
          <CheckCircle2 size={15} className="landing-trust-icon" />
          <span>{t("landingTrustBilingual")}</span>
        </div>
      </div>

      {/* Instant Demo Modal */}
      {showDemoModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowDemoModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: 16,
            backdropFilter: "blur(6px)",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: 440,
              width: "100%",
              background: "var(--landing-surface-card)",
              border: "1px solid var(--landing-border)",
              borderRadius: 14,
              padding: 26,
              boxShadow: "0 20px 40px rgba(0, 0, 0, 0.4)",
              textAlign: "left",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  background: "rgba(54, 200, 25, 0.15)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--landing-border-active)",
                }}
              >
                <KeyRound size={18} />
              </div>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--landing-text-title)" }}>
                {locale === "am" ? "የሙከራ አካውንት መረጃ" : "Try the Live Demo"}
              </h3>
            </div>
            <p style={{ fontSize: 13.5, color: "var(--landing-text-muted)", lineHeight: 1.5, margin: "0 0 18px" }}>
              {locale === "am"
                ? "ያለ ምንም ምዝገባ ወይም ክፍያ የካሳውንና የወጥ ቤት ስክሪኑን አሰራር ወዲያው ይመልከቱ።"
                : "Explore the live POS till, tables, kitchen display, and inventory with pre-loaded café sample data."}
            </p>

            <div
              style={{
                background: "var(--landing-surface-elevated)",
                border: "1px solid var(--landing-border)",
                borderRadius: 8,
                padding: 14,
                marginBottom: 20,
                fontSize: 13,
                fontFamily: "monospace",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ color: "var(--landing-text-muted)" }}>Email:</span>
                <strong style={{ color: "var(--landing-text-primary)" }}>demo@cafeos.app</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--landing-text-muted)" }}>Password:</span>
                <strong style={{ color: "var(--landing-text-primary)" }}>demo1234</strong>
              </div>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <Link
                href="/sign-in?email=demo@cafeos.app"
                className="landing-btn-primary"
                style={{ flex: 1, justifyContent: "center" }}
              >
                {locale === "am" ? "ወደ ዴሞ ግባ" : "Log In to Demo"}
              </Link>
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                className="landing-btn-secondary"
                style={{ cursor: "pointer" }}
              >
                {locale === "am" ? "ዝጋ" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
