"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { ChevronDown } from "lucide-react";

export default function FaqSection() {
  const { locale } = useLanguage();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: locale === "am" ? "ኢንተርኔት ቢቋረጥ ሽያጭ ማካሄድ ይቻላል?" : "What happens if our internet connection cuts out?",
      a:
        locale === "am"
          ? "አዎ፣ በእርግጠኝነት። CaféOS ከመስመር ውጭ (Offline) ትዕዛዞችን በስልኩ ወይም በኮምፒውተሩ ላይ በአስተማማኝ ሁኔታ ያስቀምጣል። ኢንተርኔት ሲመለስ ሁሉም ሽያጮች በራስ-ሰር ከዋናው ዳታቤዝ ጋር ይመሳሰላሉ።"
          : "Yes. CaféOS is designed for real-world network drops. Cashiers can continue ringing up sales without interruption. Orders queue locally on the device and silently sync to the cloud the instant your connection restores.",
    },
    {
      q:
        locale === "am"
          ? "ቫት (VAT)፣ ቶት (TOT) እና የአገልግሎት ክፍያ ማስተካከል ይቻላል?"
          : "Can we configure custom tax rates, VAT, TOT, and service charges?",
      a:
        locale === "am"
          ? "አዎ። በእርስዎ ንግድ ፈቃድ እና የኢትዮጵያ ገቢዎች ደንብ መሰረት 15% ቫት፣ 2% ወይም 10% ቶት፣ እንዲሁም የሰርቪስ ቻርጅ እንደ ምርጫዎ ማብራት፣ ማጥፋት ወይም ማስተካከል ይችላሉ።"
          : "Yes. You have complete control over your tax structure. Configure 15% VAT, 2% or 10% TOT, or customizable service charges per outlet. Item receipts clearly display Subtotal, Tax breakdown, and Total.",
    },
    {
      q: locale === "am" ? "አዳዲስ ገንዘብ ተቀባዮችን (ካሼሮችን) ለማሰልጠን ምን ያህል ጊዜ ይወስዳል?" : "How easy is it for new cashiers to learn?",
      a:
        locale === "am"
          ? "በጣም ቀላል ነው። በታብሌት ወይም በሞባይል ስክሪን ላይ የሚሰራ ንክኪ-ተኮር (Touch-first) በይነገጽ ያለው ሲሆን፤ አዲስ ካሼር በ15 ደቂቃ ስልጠና ውስጥ በፍጥነት ትዕዛዝ መመዝገብ ይችላል።"
          : "Most cashiers master the POS register in under 15 minutes. The interface uses clear categories, visual touch buttons, and simple check settlement designed for high-stress rush hours.",
    },
    {
      q:
        locale === "am"
          ? "የትኞቹ የደረሰኝ ማተሚያዎች (Printers) እና መሳሪያዎች ይሰራሉ?"
          : "What hardware and receipt printers are supported?",
      a:
        locale === "am"
          ? "CaféOS በማንኛውም ስልክ፣ ታብሌት፣ ላፕቶፕ ወይም የንክኪ POS ተርሚናል ላይ ይሰራል። የደረሰኝ ማተሚያዎችን በሚመለከት መደበኛ 80mm እና 58mm ESC/POS ቴርማል ፕሪንተሮችን (በUSB፣ LAN ወይም Bluetooth) ይደግፋል።"
          : "CaféOS works on any device with a browser: Android tablets, iPads, PCs, and touch POS terminals. For printing, it supports standard 80mm and 58mm thermal receipt printers via USB, Network/LAN, and Bluetooth.",
    },
    {
      q:
        locale === "am"
          ? "በርካታ የካፌ ቅርንጫፎችን በአንድ መለያ ማስተዳደር ይቻላል?"
          : "Can we manage multiple café branches from a single account?",
      a:
        locale === "am"
          ? "አዎ። ባለቤቶች ሁሉንም ቅርንጫፎች ከአንድ ማዕከላዊ ዳሽቦርድ መከታተል ይችላሉ። እያንዳንዱ ቅርንጫፍ ራሱን የቻለ ካሳ፣ የወጥ ቤት ስክሪን፣ ሰራተኞች እና የክምችት ዝውውር ይኖረዋል።"
          : "Yes. Multi-branch support lets owners oversee consolidated sales, stock levels, and daily revenue across all locations from one master account, while each branch operates its own independent tills and kitchen queues.",
    },
    {
      q: locale === "am" ? "የቴሌብር እና ሲቢኢ ብር ክፍያ እንዴት ይረጋገጣል?" : "How do Telebirr and CBE Birr payments work at checkout?",
      a:
        locale === "am"
          ? "ካሼሩ በካሳው ላይ 'Telebirr' ወይም 'CBE Birr' ሲመርጥ የክፍያ ማረጋገጫ ቁጥር (Transaction Ref) መዝግቦ ደረሰኝ መስጠት ይችላል። ደንበኞች በጠረጴዛ QR ኮድ ሲከፍሉም በቀጥታ በስልካቸው ማጠናቀቅ ይችላሉ።"
          : "Cashiers can tender payments as Telebirr or CBE Birr with optional transaction reference logging. Alternatively, guests scanning the table QR code can view their real-time tally and settle digitally.",
    },
  ];

  return (
    <section id="faq" className="landing-faq-section">
      <div className="landing-section-header">
        <div className="landing-section-tag">{locale === "am" ? "የተለመዱ ጥያቄዎች" : "FAQ"}</div>
        <h2 className="landing-section-title">
          {locale === "am" ? "የካፌ ባለቤቶች በተደጋጋሚ የሚጠይቁን" : "Frequently Asked Questions"}
        </h2>
        <p className="landing-section-desc">
          {locale === "am"
            ? "ስለ አሰራሩ፣ ስለ ክፍያዎችና ስለ ቴክኒካል ሁኔታዎች ግልጽ ምላሾች።"
            : "Clear answers about operations, hardware, taxation, and reliability."}
        </p>
      </div>

      <div className="landing-faq-list">
        {faqs.map((faq, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={idx} className={`landing-faq-item ${isOpen ? "open" : ""}`}>
              <button
                type="button"
                className="faq-question-btn"
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                aria-expanded={isOpen}
              >
                <span>{faq.q}</span>
                <ChevronDown
                  size={18}
                  style={{
                    transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.2s ease",
                    color: "var(--landing-border-active)",
                    flexShrink: 0,
                  }}
                />
              </button>
              {isOpen && (
                <div className="faq-answer-content">
                  <p>{faq.a}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
