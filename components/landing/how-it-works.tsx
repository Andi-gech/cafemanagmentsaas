"use client";

import { useLanguage } from "@/lib/i18n";
import { Coffee, Utensils, CheckCircle, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function HowItWorksSection() {
  const { locale } = useLanguage();

  const steps = [
    {
      num: "01",
      icon: Coffee,
      title: locale === "am" ? "የካፌዎን መለያ ያዘጋጁ" : "1. Set up your café workspace",
      time: locale === "am" ? "2 ደቂቃ" : "2 mins",
      desc:
        locale === "am"
          ? "ስምዎን፣ ቅርንጫፍዎን እና የሰራተኞችን (ካሳ፣ አስተናጋጅ፣ ወጥ ቤት) ሚና ያስገቡ።"
          : "Add your café name, branch location, and invite your cashiers, baristas, and floor staff with custom role permissions.",
    },
    {
      num: "02",
      icon: Utensils,
      title: locale === "am" ? "ምግብና መጠጦችን በብር ዋጋ ይመዝግቡ" : "2. Add your menu & prices",
      time: locale === "am" ? "3 ደቂቃ" : "3 mins",
      desc:
        locale === "am"
          ? "ማኪያቶ፣ ቁርስ፣ ምሳና ጭማቂዎችን በፎቶና በብር ዋጋ ያስገቡ። የጾም ምግብ መለያዎችን ያዘጋጁ።"
          : "Upload your coffee, breakfast, mains, and drinks with ETB prices, Amharic labels, recipe ingredient links, and fasting (Ye-Tsom) tags.",
    },
    {
      num: "03",
      icon: CheckCircle,
      title: locale === "am" ? "ትዕዛዝ መቀበል እና መሸጥ ይጀምሩ" : "3. Start taking orders & serving",
      time: locale === "am" ? "ወዲያውኑ" : "Instant",
      desc:
        locale === "am"
          ? "ካሳውን ይክፈቱ፣ ጠረጴዛዎችን ይምረጡ፣ ደረሰኝ ያትሙ እና ክፍያዎችን በቴሌብር፣ ሲቢኢ ብር ወይም በጥሬ ገንዘብ ይቀበሉ።"
          : "Open the register on any tablet, phone, or PC. Ring up items, send tickets straight to the kitchen screen, and settle checks.",
    },
  ];

  return (
    <section id="how-it-works" className="landing-how-section">
      <div className="landing-section-header">
        <div className="landing-section-tag">
          {locale === "am" ? "ቀላል አሰራር" : "Quick Setup"}
        </div>
        <h2 className="landing-section-title">
          {locale === "am" ? "በጥቂት ደቂቃዎች ውስጥ ስራ ይጀምሩ" : "Up and running in less than 5 minutes"}
        </h2>
        <p className="landing-section-desc">
          {locale === "am"
            ? "ውስብስብ ጭነት ወይም የቴክኒክ ባለሙያ አያስፈልግም። ከስልክዎ፣ ከታብሌትዎ ወይም ከኮምፒውተርዎ ላይ ወዲያው መጠቀም ይጀምሩ።"
            : "No complex hardware installation or IT consultants required. Runs instantly in any modern browser on phones, tablets, or touchscreen POS tills."}
        </p>
      </div>

      <div className="landing-how-grid">
        {steps.map((step, idx) => {
          const IconComp = step.icon;
          return (
            <div key={idx} className="landing-how-card">
              <div className="how-card-header">
                <span className="how-card-step">{step.num}</span>
                <span className="how-card-time">{step.time}</span>
              </div>
              <div className="how-card-icon">
                <IconComp size={22} />
              </div>
              <h3 className="how-card-title">{step.title}</h3>
              <p className="how-card-desc">{step.desc}</p>
            </div>
          );
        })}
      </div>

      <div style={{ textAlign: "center", marginTop: 36 }}>
        <Link href="/sign-up?plan=cafe" className="landing-btn-primary">
          <span>{locale === "am" ? "አሁኑኑ በነፃ ይሞክሩ" : "Get Started For Free"}</span>
          <ArrowRight size={15} />
        </Link>
      </div>
    </section>
  );
}
