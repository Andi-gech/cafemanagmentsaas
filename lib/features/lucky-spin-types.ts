export type PrizeType =
  | "FREE_DRINK"
  | "FREE_DESSERT"
  | "FREE_FOOD"
  | "DISCOUNT_PERCENT"
  | "CUSTOM";

export interface LuckyPrize {
  id: string;
  title: string;
  titleAm?: string;
  type: PrizeType;
  discountPercent?: number;
  weight: number; // Probability weight (1 to 100)
  color: string; // Hex color for wheel segment
  textColor?: string;
  icon: string; // e.g. "coffee", "cake", "utensils", "percent", "sparkles", "glass-water"
  active: boolean;
  maxDailyClaims?: number;
  instructionsEn?: string;
  instructionsAm?: string;
}

export interface LuckySpinConfig {
  organizationId: string;
  organizationSlug: string;
  enabled: boolean;
  minSpendETB: number; // Default: 1500 ETB
  voucherExpiryDays: number; // Default: 7 days
  prizes: LuckyPrize[];
  updatedAt: Date | string;
}

export interface LuckySpinCode {
  id: string;
  code: string; // e.g. "SPIN-8F29K"
  organizationId: string;
  organizationSlug: string;
  billAmountETB: number;
  tableNumber?: string;
  orderId?: string;
  issuedByStaff?: string;
  status: "ACTIVE" | "SPUN" | "EXPIRED";
  spunAt?: Date | string;
  wonPrizeId?: string;
  wonPrizeTitle?: string;
  prizeClaimCode?: string;
  expiresAt: Date | string;
  createdAt: Date | string;
}

export interface PrizeClaim {
  id: string;
  claimCode: string; // e.g. "PRIZE-99A1X"
  spinCode: string;
  organizationId: string;
  organizationSlug: string;
  prizeId: string;
  prizeTitle: string;
  prizeTitleAm?: string;
  prizeType: PrizeType;
  discountPercent?: number;
  tableNumber?: string;
  status: "UNCLAIMED" | "REDEEMED" | "EXPIRED";
  redeemedAt?: Date | string;
  redeemedByStaffId?: string;
  redeemedByStaffName?: string;
  expiresAt: Date | string;
  createdAt: Date | string;
}

export const DEFAULT_LUCKY_PRIZES: LuckyPrize[] = [
  {
    id: "prize-buna",
    title: "Free Traditional Buna ☕",
    titleAm: "ነጻ ባህላዊ ቡና ☕",
    type: "FREE_DRINK",
    weight: 35,
    color: "#854d0e", // amber-800
    textColor: "#ffffff",
    icon: "coffee",
    active: true,
    instructionsEn: "Show this voucher to your waiter to get a complimentary traditional Ethiopian coffee ceremony cup.",
    instructionsAm: "ይህንን ቫውቸር ለአስተናጋጁ በማሳየት አንድ ነጻ ባህላዊ ቡና ያግኙ።",
  },
  {
    id: "prize-sambusa",
    title: "Free Crispy Sambusa 🥟",
    titleAm: "ነጻ ጥርት ያለ ሳምቡሳ 🥟",
    type: "FREE_FOOD",
    weight: 25,
    color: "#d97706", // amber-600
    textColor: "#ffffff",
    icon: "utensils",
    active: true,
    instructionsEn: "Complimentary vegetable or meat sambusa with your order.",
    instructionsAm: "ከምግብዎ ጋር ነጻ የአትክልት ወይም የስጋ ሳምቡሳ ይውሰዱ።",
  },
  {
    id: "prize-dessert",
    title: "Free Slice of Cake 🍰",
    titleAm: "ነጻ ኬክ / ጣፋጭ 🍰",
    type: "FREE_DESSERT",
    weight: 15,
    color: "#ec4899", // pink-500
    textColor: "#ffffff",
    icon: "cake",
    active: true,
    instructionsEn: "Enjoy a complimentary slice of our signature house pastry or dessert.",
    instructionsAm: "የቤታችን ልዩ ኬክ ወይም ጣፋጭ በነጻ ይቅመሱ።",
  },
  {
    id: "prize-discount-10",
    title: "10% Off Next Meal 🏷️",
    titleAm: "10% ቅናሽ በሚቀጥለው ጉብኝት 🏷️",
    type: "DISCOUNT_PERCENT",
    discountPercent: 10,
    weight: 15,
    color: "#059669", // emerald-600
    textColor: "#ffffff",
    icon: "percent",
    active: true,
    instructionsEn: "10% discount on your next visit (valid for 7 days).",
    instructionsAm: "ለቀጣይ ጉብኝትዎ 10% ቅናሽ (ለ7 ቀናት የሚያገለግል)።",
  },
  {
    id: "prize-juice",
    title: "Free Fresh Juice 🍹",
    titleAm: "ነጻ የተፈጥሮ ጭማቂ 🍹",
    type: "FREE_DRINK",
    weight: 8,
    color: "#3b82f6", // blue-500
    textColor: "#ffffff",
    icon: "glass-water",
    active: true,
    instructionsEn: "Complimentary seasonal fresh fruit juice or mocktail.",
    instructionsAm: "የተመረጠ ነጻ የፍራፍሬ ጭማቂ ወይም ሞክቴል።",
  },
  {
    id: "prize-tibs-upgrade",
    title: "Free Shekla Tibs Upgrade 🥩",
    titleAm: "ነጻ የሸክላ ጥብስ ማሻሻያ 🥩",
    type: "FREE_FOOD",
    weight: 2,
    color: "#dc2626", // red-600
    textColor: "#ffffff",
    icon: "sparkles",
    active: true,
    instructionsEn: "Jackpot! Upgrade any meat dish to premium sizzle Shekla Tibs on the house.",
    instructionsAm: "ጃክፖት! የሚወዱትን የስጋ ምግብ ወደ ልዩ የሸክላ ጥብስ በነጻ ያሳድጉ።",
  },
];

/**
 * Automatically re-distributes remaining weight across other active prizes
 * so that the sum of all active prize weights is ALWAYS exactly 100%.
 */
export function autoBalancePrizeWeights(
  prizes: LuckyPrize[],
  targetPrizeId: string,
  newWeight: number
): LuckyPrize[] {
  const activePrizes = prizes.filter((p) => p.active);
  if (activePrizes.length <= 1) {
    return prizes.map((p) => (p.id === targetPrizeId ? { ...p, weight: 100 } : p));
  }

  const otherActive = activePrizes.filter((p) => p.id !== targetPrizeId);
  const otherCount = otherActive.length;

  // Clamp target weight so every other active prize has at least 1%
  const maxAllowed = 100 - otherCount;
  const clampedWeight = Math.max(1, Math.min(maxAllowed, Math.round(newWeight)));

  const remaining = 100 - clampedWeight;
  const currentOtherSum = otherActive.reduce((acc, p) => acc + (p.weight || 1), 0);

  // Reserve 1 for each other active prize
  const R_prime = remaining - otherCount;

  // Distribute R_prime using Largest Remainder Method
  const shares = otherActive.map((p) => {
    const proportion = currentOtherSum > 0 ? (p.weight || 1) / currentOtherSum : 1 / otherCount;
    const exact = proportion * R_prime;
    const floor = Math.floor(exact);
    return {
      id: p.id,
      floor,
      remainder: exact - floor,
    };
  });

  const totalFloors = shares.reduce((acc, s) => acc + s.floor, 0);
  const discrepancy = R_prime - totalFloors;

  // Sort by remainder descending
  const sortedShares = [...shares].sort((a, b) => b.remainder - a.remainder);
  const bonusIds = new Set<string>();
  for (let i = 0; i < discrepancy && i < sortedShares.length; i++) {
    bonusIds.add(sortedShares[i].id);
  }

  const newWeightMap = new Map<string, number>();
  newWeightMap.set(targetPrizeId, clampedWeight);

  for (const s of shares) {
    const finalW = 1 + s.floor + (bonusIds.has(s.id) ? 1 : 0);
    newWeightMap.set(s.id, finalW);
  }

  return prizes.map((p) => {
    if (!p.active) return p;
    return {
      ...p,
      weight: newWeightMap.get(p.id) ?? p.weight,
    };
  });
}

/**
 * Balances weights of all active prizes equally so the sum is exactly 100%
 */
export function balancePrizesEqually(prizes: LuckyPrize[]): LuckyPrize[] {
  const activePrizes = prizes.filter((p) => p.active);
  if (activePrizes.length === 0) return prizes;

  const count = activePrizes.length;
  const base = Math.floor(100 / count);
  let remainder = 100 % count;

  return prizes.map((p) => {
    if (!p.active) return p;
    const bonus = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder--;
    return { ...p, weight: base + bonus };
  });
}

