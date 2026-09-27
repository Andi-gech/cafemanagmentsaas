"use client";

import { useLanguage } from "@/lib/i18n";
import { PackageCheck, ArrowDownRight, QrCode, Smartphone, ChefHat, Check, AlertCircle } from "lucide-react";

export default function InventoryFeatureSection() {
  const { locale } = useLanguage();

  const inventoryRows = [
    {
      item: locale === "am" ? "የተቆላ የቡና ፍሬ (Coffee Beans)" : "Roast Coffee Beans",
      unit: "kg",
      opening: "25.0",
      received: "+10.0",
      used: "-18.5",
      waste: "-0.5",
      expected: "16.0",
      actual: "15.2",
      variance: "-0.8 kg",
      variancePct: "-5.0%",
      status: "warning",
    },
    {
      item: locale === "am" ? "የላም ወተት (Fresh Milk)" : "Fresh Pasteurized Milk",
      unit: "L",
      opening: "40.0",
      received: "+20.0",
      used: "-48.0",
      waste: "-1.0",
      expected: "11.0",
      actual: "11.0",
      variance: "0.0 L",
      variancePct: "0.0%",
      status: "ok",
    },
    {
      item: locale === "am" ? "የጥብስ ስጋ (Selected Beef)" : "Selected Beef (Tibs)",
      unit: "kg",
      opening: "30.0",
      received: "+15.0",
      used: "-26.0",
      waste: "-1.5",
      expected: "17.5",
      actual: "16.9",
      variance: "-0.6 kg",
      variancePct: "-3.4%",
      status: "warning",
    },
  ];

  const qrSteps = [
    { step: "1", title: locale === "am" ? "QR መቃኘት" : "Scan QR", desc: locale === "am" ? "በጠረጴዛው ላይ ያለውን ስቲከር መቃኘት" : "Guests scan the table sticker" },
    { step: "2", title: locale === "am" ? "ምናሌ ማየት" : "View Menu", desc: locale === "am" ? "በፎቶና ዋጋ አማርኛ/እንግሊዝኛ" : "Bilingual photos & ETB prices" },
    { step: "3", title: locale === "am" ? "ትዕዛዝ ማስተላለፍ" : "Send Order", desc: locale === "am" ? "በቀጥታ ወደ ማብሰያ ክፍል ይገባል" : "Rings straight up on the KDS" },
    { step: "4", title: locale === "am" ? "ሂሳብ መክፈል" : "Pay Bill", desc: locale === "am" ? "በቴሌብር ወይም ሲቢኢ ብር" : "Instant Telebirr or CBE Birr" },
  ];

  return (
    <section id="inventory" className="landing-inventory-section">
      <div className="landing-section-header">
        <div className="landing-section-tag">
          {locale === "am" ? "የትርፍ እና የብክነት ቁጥጥር" : "Profitability & Stock Control"}
        </div>
        <h2 className="landing-section-title">
          {locale === "am"
            ? "እያንዳንዱ ጥሬ እቃ የት እንደገባ በትክክል ይወቁ።"
            : "Know what you bought, what you used, what you wasted, and what you have left."}
        </h2>
        <p className="landing-section-desc">
          {locale === "am"
            ? "የምግብ አሰራር ቀመር (Recipe Depletion) እያንዳንዱ ማኪያቶ ወይም ምግብ ሲሸጥ የሚወስደውን ግብአት በራስ-ሰር ይቀንሳል። የቀኑ መጨረሻ ቆጠራ ልዩነቶችን (Variance) ያጋልጣል።"
            : "Automatic recipe depletion deducts grams and liters with every ring-up. End-of-shift physical counts expose theft and portion drift instantly."}
        </p>
      </div>

      {/* Static Transparent Ledger Table */}
      <div className="landing-ledger-card">
        <div className="ledger-card-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <PackageCheck size={18} style={{ color: "var(--landing-border-active)" }} />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--landing-text-title)" }}>
              {locale === "am" ? "የቀን ማጠቃለያ የክምችት ኦዲት (Daily Stock Audit)" : "Daily Shift Closing Inventory Variance"}
            </h3>
          </div>
          <span style={{ fontSize: 12, color: "var(--landing-text-muted)" }}>
            {locale === "am" ? "ቀመር: መነሻ + ግዢ - ሽያጭ - ብክነት = የሚጠበቅ" : "Formula: Opening + In - Sold - Waste = Expected"}
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="landing-ledger-table">
            <thead>
              <tr>
                <th style={{ textAlign: "left" }}>{locale === "am" ? "የእቃው ስም" : "Ingredient"}</th>
                <th>{locale === "am" ? "መነሻ" : "Opening"}</th>
                <th>{locale === "am" ? "ግዢ" : "Purchases"}</th>
                <th>{locale === "am" ? "የተሸጠ" : "Used (Sales)"}</th>
                <th>{locale === "am" ? "ብክነት" : "Waste"}</th>
                <th>{locale === "am" ? "የሚጠበቅ" : "Expected"}</th>
                <th>{locale === "am" ? "በቆጠራ" : "Actual Count"}</th>
                <th>{locale === "am" ? "ልዩነት (Variance)" : "Variance"}</th>
              </tr>
            </thead>
            <tbody>
              {inventoryRows.map((row, idx) => (
                <tr key={idx}>
                  <td style={{ fontWeight: 600, color: "var(--landing-text-primary)" }}>{row.item}</td>
                  <td>{row.opening} {row.unit}</td>
                  <td style={{ color: "var(--landing-border-active)" }}>{row.received}</td>
                  <td style={{ color: "#ef4444" }}>{row.used}</td>
                  <td>{row.waste}</td>
                  <td style={{ fontWeight: 600 }}>{row.expected} {row.unit}</td>
                  <td style={{ fontWeight: 700, color: "var(--landing-text-title)" }}>{row.actual} {row.unit}</td>
                  <td>
                    <span className={`variance-pill ${row.status}`}>
                      {row.variance} ({row.variancePct})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* QR Self-Order Pipeline */}
      <div className="landing-qr-flow-card">
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div
            style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.5px",
            color: "var(--landing-border-active)",
            marginBottom: 6,
          }}
        >
          <QrCode size={14} />
          <span>{locale === "am" ? "የጠረጴዛ ላይ QR አሰራር" : "QR Table Ordering Flow"}</span>
        </div>
        <h3 style={{ fontSize: 20, fontWeight: 800, margin: 0, color: "var(--landing-text-title)" }}>
          {locale === "am" ? "ስካን → ትዕዛዝ → ወጥ ቤት → ክፍያ" : "Scan → Order → Kitchen → Pay"}
        </h3>
        <p style={{ fontSize: 13.5, color: "var(--landing-text-muted)", marginTop: 6, maxWidth: 520, margin: "6px auto 0" }}>
          {locale === "am"
            ? "ደንበኞች አስተናጋጅ ሳይጠብቁ በራሳቸው ስልክ ምናሌ ማየትና በቴሌብር መክፈል ይችላሉ።"
            : "Eliminate bottleneck table visits during rush hours. Give guests full transparency on their active order."}
        </p>
      </div>

      <div className="landing-qr-steps-grid">
        {qrSteps.map((item, idx) => (
          <div key={idx} className="qr-step-box">
            <span className="qr-step-number">{item.step}</span>
            <h4 className="qr-step-title">{item.title}</h4>
            <p className="qr-step-desc">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
    </section>
  );
}
