import React from "react";

export type MenuPatternId =
  | "TIBEB"
  | "COFFEE"
  | "DOTS"
  | "HEXAGON"
  | "CHEVRON"
  | "GRID"
  | "MESOB"
  | "CROSS"
  | "DIAMOND"
  | "STRIPES"
  | "WAVE"
  | "AURORA"
  | "NONE";

export interface MenuBackgroundConfig {
  bgColor: string;
  bgColorLight?: string;
  bgOpacity: number; // 0 to 100
  pattern: MenuPatternId;
  patternCount?: number; // 2 to 200 (default 30) - Controls how many pattern tiles repeat across the UI
  isLightMode?: boolean; // Set to true when light mode is active
  fixed?: boolean; // When true (default true), background stays fixed and does not scroll with content
}

export const DEFAULT_MENU_BACKGROUND: MenuBackgroundConfig = {
  bgColor: "#080b14",
  bgColorLight: "#f8fafc",
  bgOpacity: 0,
  pattern: "NONE",
  patternCount: 0,
  isLightMode: true,
};

export const PATTERN_COUNT_PRESETS = [
  { count: 6, label: "6 (Minimal / Sparse)", labelAm: "6 (አነስተኛ / ሰፊ ክፍተት)" },
  { count: 12, label: "12 (Spacious)", labelAm: "12 (ሰፋ ያለ ክፍተት)" },
  { count: 20, label: "20 (Relaxed)", labelAm: "20 (መካከለኛ)" },
  { count: 30, label: "30 (Standard / Balanced)", labelAm: "30 (ተመጣጣኝ / መደበኛ)" },
  { count: 50, label: "50 (Dense Weave)", labelAm: "50 (ጥቅጥቅ ያለ)" },
  { count: 80, label: "80 (Fine Pattern)", labelAm: "80 (ደቃቅ ጥልፍ)" },
  { count: 120, label: "120 (Ultra Dense)", labelAm: "120 (በጣም ጥቅጥቅ ያለ)" },
];

export function isColorLight(hex?: string): boolean {
  if (!hex || typeof hex !== "string") return false;
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 155;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 155;
  }
  return false;
}

export const DARK_TO_LIGHT_BG_MAP: Record<string, string> = {
  "#080b14": "#f8fafc", // Obsidian -> Clean Minimalist Slate
  "#150e0a": "#faf6f0", // Warm Espresso -> Warm Macchiato Cream
  "#0a1128": "#f0f4f9", // Royal Navy -> Cool Frost Blue
  "#061a14": "#f0f7f4", // Highland Emerald -> Fresh Highland Mint
  "#14091e": "#f7f2fa", // Velvet Plum -> Soft Lavender Silk
};

export const LIGHT_TO_DARK_BG_MAP: Record<string, string> = {
  "#f8fafc": "#080b14",
  "#faf6f0": "#150e0a",
  "#f0f4f9": "#0a1128",
  "#f0f7f4": "#061a14",
  "#f7f2fa": "#14091e",
  "#ffffff": "#080b14",
};

export const BG_COLOR_PRESETS_DARK = [
  { id: "obsidian", label: "Obsidian Night", labelAm: "ጥቁር ኦብሲዲያን", hex: "#080b14", border: "#1e293b" },
  { id: "espresso", label: "Warm Espresso", labelAm: "ሞቅ ያለ እስፕሬሶ", hex: "#150e0a", border: "#382319" },
  { id: "navy", label: "Royal Navy", labelAm: "ሮያል ኔቪ", hex: "#0a1128", border: "#1c2a4f" },
  { id: "emerald", label: "Highland Emerald", labelAm: "ደጋማ ኤመራልድ", hex: "#061a14", border: "#113829" },
  { id: "plum", label: "Velvet Plum", labelAm: "ፕለም ሀምራዊ", hex: "#14091e", border: "#351a4d" },
];

export const BG_COLOR_PRESETS_LIGHT = [
  { id: "slate", label: "Minimalist Slate", labelAm: "ንጹሕ ስሌት (ብርሃን)", hex: "#f8fafc", border: "#cbd5e1" },
  { id: "cream", label: "Warm Macchiato Cream", labelAm: "ሞቅ ያለ ክሬም", hex: "#faf6f0", border: "#e2d9cf" },
  { id: "frost", label: "Cool Frost Blue", labelAm: "ቀዝቃዛ ውርጭ ሰማያዊ", hex: "#f0f4f9", border: "#cbd8e6" },
  { id: "mint", label: "Fresh Highland Mint", labelAm: "የደጋ ናና አረንጓዴ", hex: "#f0f7f4", border: "#c8dfd5" },
  { id: "lavender", label: "Soft Lavender Silk", labelAm: "የሐር ላቬንደር", hex: "#f7f2fa", border: "#ddd1ea" },
  { id: "pure-white", label: "Pure Snow White", labelAm: "ንጹሕ ነጭ", hex: "#ffffff", border: "#e2e8f0" },
];

export const BG_COLOR_PRESETS = [
  ...BG_COLOR_PRESETS_DARK,
  ...BG_COLOR_PRESETS_LIGHT,
];

export const MENU_PATTERNS: {
  id: MenuPatternId;
  label: string;
  labelAm: string;
  description: string;
}[] = [
  {
    id: "TIBEB",
    label: "Tibeb Heritage Weave",
    labelAm: "የጥበብ መስቀል እና አልማዝ ጥልፍ",
    description: "Authentic Ethiopian cross and diamond textile tapestry",
  },
  {
    id: "COFFEE",
    label: "Artisanal Buna Roast",
    labelAm: "የቡና ፍሬዎች ቅርጽ",
    description: "Stylized coffee beans celebrating Ethiopian coffee culture",
  },
  {
    id: "MESOB",
    label: "Ethiopian Mesob Weave",
    labelAm: "የባህላዊ መሶብ ጥልፍ",
    description: "Concentric circular spiral motifs celebrating Ethiopian shared dining",
  },
  {
    id: "CROSS",
    label: "Lalibela Heritage Cross",
    labelAm: "የላሊበላ ቅዱስ መስቀል",
    description: "Historic Ethiopian rock-hewn cross embroidery motifs",
  },
  {
    id: "CHEVRON",
    label: "Habesha Kemis Chevron",
    labelAm: "የሀበሻ ቀሚስ ሸንተረር",
    description: "Traditional zig-zag geometric embroidery border",
  },
  {
    id: "DIAMOND",
    label: "Harari Diamond Lattice",
    labelAm: "የሐረሪ አልማዝ ጥልፍ",
    description: "Intricate interlocking diamond facets and artisanal geometry",
  },
  {
    id: "HEXAGON",
    label: "Honeycomb Luxury",
    labelAm: "የማር ወለላ ቅንብር",
    description: "Geometric hospitality lattice with crisp interlocking facets",
  },
  {
    id: "DOTS",
    label: "Modern Dot Matrix",
    labelAm: "ዘመናዊ የነጥብ ሰንጠረዥ",
    description: "Minimalist subtle radial dot grid",
  },
  {
    id: "GRID",
    label: "Architectural Grid",
    labelAm: "የህንፃ ስዕላዊ መስመሮች",
    description: "Clean mathematical lines and blueprint structure",
  },
  {
    id: "STRIPES",
    label: "Diagonal Pinstripe",
    labelAm: "ዘመናዊ ሰያፍ ጥልፍ",
    description: "Sophisticated angled fine stripes for sleek modern bistros",
  },
  {
    id: "WAVE",
    label: "Blue Nile Ripples",
    labelAm: "የዓባይ ወንዝ ሞገድ",
    description: "Smooth flowing water waves reminiscent of Lake Tana and the Blue Nile",
  },
  {
    id: "AURORA",
    label: "Luminous Aurora Glow",
    labelAm: "የብርሃን ሞገድ",
    description: "Multi-point soft radiant atmospheric ambient wash",
  },
  {
    id: "NONE",
    label: "Flat / Clean Slate",
    labelAm: "ንጹሕ ዳራ",
    description: "No pattern, pure flat solid background color",
  },
];

/**
 * Generate CSS background styles for any container given config
 * Clean solid background without any pattern, count, or opacity overlays
 */
export function getMenuBackgroundStyle(config: MenuBackgroundConfig): React.CSSProperties {
  const { bgColor, bgColorLight, isLightMode } = config;

  // Determine active background color based on light mode
  let effectiveBgColor = bgColor;
  if (isLightMode) {
    if (bgColorLight) {
      effectiveBgColor = bgColorLight;
    } else if (isColorLight(bgColor)) {
      effectiveBgColor = bgColor;
    } else {
      const lower = (bgColor || "").toLowerCase();
      effectiveBgColor = DARK_TO_LIGHT_BG_MAP[lower] || "#f8fafc";
    }
  } else {
    // In dark mode: if the configured color was light, map it to dark
    if (isColorLight(bgColor)) {
      const lower = (bgColor || "").toLowerCase();
      effectiveBgColor = LIGHT_TO_DARK_BG_MAP[lower] || "#080b14";
    }
  }

  // Clean solid background without any pattern, count, or opacity overlays
  return {
    backgroundColor: effectiveBgColor,
    backgroundImage: "none",
    transition: "background-color 0.25s ease",
  };
}
