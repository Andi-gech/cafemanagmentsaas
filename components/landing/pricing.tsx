"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";

import { useLanguage } from "@/lib/i18n";
import { authClient } from "@/lib/auth-client";

interface PricingProps {
  className?: string;
}

export default function PricingSection({ className = "" }: PricingProps) {
  const { locale, t } = useLanguage();
  const { data: session } = authClient.useSession();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

  const handlePlanClick = async (e: React.MouseEvent, plan: string, defaultHref: string) => {
    if (session?.user) {
      e.preventDefault();
      setLoadingPlan(plan);
      try {
        const res = await fetch("/api/subscriptions/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan,
            billingCycle: "monthly",
          }),
        });
        const data = await res.json();
        if (res.ok && data.checkoutUrl) {
          window.location.href = data.checkoutUrl;
          return;
        }
      } catch (err) {
        console.error("Failed to initiate subscription checkout:", err);
      }
      window.location.href = defaultHref;
    }
  };

  const tiers = [
    {
      id: "starter",
      planId: "starter",
      name: locale === "am" ? "የመጀመሪያ ካሳ" : "Starter Register",
      badge: locale === "am" ? "1 መመዝገቢያ ካሳ" : "1 Counter Till",
      price: "2,500",
      currency: "ETB",
      interval: locale === "am" ? "/ በወር" : "/ month",
      description:
        locale === "am"
          ? "ለአነስተኛ ካፌዎች፣ ቡና ቤቶችና ጭማቂ ቤቶች የተዘጋጀ የመነሻ ሲስተም።"
          : "Essential speed-till and shift drawer reconciliation for single-counter coffee shops and juice bars.",
      features:
        locale === "am"
          ? [
              "1 የካውንተር መሸጫ ካሳ (POS)",
              "የፈረቃ ሂሳብ ማጠቃለያ (Z-Report)",
              "የደረሰኝ ማተሚያ ድጋፍ (80mm & 58mm)",
              "የቴሌብር፣ ሲቢኢ ብርና ጥሬ ገንዘብ ሂሳብ",
              "ከመስመር ውጭ (Offline) የመስራት አቅም",
            ]
          : [
              "1 High-speed counter POS register",
              "End-of-shift Z-Report & drawer audit",
              "ESC/POS thermal receipt printing",
              "Telebirr, CBE Birr & cash tender reconciliation",
              "Offline-resilient order queueing",
            ],
      cta: {
        label: locale === "am" ? "በነፃ ይሞክሩ (7 ቀናት)" : "Start 7-Day Free Trial",
        href: "/sign-up?plan=starter",
      },
      highlighted: false,
    },
    {
      id: "pro-cafe",
      planId: "cafe",
      name: locale === "am" ? "ፈጣን ካፌና ሬስቶራንት" : "Busy Café & Bar",
      badge: locale === "am" ? "ተመራጭ ዕቅድ" : "Most Popular",
      price: "4,500",
      currency: "ETB",
      interval: locale === "am" ? "/ በወር" : "/ month",
      description:
        locale === "am"
          ? "ከፍተኛ የስራ ጫና ላለባቸው ካፌዎች፣ ባርና ማብሰያ ክፍል ያላቸው ሬስቶራንቶች።"
          : "Complete kitchen routing, raw ingredient depletion, and loss prevention for busy food and beverage venues.",
      features:
        locale === "am"
          ? [
              "እስከ 3 የሚደርሱ የሽያጭ ካሳዎች",
              "የማብሰያ ክፍል ስክሪን (KDS) ከደወል ድምፅ ጋር",
              "የጥሬ ዕቃዎች ክምችትና የብክነት ቁጥጥር",
              "የጾም እና የፍስክ ምግብ በራስ-ሰር መለያ",
              "የቄራ ጥሬ ሥጋ መመዘኛና የቁርጥ/ጥብስ ቁጥጥር",
              "የስርቆት መከላከያ የሱፐርቫይዘር ሰረዛ ቁልፍ",
            ]
          : [
              "Up to 3 simultaneous POS counter registers",
              "Kitchen Display System (KDS) with audio bell",
              "Recipe ingredient depletion & closing inventory",
              "Automated Orthodox fasting meal filters",
              "Butchery carcass scale & shrinkage intake log",
              "Anti-theft supervisor PIN void guard",
            ],
      cta: {
        label: locale === "am" ? "ካፌዎን ያስጀምሩ" : "Deploy for Café",
        href: "/sign-up?plan=cafe",
      },
      highlighted: true,
    },
    {
      id: "hotel-lodge",
      planId: "hotel",
      name: locale === "am" ? "ሆቴል እና ሎጅ" : "Grand Hotel & Lodge",
      badge: locale === "am" ? "የሆቴል ክፍሎችና ሎጅ" : "Hotel & Lodging",
      price: "8,500",
      currency: "ETB",
      interval: locale === "am" ? "/ በወር" : "/ month",
      description:
        locale === "am"
          ? "የመኝታ ክፍሎች፣ የሩም ሰርቪስ፣ ምግብና መጠጥ በአንድ ላይ ለሚያስተዳድሩ ሆቴሎች።"
          : "Multi-outlet operations linking hotel room folios, front-desk registries, and restaurant POS seamlessly.",
      features:
        locale === "am"
          ? [
              "ያልተገደበ የሽያጭ ካሳዎችና መጠጥ ቤቶች",
              "የምግብና መጠጥ ሂሳብ በቀጥታ ወደ ክፍል ማዛወር",
              "የፋይዳ ዲጂታል መታወቂያ የእንግዳ ምዝገባ",
              "የቀጥታ ኦንላይን ክፍል ማስያዣ እና የቴሌብር ማስያዣ",
              "የክፍሎች ጽዳት እና ዝግጁነት ሁኔታ ሰሌዳ",
              "የግብር ኦዲት እና የኤክሴል CSV ሪፖርት",
            ]
          : [
              "Unlimited POS registers, bars, and terraces",
              "Direct charge-to-room folio dining settlement",
              "Fayda National Digital ID guest registration",
              "Direct public room booking URL & Telebirr hold",
              "Housekeeping room rack & turnover status",
              "Tax-compliant CSV exports for revenue authorities",
            ],
      cta: {
        label: locale === "am" ? "ለሆቴል ያግኙ" : "Deploy for Hotel",
        href: "/sign-up?plan=hotel",
      },
      highlighted: false,
    },
  ];

  return (
    <section id="pricing" className={`landing-pricing ${className}`}>
      <div className="landing-section-header">
        <div className="landing-section-tag">
          {locale === "am" ? "ግልጽ እና የተመጣጠነ ዋጋ" : "Pricing Plans"}
        </div>
        <h2 className="landing-section-title">
          {locale === "am" ? "ለእርስዎ ንግድ የተመጠነ ዕቅድ" : "Simple, Transparent Pricing"}
        </h2>
        <p className="landing-section-desc">
          {locale === "am"
            ? "ለእርስዎ ካፌ ወይም ሬስቶራንት የሚስማማ እቅድ ይምረጡ። በማንኛውም ጊዜ ማሻሻል ወይም መቀየር ይችላሉ።"
            : "Choose the plan that fits your business. Upgrade, downgrade, or cancel anytime."}
        </p>
      </div>

      <div className="landing-pricing-grid">
        {tiers.map((tier) => (
          <div
            key={tier.id}
            className={`landing-pricing-card ${tier.highlighted ? "highlighted" : ""}`}
          >
            <div>
              {tier.badge && (
                <div
                  style={{
                    display: "inline-block",
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    padding: "3px 10px",
                    borderRadius: 4,
                    background: tier.highlighted ? "rgba(54, 200, 25, 0.15)" : "var(--landing-surface-elevated)",
                    color: tier.highlighted ? "var(--landing-border-active)" : "var(--landing-text-muted)",
                    border: tier.highlighted ? "1px solid rgba(54, 200, 25, 0.4)" : "1px solid var(--landing-border)",
                    marginBottom: 14,
                  }}
                >
                  {tier.badge}
                </div>
              )}

              <h3 style={{ fontSize: 20, fontWeight: 800, margin: "0 0 6px", color: "var(--landing-text-title)" }}>
                {tier.name}
              </h3>
              <p
                style={{
                  fontSize: 13,
                  color: "var(--landing-text-muted)",
                  marginBottom: 18,
                  minHeight: 38,
                  lineHeight: 1.45,
                }}
              >
                {tier.description}
              </p>

              <div style={{ marginBottom: 20, paddingBottom: 16, borderBottom: "1px solid var(--landing-border-subtle)" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                  <span style={{ fontSize: 34, fontWeight: 800, color: "var(--landing-text-title)", letterSpacing: "-0.5px", fontVariantNumeric: "tabular-nums" }}>
                    {tier.price}
                  </span>
                  <span style={{ fontSize: 15, fontWeight: 700, color: "var(--landing-border-active)" }}>{tier.currency}</span>
                  <span style={{ fontSize: 13, color: "var(--landing-text-muted)" }}>{tier.interval}</span>
                </div>
                <div style={{ fontSize: 11.5, color: "var(--landing-text-muted)", marginTop: 4 }}>
                  {locale === "am" ? "በዓመት ሲከፈል የ 2 ወር ነፃ ቅናሽ" : "Billed annually gets 2 months free"}
                </div>
              </div>

              <ul
                style={{
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  marginBottom: 28,
                  padding: 0,
                }}
              >
                {tier.features.map((feat, fi) => (
                  <li
                    key={fi}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 9,
                      fontSize: 12.5,
                      lineHeight: 1.4,
                      color: "var(--text-primary)",
                    }}
                  >
                    <Check size={15} style={{ color: "#22c55e", flexShrink: 0, marginTop: 2 }} />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <a
              href={tier.cta.href}
              onClick={(e) => handlePlanClick(e, tier.planId, tier.cta.href)}
              className={tier.highlighted ? "landing-btn-primary" : "landing-btn-secondary"}
              style={{
                width: "100%",
                justifyContent: "center",
                textAlign: "center",
                padding: "10px 16px",
                fontSize: 13.5,
              }}
            >
              {loadingPlan === tier.planId ? (
                <>
                  <span className="spinner" style={{ width: 14, height: 14 }} />
                  <span>{locale === "am" ? "ወደ ቻፓ..." : "Connecting..."}</span>
                </>
              ) : (
                tier.cta.label
              )}
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
