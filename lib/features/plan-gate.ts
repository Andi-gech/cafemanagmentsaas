import { Subscription } from "@/lib/subscriptions";

export type HospitalityPlanTier = "starter" | "cafe" | "hotel";

export interface PlanCapabilities {
  tier: HospitalityPlanTier;
  tierName: string;
  planNameEn: string;
  tierNameAm: string;
  priceETB: number;
  maxRegisters: number;
  hasKds: boolean;
  hasInventory: boolean;
  hasButchery: boolean;
  hasRooms: boolean;          // Hotel Lodging, Front Desk, Fayda ID, Room Folios
  hasRoomService: boolean;    // In-room dining routing & room folio charge
  hasOnlineBooking: boolean;  // Public guest booking portal
  canUpgradeToHotel: boolean; // Needs upgrade to access hotel
}

/**
 * Check whether a plan is a Grand Hotel & Lodge tier
 */
export function isHotelPlan(plan?: string | null): boolean {
  if (!plan) return false;
  const p = plan.toLowerCase().trim();
  return p === "hotel" || p === "hotel-lodge" || p === "yearly";
}

/**
 * Check whether a plan is at least a Busy Café & Bar tier
 */
export function isCafePlan(plan?: string | null): boolean {
  if (!plan) return false;
  const p = plan.toLowerCase().trim();
  return isHotelPlan(p) || p === "cafe" || p === "pro-cafe" || p === "monthly";
}

/**
 * Check whether a plan is a Starter Register tier
 */
export function isStarterPlan(plan?: string | null): boolean {
  if (!plan) return true;
  const p = plan.toLowerCase().trim();
  return p === "starter" || p === "free";
}

/**
 * Resolve the complete plan capabilities for a tenant based on their subscription
 * and optional organization metadata overrides.
 */
export function getTenantPlanCapabilities(
  subscription?: any,
  org?: any
): PlanCapabilities {
  const plan = subscription?.plan || org?.metadata?.planTier || org?.type || "cafe";

  if (isHotelPlan(plan)) {
    return {
      tier: "hotel",
      tierName: "Grand Hotel & Lodge",
      planNameEn: "Grand Hotel & Lodge",
      tierNameAm: "ግራንድ ሆቴል እና ሎጅ",
      priceETB: 8500,
      maxRegisters: Infinity,
      hasKds: true,
      hasInventory: true,
      hasButchery: true,
      hasRooms: true,
      hasRoomService: true,
      hasOnlineBooking: true,
      canUpgradeToHotel: false,
    };
  }

  if (isCafePlan(plan)) {
    return {
      tier: "cafe",
      tierName: "Busy Café & Bar",
      planNameEn: "Busy Café & Bar",
      tierNameAm: "ፈጣን ካፌና ሬስቶራንት",
      priceETB: 4500,
      maxRegisters: 3,
      hasKds: true,
      hasInventory: true,
      hasButchery: true,
      hasRooms: false,
      hasRoomService: false,
      hasOnlineBooking: false,
      canUpgradeToHotel: true,
    };
  }

  // Fallback: Starter Register
  return {
    tier: "starter",
    tierName: "Starter Register",
    planNameEn: "Starter Register",
    tierNameAm: "የመጀመሪያ ካሳ",
    priceETB: 2500,
    maxRegisters: 1,
    hasKds: false,
    hasInventory: false,
    hasButchery: false,
    hasRooms: false,
    hasRoomService: false,
    hasOnlineBooking: false,
    canUpgradeToHotel: true,
  };
}
