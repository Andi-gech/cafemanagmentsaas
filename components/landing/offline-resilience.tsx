"use client";

import { useLanguage } from "@/lib/i18n";
import { Wifi, WifiOff, ShieldCheck, RefreshCw, Smartphone, CreditCard, Banknote } from "lucide-react";

export default function OfflineResilienceSection() {
  const { locale } = useLanguage();

  return (
    <section className="landing-offline-section">
      <div className="landing-section-header">
        <div className="landing-section-tag">
          {locale === "am" ? "የአካባቢው እውነታና አስተማማኝነት" : "Built for Real-World Conditions"}
        </div>
        <h2 className="landing-section-title">
          {locale === "am"
            ? "ኢንተርኔት ቢቋረጥም ሽያጭዎ አይቆምም።"
            : "Never lose a sale when the internet drops."}
        </h2>
        <p className="landing-section-desc">
          {locale === "am"
            ? "በኢትዮጵያ ውስጥ የኔትወርክ መቆራረጥ የተለመደ ነው። CaféOS ያለ ኢንተርኔት በካሳዎ ላይ ትዕዛዞችን እንዲመዘግቡና ኔትወርክ ሲመለስ በራሱ እንዲያመሳስል ተደርጎ የተሰራ ነው።"
            : "Internet drops shouldn't stop your cashiers from serving customers. CaféOS queues orders locally on device and automatically syncs to the cloud the moment connectivity restores."}
        </p>
      </div>

      <div className="landing-offline-grid">
        {/* Offline Status Demo Card */}
        <div className="landing-offline-status-card">
          <div className="offline-modes-toggle">
            <div className="offline-mode-badge online">
              <span className="status-dot online"></span>
              <Wifi size={14} />
              <span>{locale === "am" ? "ኢንተርኔት ሲኖር: በቀጥታ ይገናኛል" : "Online: Cloud Synced"}</span>
            </div>
            <div className="offline-mode-badge offline">
              <span className="status-dot offline"></span>
              <WifiOff size={14} />
              <span>{locale === "am" ? "ኢንተርኔት ሲቋረጥ: በስልኩ/ካሳው ላይ ይቀመጣል" : "Offline: Local Queue Active"}</span>
            </div>
          </div>

          <div className="offline-explanation">
            <div className="offline-benefit-item">
              <div className="offline-icon-wrap">
                <RefreshCw size={18} />
              </div>
              <div>
                <h4>{locale === "am" ? "ራስ-ሰር ማመሳሰል (Zero Data Loss)" : "Automatic Background Sync"}</h4>
                <p>
                  {locale === "am"
                    ? "ኔትወርክ እንደተመለሰ የተመዘገቡት ትዕዛዞች ያለ ምንም የሰው ጣልቃገብነት በቀጥታ ወደ ዋናው ዳታቤዝ ይገባሉ።"
                    : "No manual file exports or re-entry. Queued orders silently reconcile with sequence safety."}
                </p>
              </div>
            </div>

            <div className="offline-benefit-item">
              <div className="offline-icon-wrap">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h4>{locale === "am" ? "የተጠበቀ የካሳ ሂሳብ (Tamper-Resistant Drawer)" : "Tamper-Resistant Drawer Audits"}</h4>
                <p>
                  {locale === "am"
                    ? "ከመስመር ውጭ የተሸጡ ደረሰኞች አይሰረዙም፤ የፈረቃ መጨረሻ Z-Report ትክክለኛውን ገቢ ያሳያል።"
                    : "Offline receipts are sequentially numbered and cryptographically hashed to prevent cash skimming."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Local Tender Support Card */}
        <div className="landing-tender-card">
          <h3 className="tender-card-title">
            {locale === "am" ? "ለሀገር ውስጥ ክፍያዎች ሙሉ ድጋፍ" : "Native Ethiopian Payment Reconciliation"}
          </h3>
          <p className="tender-card-desc">
            {locale === "am"
              ? "በጥሬ ገንዘብ፣ በቴሌብር እና በሲቢኢ ብር የተከፈሉ ሂሳቦችን ለይቶ በማስቀመጥ የፈረቃ ማጠቃለያን ቀላል ያደርጋል።"
              : "Reconcile mixed tender shifts seamlessly. Track Cash, Telebirr, and CBE Birr separately with no end-of-day guesswork."}
          </p>

          <div className="tender-pills">
            <div className="tender-pill">
              <Banknote size={16} className="tender-icon cash" />
              <div>
                <span className="tender-name">{locale === "am" ? "ጥሬ ገንዘብ (Cash)" : "Cash Tender"}</span>
                <span className="tender-sub">{locale === "am" ? "የካሳ መሳቢያ ቁጥጥር" : "Shift drawer balance"}</span>
              </div>
            </div>

            <div className="tender-pill">
              <Smartphone size={16} className="tender-icon telebirr" />
              <div>
                <span className="tender-name">Telebirr</span>
                <span className="tender-sub">{locale === "am" ? "በQR ወይም በስልክ ቁጥር" : "Direct QR pay & transfer"}</span>
              </div>
            </div>

            <div className="tender-pill">
              <CreditCard size={16} className="tender-icon cbe" />
              <div>
                <span className="tender-name">CBE Birr</span>
                <span className="tender-sub">{locale === "am" ? "የንግድ ባንክ ሞባይል ክፍያ" : "Commercial Bank of Ethiopia"}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
