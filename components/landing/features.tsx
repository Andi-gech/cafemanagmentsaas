"use client";

import {
  Sparkles,
  UtensilsCrossed,
  LayoutGrid,
  Store,
  Monitor,
  Smartphone,
  Shield,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";

interface FeaturesProps {
  className?: string;
}

export default function FeaturesSection({ className = "" }: FeaturesProps) {
  const { t } = useLanguage();

  const featureItems = [
    {
      icon: UtensilsCrossed,
      title: t("featureMenuTitle"),
      desc: t("featureMenuDesc"),
    },
    {
      icon: LayoutGrid,
      title: t("featureFloorTitle"),
      desc: t("featureFloorDesc"),
    },
    {
      icon: Store,
      title: t("featurePosTitle"),
      desc: t("featurePosDesc"),
    },
    {
      icon: Monitor,
      title: t("featureKdsTitle"),
      desc: t("featureKdsDesc"),
    },
    {
      icon: Smartphone,
      title: t("featureCheckoutTitle"),
      desc: t("featureCheckoutDesc"),
    },
    {
      icon: Shield,
      title: t("featureTenantTitle"),
      desc: t("featureTenantDesc"),
    },
  ];

  return (
    <section id="features" className={`landing-features ${className}`}>
      <div className="landing-section-header">
        <div className="landing-section-tag">{t("landingCoreArchitecture")}</div>
        <h2 className="landing-section-title">{t("landingFeaturesTitle")}</h2>
        <p className="landing-section-desc">
          {t("landingFeaturesSubtitle")}
        </p>
      </div>

      <div className="landing-features-grid">
        {featureItems.map((feature, i) => {
          const IconComponent = feature.icon || Sparkles;
          return (
            <div key={i} className="landing-feature-card">
              <div className="landing-feature-icon">
                <IconComponent size={18} />
              </div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>{feature.title}</h3>
              <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.5, margin: 0 }}>
                {feature.desc}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
