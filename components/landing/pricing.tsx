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
      name: locale === "am" ? "የመጀመሪያ ካሳ (Starter)" : "Starter Register",
      badge: locale === "am" ? "1 የሽያጭ ካሳ" : "1 Counter Till",
      scope: locale === "am" ? "POS ብቻ" : "POS Only",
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
              "እስከ 5 የሰራተኛ አካውንቶች",
              "እስከ 15 ጠረጴዛዎች",
              "የፈረቃ ሂሳብ ማጠቃለያ (Z-Report)",
              "የደረሰኝ ማተሚያ ድጋፍ (80mm & 58mm)",
              "የቴሌብር፣ ሲቢኢ ብርና ጥሬ ገንዘብ ሂሳብ",
              "ከመስመር ውጭ (Offline) የመስራት አቅም",
            ]
          : [
              "1 High-speed counter POS register",
              "Up to 5 staff accounts",
              "Up to 15 tables",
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
      name: locale === "am" ? "ፈጣን ካፌና ሬስቶራንት" : "Busy Café & Restaurant",
      badge: locale === "am" ? "ተመራጭ ዕቅድ" : "Most Popular",
      scope: locale === "am" ? "POS + ማብሰያ + ክምችት" : "POS + Kitchen + Inventory",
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
              "ያልተገደበ የሰራተኞች አካውንት",
              "እስከ 40 ጠረጴዛዎች እና የበረንዳ/ቪአይፒ ፕላን",
              "የማብሰያ ክፍል ስክሪን (KDS) ከደወል ድምፅ ጋር",
              "የጥሬ ዕቃዎች ክምችትና የቀመር ብክነት ቁጥጥር",
              "የጠረጴዛ QR ኮድ ምናሌ እና በቴሌብር ክፍያ",
              "የስርቆት መከላከያ የሱፐርቫይዘር ሰረዛ ቁልፍ",
            ]
          : [
              "Up to 3 simultaneous POS counter registers",
              "Unlimited staff & role permissions",
              "Up to 40 tables & floor plan map",
              "Kitchen Display System (KDS) with audio bell",
              "Recipe ingredient depletion & closing variance",
              "Table QR ordering & live bill checkout",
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
      name: locale === "am" ? "ባለብዙ ቅርንጫፍ እና ሆቴል" : "Multi-Branch & Hotel",
      badge: locale === "am" ? "ሙሉ አቅም" : "Full Scale",
      scope: locale === "am" ? "POS + ክምችት + ቅርንጫፍ/ሆቴል" : "POS + Inventory + Hotel Operations",
      price: "8,500",
      currency: "ETB",
      interval: locale === "am" ? "/ በወር" : "/ month",
      description:
        locale === "am"
          ? "በርካታ ቅርንጫፎች፣ የመጋዘን ዝውውር ወይም ሆቴልና ሎጅ ለሚያስተዳድሩ ተቋማት።"
          : "Multi-branch consolidated operations, warehouse transfers, and optional hotel room folio dining settlement.",
      features:
        locale === "am"
          ? [
              "ያልተገደበ የሽያጭ ካሳዎችና ቅርንጫፎች",
              "የተጠቃለለ የዋና መ/ቤት ዳሽቦርድ እና ዝውውር",
              "የምግብና መጠጥ ሂሳብ በቀጥታ ወደ ክፍል ማዛወር",
              "ለፋይዳ ዝግጁ የእንግዳ ምዝገባ (Fayda-Ready)",
              "የግብር ኦዲት እና የኤክሴል CSV ሪፖርት",
              "ቅድሚያ የሚሰጠው የዋትስአፕ እና የስልክ ድጋፍ",
            ]
          : [
              "Unlimited POS registers & branches",
              "Centralized chain analytics & inventory transfers",
              "Direct charge-to-room folio dining settlement",
              "Fayda-ready guest registration workflow",
              "Tax reporting and CSV exports for accountants",
              "Priority WhatsApp & on-site Addis Ababa support",
            ],
      cta: {
        label: locale === "am" ? "ሙሉ አገልግሎቱን ያግኙ" : "Deploy Multi-Branch",
        href: "/sign-up?plan=hotel",
      },
      highlighted: false,
    },
  ];

  const comparisonRows = [
    { label: locale === "am" ? "የሽያጭ ካሳዎች (POS Registers)" : "POS Registers", starter: "1 Register", cafe: "Up to 3", hotel: "Unlimited" },
    { label: locale === "am" ? "የሰራተኞች ቁጥር (Users)" : "Staff Accounts", starter: "5 Users", cafe: "Unlimited", hotel: "Unlimited" },
    { label: locale === "am" ? "የጠረጴዛዎች ብዛት (Tables)" : "Tables Managed", starter: "Up to 15", cafe: "Up to 40", hotel: "Unlimited" },
    { label: locale === "am" ? "የቅርንጫፎች ብዛት (Branches)" : "Branches", starter: "1 Branch", cafe: "1 Branch", hotel: "Multi-Branch" },
    { label: locale === "am" ? "የማብሰያ ስክሪን (KDS)" : "Kitchen Display (KDS)", starter: "—", cafe: "Included (Sound Bell)", hotel: "Multiple Stations" },
    { label: locale === "am" ? "የጥሬ ዕቃ ቁጥጥር (Recipe Inventory)" : "Recipe Inventory", starter: "Basic Stock", cafe: "Recipe Depletion + Variance", hotel: "Multi-Warehouse Transfers" },
    { label: locale === "am" ? "የጠረጴዛ QR ትዕዛዝ (QR Ordering)" : "Table QR Self-Order", starter: "—", cafe: "Included", hotel: "Included" },
    { label: locale === "am" ? "የክፍያ ማጠቃለያ (Z-Reports)" : "Daily Shift Z-Reports", starter: "Included", cafe: "Included", hotel: "Consolidated" },
    { label: locale === "am" ? "የድጋፍ አገልግሎት (Support)" : "Support", starter: "Email & Docs", cafe: "Priority Chat", hotel: "Dedicated WhatsApp & On-site" },
  ];

  return (
    <section id="pricing" className={`landing-pricing ${className}`}>
      <div className="landing-section-header">
        <div className="landing-section-tag">
          {locale === "am" ? "ግልጽ እና የተመጣጠነ ዋጋ" : "Transparent Pricing"}
        </div>
        <h2 className="landing-section-title">
          {locale === "am" ? "ለእርስዎ ካፌ የተመጠነ እቅድ" : "Clear Upgrade Logic for Every Stage"}
        </h2>
        <p className="landing-section-desc">
          {locale === "am"
            ? "ከአነስተኛ ካውንተር ጀምሮ እስከ ትልልቅ ቅርንጫፎች ድረስ የሚስማማዎትን ይምረጡ። በ7 ቀናት ነፃ ሙከራ ይጀምሩ።"
            : "Starter POS → Busy Café with Kitchen & Inventory → Multi-Branch. Pick the exact capacity you need."}
        </p>
      </div>

      <div className="landing-pricing-grid">
        {tiers.map((tier) => (
          <div
            key={tier.id}
            className={`landing-pricing-card ${tier.highlighted ? "highlighted" : ""}`}
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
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
                    }}
                  >
                    {tier.badge}
                  </div>
                )}
                <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--landing-border-active)" }}>
                  {tier.scope}
                </span>
              </div>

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

      {/* Explicit Limitations Comparison Table */}
      <div style={{ marginTop: 56, overflowX: "auto" }}>
        <h3 style={{ textAlign: "center", fontSize: 18, fontWeight: 700, marginBottom: 20, color: "var(--landing-text-title)" }}>
          {locale === "am" ? "የእቅዶች ዝርዝር ንጽጽር" : "Direct Resource & Feature Comparison"}
        </h3>
        <table className="landing-comparison-table">
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>{locale === "am" ? "አገልግሎት / ገደብ" : "Capacity / Limits"}</th>
              <th>{locale === "am" ? "Starter (2,500 ETB)" : "Starter (2,500 ETB)"}</th>
              <th>{locale === "am" ? "Busy Café (4,500 ETB)" : "Busy Café (4,500 ETB)"}</th>
              <th>{locale === "am" ? "Multi-Branch (8,500 ETB)" : "Multi-Branch (8,500 ETB)"}</th>
            </tr>
          </thead>
          <tbody>
            {comparisonRows.map((row, idx) => (
              <tr key={idx}>
                <td style={{ fontWeight: 600, color: "var(--landing-text-primary)" }}>{row.label}</td>
                <td>{row.starter}</td>
                <td style={{ fontWeight: 600, color: "var(--landing-border-active)" }}>{row.cafe}</td>
                <td>{row.hotel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
