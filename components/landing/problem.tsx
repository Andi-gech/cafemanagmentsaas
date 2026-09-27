"use client";

import { useLanguage } from "@/lib/i18n";
import { XCircle, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function ProblemSection() {
  const { locale } = useLanguage();

  const painPoints = [
    {
      title: locale === "am" ? "የጠፉ ወረቀቶችና የተምታታ ትዕዛዝ" : "Lost paper tickets & kitchen chaos",
      desc:
        locale === "am"
          ? "በወረቀት የተፃፉ ትዕዛዞች ማብሰያ ክፍል ሳይደርሱ ይጠፋሉ፤ ሰራተኞች በስራ ጫና ሰዓት ይደናገራሉ።"
          : "Handwritten paper slips get lost or stained. Waiters run back and forth asking kitchen status.",
    },
    {
      title: locale === "am" ? "የጥሬ እቃዎች ስርቆትና ብክነት" : "Untracked shrinkage & ingredient waste",
      desc:
        locale === "am"
          ? "የቡና ፍሬ፣ ወተት እና ስጋ ምን ያህል እንደወጣ እና እንደባከነ በግምት እንጂ በቁጥር አይታወቅም።"
          : "Coffee beans, meat, and milk vanish without audit logs. You only notice discrepancies at month-end.",
    },
    {
      title: locale === "am" ? "የፈረቃ ሂሳብ ጉድለትና የተሳሳተ ደረሰኝ" : "Shift cash drawer shortages & errors",
      desc:
        locale === "am"
          ? "ቀኑ ሲያልቅ ጥሬ ገንዘብና የቴሌብር ገቢ አይገጥምም፤ ባለቤቱ ልዩነቱን ከኪሱ ይሸፍናል።"
          : "Cash drawer totals don't match Telebirr SMS alerts, leading to mistrust and unrecoverable revenue leaks.",
    },
  ];

  const solutions = [
    {
      title: locale === "am" ? "ወረቀት አልባ የወጥ ቤት ማሳያ (KDS)" : "Real-time kitchen order queue",
      desc:
        locale === "am"
          ? "ትዕዛዝ በካሳው ሲመዘገብ ወዲያው በማብሰያ ክፍሉ ስክሪን ላይ በሰከንድ ሰዓት ቆጣሪ ይታያል።"
          : "Every drink and meal rings up instantly on barista and cook screens with color-coded timers.",
    },
    {
      title: locale === "am" ? "የቀመር ጥሬ እቃ ቅነሳና የብክነት ቁጥጥር" : "Automated recipe depletion & stock audit",
      desc:
        locale === "am"
          ? "እያንዳንዱ ማኪያቶ ወይም ምግብ ሲሸጥ የተጠቀመው ግብአት ከክምችቱ ላይ በቀጥታ ይቀነሳል።"
          : "Each macchiato, burger, and tibs automatically deducts raw beans and meat with variance tracking.",
    },
    {
      title: locale === "am" ? "የተጠቃለለ Z-Report እና ፈጣን ማጠቃለያ" : "Instant shift Z-report & tender balance",
      desc:
        locale === "am"
          ? "የጥሬ ገንዘብ፣ የቴሌብርና የሲቢኢ ብር ሽያጭ በሰከንዶች ውስጥ ተመሳክሮ ሪፖርት ይወጣል።"
          : "Reconcile Cash, Telebirr, and CBE Birr in seconds. Cashiers hand over shifts with zero ambiguity.",
    },
  ];

  return (
    <section className="landing-problem-section">
      <div className="landing-section-header">
        <div className="landing-section-tag">
          {locale === "am" ? "የካፌዎች እውነተኛ ፈተና" : "The Operational Reality"}
        </div>
        <h2 className="landing-section-title">
          {locale === "am"
            ? "ካፌዎን በደብተር፣ በዋትስአፕና በተበታተነ ሲስተም መምራት ያቁሙ።"
            : "Stop managing your café with notebooks, WhatsApp messages, and disconnected tools."}
        </h2>
        <p className="landing-section-desc">
          {locale === "am"
            ? "ስኬታማ ካፌዎች ከትዕዛዝ እስከ ወጥ ቤት፣ ከክምችት እስከ ክፍያ ሁሉንም በአንድ ሲስተም ያስተሳስራሉ።"
            : "Running a profitable café requires connecting your front counter, kitchen, raw stock, and payments into one single source of truth."}
        </p>
      </div>

      <div className="landing-comparison-grid">
        {/* The Pain / Old Way */}
        <div className="landing-comparison-card pain">
          <div className="comparison-card-header">
            <div className="comparison-badge pain">
              <AlertTriangle size={13} />
              <span>{locale === "am" ? "የድሮው አሰራር (ውጥረትና ብክነት)" : "The Old Way (Manual & Leaky)"}</span>
            </div>
            <h3 className="comparison-card-title">
              {locale === "am" ? "በደብተርና በወረቀት ደረሰኝ ሲሰራ" : "Paper slips, manual math, and blind stock"}
            </h3>
          </div>
          <div className="comparison-list">
            {painPoints.map((item, idx) => (
              <div key={idx} className="comparison-item pain">
                <XCircle size={18} className="comparison-icon pain" />
                <div>
                  <h4 className="comparison-item-title">{item.title}</h4>
                  <p className="comparison-item-desc">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* The Solution / With CaféOS */}
        <div className="landing-comparison-card solution">
          <div className="comparison-card-header">
            <div className="comparison-badge solution">
              <CheckCircle2 size={13} />
              <span>{locale === "am" ? "በCaféOS ሲሰራ (ቀላልና ቁጥጥር ያለው)" : "With CaféOS (Unified & Controlled)"}</span>
            </div>
            <h3 className="comparison-card-title">
              {locale === "am" ? "ሁሉም ነገር በአንድ ስክሪን ላይ ሲጣመር" : "One synchronized system from counter to kitchen"}
            </h3>
          </div>
          <div className="comparison-list">
            {solutions.map((item, idx) => (
              <div key={idx} className="comparison-item solution">
                <CheckCircle2 size={18} className="comparison-icon solution" />
                <div>
                  <h4 className="comparison-item-title">{item.title}</h4>
                  <p className="comparison-item-desc">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
