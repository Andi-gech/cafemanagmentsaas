"use client";

import { useLanguage } from "@/lib/i18n";
import { ArrowRight, CheckCircle2, ShieldCheck, Zap } from "lucide-react";
import Link from "next/link";

export default function FinalCtaSection() {
  const { locale } = useLanguage();

  return (
    <section className="landing-final-cta-section">
      <div className="landing-final-cta-card">
        {/* Metric proof strip */}
        <div className="final-metrics-strip">
          <div className="metric-col">
            <span className="metric-val">25,000+</span>
            <span className="metric-label">{locale === "am" ? "የተስተናገዱ ትዕዛዞች" : "Orders Processed"}</span>
          </div>
          <div className="metric-divider"></div>
          <div className="metric-col">
            <span className="metric-val">120+</span>
            <span className="metric-label">{locale === "am" ? "ንቁ ጠረጴዛዎች" : "Active Tables"}</span>
          </div>
          <div className="metric-divider"></div>
          <div className="metric-col">
            <span className="metric-val">100%</span>
            <span className="metric-label">{locale === "am" ? "የፈረቃ ሂሳብ ቁጥጥር" : "Shift Balance Accuracy"}</span>
          </div>
        </div>

        <h2 className="final-cta-title">
          {locale === "am"
            ? "ካፌዎን በዘመናዊ መንገድ ለማስተዳደር ዝግጁ ኖት?"
            : "Ready to run your café without the chaos?"}
        </h2>

        <p className="final-cta-desc">
          {locale === "am"
            ? "የ7 ቀናት ነፃ ሙከራዎን ዛሬውኑ ይጀምሩ። ክሬዲት ካርድ አያስፈልግም። በ5 ደቂቃ ውስጥ ካሳዎን ከፍተው ሽያጭ መመዝገብ ይችላሉ።"
            : "Start your 7-day free trial today. No credit card required. Have your menu, tables, and register live in under 5 minutes."}
        </p>

        <div className="final-cta-actions">
          <Link href="/sign-up?plan=cafe" className="landing-btn-primary" style={{ padding: "12px 28px", fontSize: 15 }}>
            <span>{locale === "am" ? "የነፃ ሙከራ ጀምር" : "Start Free 7-Day Trial"}</span>
            <ArrowRight size={16} />
          </Link>
          <Link href="/sign-in?email=demo@cafeos.app" className="landing-btn-secondary" style={{ padding: "12px 24px" }}>
            <span>{locale === "am" ? "የሙከራ አካውንት ተመልከት" : "Explore Live Demo"}</span>
          </Link>
        </div>

        <div className="final-guarantees">
          <div className="guarantee-item">
            <CheckCircle2 size={14} className="guarantee-icon" />
            <span>{locale === "am" ? "ክሬዲት ካርድ አያስፈልግም" : "No credit card required"}</span>
          </div>
          <div className="guarantee-item">
            <ShieldCheck size={14} className="guarantee-icon" />
            <span>{locale === "am" ? "በማንኛውም ሰዓት ማቆም ይቻላል" : "Cancel anytime in 1 click"}</span>
          </div>
          <div className="guarantee-item">
            <Zap size={14} className="guarantee-icon" />
            <span>{locale === "am" ? "በአዲስ አበባ የቀጥታ ድጋፍ" : "Addis Ababa local support"}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
