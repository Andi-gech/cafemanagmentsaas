import "@/app/landing.css";
import LandingNavbar from "@/components/landing/navbar";
import HeroSection from "@/components/landing/hero";
import FeaturesSection from "@/components/landing/features";
import PricingSection from "@/components/landing/pricing";
import LandingFooter from "@/components/landing/footer";
import { siteConfig } from "@/config/site";

export const metadata = {
  title: `${siteConfig.name} | Café & Restaurant Operating System`,
  description: siteConfig.description,
};

export default function LandingPage() {
  return (
    <div className="landing-page">
      <LandingNavbar />
      <main>
        <HeroSection />
        <FeaturesSection />
        <PricingSection />
      </main>
      <LandingFooter />
    </div>
  );
}
