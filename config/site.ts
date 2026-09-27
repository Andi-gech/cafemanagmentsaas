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
  description: "Run your café from one system. High-speed POS, paperless kitchen routing, real-time inventory loss prevention, and Telebirr pay-at-table.",
  url: "https://cafemanagmentsaas.vercel.app",
  ogImage: "/og.png",
  links: {
    docs: "/docs",
  },
  hero: {
    badge: "Built for Ethiopian Cafés, Roasteries & Restaurants",
    title: "Run your café from one system.",
    subtitle: "POS • Kitchen • Inventory • QR Ordering • Payments",
    primaryCta: { label: "Start 7-Day Free Trial", href: "/sign-up?plan=cafe" },
    secondaryCta: { label: "Try Live Demo", href: "#demo-preview" },
  },
  features: [
    {
      icon: "Store",
      title: "Fast Counter POS Till",
      description: "Built for rapid order entry during busy morning and lunch rushes. Instant check settlement with cash, Telebirr, and CBE Birr.",
    },
    {
      icon: "Monitor",
      title: "Paperless Kitchen Screens (KDS)",
      description: "Replace lost paper tickets with clear digital order queues, item prep timers, and dedicated barista and kitchen bump stations.",
    },
    {
      icon: "UtensilsCrossed",
      title: "Recipe Depletion & Inventory",
      description: "Know what you bought, what you used, what you wasted, and what you have left. Stop inventory shrinkage before it hurts your profit.",
    },
    {
      icon: "Smartphone",
      title: "QR Table Menu & Self-Pay",
      description: "Customers scan table QR codes, view bilingual Amharic & English menus, track their live bill, and pay directly via Telebirr or CBE Birr.",
    },
    {
      icon: "LayoutGrid",
      title: "Interactive Tables & Floor Plan",
      description: "Real-time seating status for Patio, Indoors, and VIP sections. Merge tables, split checks, and track table turnover speed.",
    },
    {
      icon: "Shield",
      title: "Multi-Branch Management",
      description: "Each branch gets its own private workspace, menu, and shift records. Owners monitor consolidated sales and stock from anywhere.",
    },
  ],
  pricing: {
    title: "Simple, Predictable Pricing",
    subtitle: "Start with a 7-day free trial. No credit card required. Upgrade or cancel anytime.",
    tiers: [
      {
        id: "starter",
        name: "Starter Register",
        badge: "Single Counter",
        price: "2,500 ETB",
        interval: "/ month",
        description: "Essential speed-till and shift drawer reconciliation for single-counter coffee shops and juice bars.",
        features: [
          "1 Counter POS register",
          "Up to 5 staff accounts",
          "Shift drawer audit & Z-Report",
          "ESC/POS thermal receipt printing",
          "Cash, Telebirr & CBE Birr reconciliation",
          "Offline-resilient order queueing",
        ],
        cta: { label: "Start Free Trial", href: "/sign-up?plan=starter" },
      },
      {
        id: "cafe",
        name: "Busy Café & Restaurant",
        badge: "Most Popular",
        price: "4,500 ETB",
        interval: "/ month",
        description: "Complete kitchen routing, raw ingredient depletion, and loss prevention for busy food and beverage venues.",
        features: [
          "Up to 3 simultaneous POS registers",
          "Kitchen Display Screen (KDS) with sound alert",
          "Recipe ingredient depletion & closing variance",
          "Interactive table map & table QR ordering",
          "Supervisor PIN void & anti-theft guards",
          "Fasting (Ye-Tsom) menu filter toggle",
        ],
        cta: { label: "Start Free Trial", href: "/sign-up?plan=cafe" },
        highlighted: true,
      },
      {
        id: "hotel",
        name: "Multi-Branch & Roastery",
        badge: "Full Scale",
        price: "8,500 ETB",
        interval: "/ month",
        description: "Multi-outlet operations, warehouse transfers, consolidated analytics, and optional hotel room folio dining integration.",
        features: [
          "Unlimited POS registers & branches",
          "Centralized chain analytics & inventory transfers",
          "Charge-to-room folio dining settlement (Hotel PMS)",
          "Tax reporting and CSV exports for accountants",
          "Priority WhatsApp & on-site support in Addis",
          "99.9% uptime reliability guarantee",
        ],
        cta: { label: "Start Free Trial", href: "/sign-up?plan=hotel" },
      },
    ],
  },
};
