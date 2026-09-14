export type PlanId = "free" | "monthly" | "yearly" | "starter" | "cafe" | "hotel";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  price: number;
  currency: string;
  currencySymbol: string;
  interval: string;
  maxOrganizations: number;
  maxSeats: number;
  description: string;
  features: string[];
}

export const SUBSCRIPTION_CONFIG: {
  defaultCurrency: string;
  defaultCurrencySymbol: string;
  plans: Record<PlanId, PlanDefinition>;
} = {
  defaultCurrency: "ETB",
  defaultCurrencySymbol: "ETB ",
  plans: {
    free: {
      id: "free",
      name: "Free 7-Day Trial",
      price: 0,
      currency: "ETB",
      currencySymbol: "ETB ",
      interval: "7 days",
      maxOrganizations: 1,
      maxSeats: 5,
      description: "Full platform access to explore everything for 7 days. No payment required.",
      features: [
        "Full platform access for 7 days",
        "1 Organization workspace",
        "Up to 5 team members",
        "Standard dashboard & analytics",
        "Community support",
      ],
    },
    monthly: {
      id: "monthly",
      name: "1 Month Pro",
      price: 4500,
      currency: "ETB",
      currencySymbol: "ETB ",
      interval: "month",
      maxOrganizations: 3,
      maxSeats: 15,
      description: "Flexible monthly subscription with complete business management tools.",
      features: [
        "Up to 3 simultaneous POS counter registers",
        "Kitchen Display System (KDS) with audio bell",
        "Recipe ingredient depletion & closing inventory",
        "Automated Orthodox fasting meal filters",
      ],
    },
    yearly: {
      id: "yearly",
      name: "Yearly Pro",
      price: 45000,
      currency: "ETB",
      currencySymbol: "ETB ",
      interval: "year",
      maxOrganizations: 5,
      maxSeats: 25,
      description: "Save 2 full months annually with high-volume scaling.",
      features: [
        "Everything in 1 Month Pro",
        "Save over 15% annually",
        "Dedicated account assistance",
        "Custom integrations guidance",
      ],
    },
    starter: {
      id: "starter",
      name: "Starter Register",
      price: 2500,
      currency: "ETB",
      currencySymbol: "ETB ",
      interval: "month",
      maxOrganizations: 1,
      maxSeats: 3,
      description: "Essential speed till & shift drawer reconciliation for single-counter cafés and juice bars.",
      features: [
        "1 High-speed counter POS register",
        "End-of-shift Z-Report & drawer audit",
        "ESC/POS thermal receipt printing",
        "Telebirr, CBE Birr & cash reconciliation",
        "Offline-resilient order queueing",
      ],
    },
    cafe: {
      id: "cafe",
      name: "Busy Café & Bar",
      price: 4500,
      currency: "ETB",
      currencySymbol: "ETB ",
      interval: "month",
      maxOrganizations: 3,
      maxSeats: 15,
      description: "Complete kitchen routing, raw ingredient depletion, and loss prevention for busy venues.",
      features: [
        "Up to 3 simultaneous POS counter registers",
        "Kitchen Display System (KDS) with audio bell",
        "Recipe ingredient depletion & closing inventory",
        "Automated Orthodox fasting meal filters",
        "Butchery carcass scale & shrinkage intake log",
        "Anti-theft supervisor PIN void guard",
      ],
    },
    hotel: {
      id: "hotel",
      name: "Grand Hotel & Lodge",
      price: 8500,
      currency: "ETB",
      currencySymbol: "ETB ",
      interval: "month",
      maxOrganizations: 10,
      maxSeats: 50,
      description: "Multi-outlet operations linking hotel room folios, front-desk registries, and restaurant POS.",
      features: [
        "Everything in Busy Café & Bar",
        "Front Desk & Room Inventory Rack",
        "National Digital ID (Fayda) guest registration",
        "Cross-outlet guest room folio billing",
        "Direct online guest room booking portal",
        "Multi-branch master financial audit",
      ],
    },
  },
};
