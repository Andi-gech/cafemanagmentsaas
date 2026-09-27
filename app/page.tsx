import "@/app/landing.css";
import LandingNavbar from "@/components/landing/navbar";
import HeroSection from "@/components/landing/hero";
import ProblemSection from "@/components/landing/problem";
import FeaturesSection from "@/components/landing/features";
import HowItWorksSection from "@/components/landing/how-it-works";
import InventoryFeatureSection from "@/components/landing/inventory-feature";
import OfflineResilienceSection from "@/components/landing/offline-resilience";
import PricingSection from "@/components/landing/pricing";
import FaqSection from "@/components/landing/faq";
import FinalCtaSection from "@/components/landing/final-cta";
import LandingFooter from "@/components/landing/footer";
import { siteConfig } from "@/config/site";

export const metadata = {
  title: `${siteConfig.name} | Run your café from one system`,
  description: siteConfig.description,
};

export default function LandingPage() {
  return (
    <div className="landing-page">
      <LandingNavbar />
      <main>
        <HeroSection />
        <ProblemSection />
        <FeaturesSection />
        <HowItWorksSection />
        <InventoryFeatureSection />
        <OfflineResilienceSection />
        <PricingSection />
        <FaqSection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}
