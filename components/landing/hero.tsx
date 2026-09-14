"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { siteConfig } from "@/config/site";
import { useLanguage } from "@/lib/i18n";

interface HeroProps {
  className?: string;
}

export default function HeroSection({ className = "" }: HeroProps) {
  const { t, locale } = useLanguage();
  const { hero } = siteConfig;

  return (
    <section className={`landing-hero ${className}`}>
      {/* Main Headline */}
      <h1 className="landing-hero-title">{t("landingHeroTitle")}</h1>

      {/* Subtitle */}
      <p className="landing-hero-subtitle">{t("landingHeroSubtitle")}</p>

      {/* Action Buttons */}
      <div className="landing-hero-actions">
        <Link
          href={hero.primaryCta.href}
          className="landing-btn-primary"
        >
          <span>{t("landingLaunchCafe")}</span>
          <ArrowRight size={15} />
        </Link>
        <a
          href={hero.secondaryCta.href}
          className="landing-btn-secondary"
        >
          {t("landingOpenRegister")}
        </a>
      </div>

      {/* Trust & Feature Highlights */}
      <div className="landing-hero-trust">
        <div className="landing-trust-item">
          <CheckCircle2 size={15} className="landing-trust-icon" />
          <span>{locale === "am" ? "የ7 ቀናት ነፃ ሙከራ (ክሬዲት ካርድ አያስፈልግም)" : "7-Day Free Trial • No Card Required"}</span>
        </div>
        <div className="landing-trust-item">
          <CheckCircle2 size={15} className="landing-trust-icon" />
          <span>{locale === "am" ? "የአማርኛ እና የእንግሊዝኛ ድጋፍ" : "Amharic & English Bilingual"}</span>
        </div>
        <div className="landing-trust-item">
          <CheckCircle2 size={15} className="landing-trust-icon" />
          <span>{locale === "am" ? "ቴሌብር እና ሲቢኢ ብር ዝግጁ" : "Telebirr & CBE Birr Ready"}</span>
        </div>
      </div>
    </section>
  );
}
