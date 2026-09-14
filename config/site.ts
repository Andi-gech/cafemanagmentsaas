export interface SiteConfig {
  name: string;
  description: string;
  url: string;
  ogImage: string;
  links: {
    github?: string;
    docs?: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    primaryCta: { label: string; href: string };
    secondaryCta: { label: string; href: string };
  };
  features: {
    icon: string;
    title: string;
    description: string;
  }[];
  pricing: {
    title: string;
    subtitle: string;
    tiers: {
      id: string;
      name: string;
      badge?: string;
      price: string;
      interval: string;
      description: string;
      features: string[];
      cta: { label: string; href: string };
      highlighted?: boolean;
    }[];
  };
}

export const siteConfig: SiteConfig = {
  name: "CaféOS",
  description: "The modern multi-tenant operating system for high-volume cafés, roasteries, and restaurants.",
  url: "https://cafemanagmentsaas.vercel.app",
  ogImage: "/og.png",
  links: {
    github: "https://github.com",
    docs: "/docs",
  },
  hero: {
    badge: "SaaS Operating System for Cafés & Restaurants",
    title: "The Operating System for Modern Cafés & Restaurants",
    subtitle: "Speed-first POS register, live table floor plans, dynamic customer QR menus with Telebirr pay-at-table, and zero-paper kitchen screens.",
    primaryCta: { label: "Launch Your Café", href: "/sign-up?plan=cafe" },
    secondaryCta: { label: "Open Register", href: "/dashboard" },
  },
  features: [
    {
      icon: "UtensilsCrossed",
      title: "Dynamic Menu & QR Ready",
      description: "Set up dishes with photos, ETB pricing (fixed & by-weight), Amharic Ge'ez script, Fasting (Ye-Tsom) modes, and generate table QR codes.",
    },
    {
      icon: "LayoutGrid",
      title: "Interactive Floor & Tables",
      description: "Manage Patio, Indoors, and VIP sections with real-time seating status, capacity tracking, and individual table QR stickers.",
    },
    {
      icon: "Store",
      title: "High-Speed POS Register",
      description: "Engineered for rush-hour baristas and servers with sub-second order entry, automatic 15% VAT, and cash/Telebirr check settlement.",
    },
    {
      icon: "Monitor",
      title: "Paperless Kitchen Display (KDS)",
      description: "Cut expensive thermal paper roll waste by 90% with color-coded ticket timers and tap-to-bump stations for kitchen, bar, and butchery.",
    },
    {
      icon: "Smartphone",
      title: "Instant Table Self-Checkout",
      description: "Guests scan the table QR code, view their live bill as dishes are rung up, and pay directly via Telebirr or CBE Birr.",
    },
    {
      icon: "Shield",
      title: "Multi-Branch Tenant Isolation",
      description: "Manage multiple café branches under one account with sovereign URLs (/w/[slug]), staff access control, and independent menus.",
    },
  ],
  pricing: {
    title: "Transparent Subscription Tiers",
    subtitle: "Start with a 7-day free trial or select flexible monthly or yearly pro workspaces.",
    tiers: [
      {
        id: "free",
        name: "Free Trial",
        badge: "7 Days Free",
        price: "$0",
        interval: "for 7 days",
        description: "Full starter access to test workspaces and team collaboration.",
        features: [
          "1 Primary organization workspace",
          "Up to 5 team members",
          "Standard analytics & dashboard",
          "Community support",
        ],
        cta: { label: "Start Free Trial", href: "/sign-up?plan=free" },
      },
      {
        id: "monthly",
        name: "Monthly Pro",
        badge: "Most Popular",
        price: "$29",
        interval: "/ month",
        description: "Complete business capabilities for scaling startups and fast-moving teams.",
        features: [
          "Unlimited organization workspaces",
          "Unlimited team members",
          "Advanced role-based permissions",
          "Custom branding & color palettes",
          "Priority email & chat support",
        ],
        cta: { label: "Upgrade to Pro", href: "/sign-up?plan=monthly" },
        highlighted: true,
      },
      {
        id: "yearly",
        name: "Yearly Pro",
        badge: "Best Value",
        price: "$240",
        interval: "/ year",
        description: "Save over 30% annually with high-volume scaling and dedicated assistance.",
        features: [
          "Everything in Monthly Pro",
          "Save over 30% per year",
          "Dedicated integration guidance",
          "Early access to new features",
          "99.9% uptime SLA",
        ],
        cta: { label: "Get Yearly Access", href: "/sign-up?plan=yearly" },
      },
    ],
  },
};
