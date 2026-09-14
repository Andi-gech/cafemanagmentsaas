export type HospitalityRole = "owner" | "manager" | "reception" | "cashier" | "kitchen";

export interface RoleDefinition {
  id: HospitalityRole;
  labelEn: string;
  labelAm: string;
  shortDescEn: string;
  shortDescAm: string;
  badgeBg: string;
  badgeColor: string;
  badgeBorder?: string;
  defaultPath: string;
  allowedSubpaths: string[];
}

export const HOSPITALITY_ROLES: Record<HospitalityRole, RoleDefinition> = {
  owner: {
    id: "owner",
    labelEn: "Property Owner",
    labelAm: "የድርጅቱ ባለቤት",
    shortDescEn: "Full workspace sovereignty, billing, fleet management, and legal authority.",
    shortDescAm: "ሙሉ የስራ ቦታ ቁጥጥር፣ የክፍያ እቅዶች፣ የሰራተኞች አስተዳደርና የህጋዊ ስልጣን።",
    badgeBg: "rgba(245, 158, 11, 0.15)",
    badgeColor: "#f59e0b",
    badgeBorder: "rgba(245, 158, 11, 0.3)",
    defaultPath: "/dashboard",
    allowedSubpaths: [
      "/dashboard",
      "/pos",
      "/kds",
      "/reception",
      "/tables",
      "/menu",
      "/inventory",
      "/z-reports",
      "/analytics",
      "/organization",
      "/billing",
      "/settings",
    ],
  },
  manager: {
    id: "manager",
    labelEn: "Floor / Shift Manager",
    labelAm: "የፈረቃ ስራ አስኪያጅ",
    shortDescEn: "Operations, analytics, Z-reports, menu pricing, inventory, tables, POS, and KDS.",
    shortDescAm: "የዕለት ስራዎች፣ የሽያጭ ሪፖርት፣ የዋጋ ማስተካከያ፣ የዕቃ ክምችት፣ ጠረጴዛዎች እና ካሳ።",
    badgeBg: "rgba(59, 130, 246, 0.15)",
    badgeColor: "#3b82f6",
    badgeBorder: "rgba(59, 130, 246, 0.3)",
    defaultPath: "/dashboard",
    allowedSubpaths: [
      "/dashboard",
      "/pos",
      "/kds",
      "/reception",
      "/tables",
      "/menu",
      "/inventory",
      "/z-reports",
      "/analytics",
      "/organization",
      "/settings",
    ],
  },
  reception: {
    id: "reception",
    labelEn: "Front Desk & Reception",
    labelAm: "የፊት ዴስክና እንግዳ ተቀባይ",
    shortDescEn: "Hotel room folios, guest check-in/out, key assignments, and dining reservations.",
    shortDescAm: "የሆቴል ክፍሎች መመዝገቢያ፣ እንግዳ መቀበያና መሸኛ፣ እና የጠረጴዛ ቦታ ማስያዣ።",
    badgeBg: "rgba(139, 92, 246, 0.15)",
    badgeColor: "#8b5cf6",
    badgeBorder: "rgba(139, 92, 246, 0.3)",
    defaultPath: "/reception",
    allowedSubpaths: [
      "/reception",
      "/tables",
      "/settings",
    ],
  },
  cashier: {
    id: "cashier",
    labelEn: "POS Cashier / Server",
    labelAm: "አስተናጋጅ / ገንዘብ ያዥ (ካሳ)",
    shortDescEn: "Speed till order entry, table service calls, bill settlement, and shift float counting.",
    shortDescAm: "ፈጣን ትዕዛዝ መመዝገቢያ፣ የደንበኛ ጠረጴዛ ጥሪዎች፣ ክፍያ መቀበያ እና የካሳ ፈረቃ።",
    badgeBg: "rgba(16, 185, 129, 0.15)",
    badgeColor: "#10b981",
    badgeBorder: "rgba(16, 185, 129, 0.3)",
    defaultPath: "/pos",
    allowedSubpaths: [
      "/pos",
      "/tables",
      "/menu",
      "/settings",
    ],
  },
  kitchen: {
    id: "kitchen",
    labelEn: "Kitchen Chef & Barista",
    labelAm: "ሼፍ / የወጥ ቤትና ባር ሰራተኛ",
    shortDescEn: "Kitchen Display System (KDS), ticket bump stations, and ingredient availability.",
    shortDescAm: "የወጥ ቤት ስክሪን (KDS)፣ የትዕዛዝ ዝግጅት፣ እና የምግብ ዝርዝር መቆጣጠሪያ።",
    badgeBg: "rgba(249, 115, 22, 0.15)",
    badgeColor: "#f97316",
    badgeBorder: "rgba(249, 115, 22, 0.3)",
    defaultPath: "/kds",
    allowedSubpaths: [
      "/kds",
      "/menu",
      "/settings",
    ],
  },
};

/**
 * Normalizes legacy roles ("admin", "member", "server", "chef") to canonical HospitalityRole.
 */
export function normalizeRole(role?: string | null): HospitalityRole {
  if (!role) return "cashier";
  const r = role.toLowerCase().trim();
  if (r === "owner") return "owner";
  if (r === "manager" || r === "admin") return "manager";
  if (r === "reception" || r === "frontdesk") return "reception";
  if (r === "cashier" || r === "server" || r === "member" || r === "waiter") return "cashier";
  if (r === "kitchen" || r === "chef" || r === "cook") return "kitchen";
  return "cashier";
}

/**
 * Normalizes a single role or an array of roles, deduplicating and returning canonical HospitalityRole[].
 */
export function normalizeRoles(roles?: string | string[] | null | undefined): HospitalityRole[] {
  if (!roles) return ["cashier"];
  const list = Array.isArray(roles) ? roles : [roles];
  const unique = new Set<HospitalityRole>();
  for (const r of list) {
    if (r) {
      unique.add(normalizeRole(r));
    }
  }
  return unique.size > 0 ? Array.from(unique) : ["cashier"];
}

/**
 * Verifies if any of the given roles is allowed to access a specific subpath.
 */
export function canAccessPage(roles: string | string[] | null | undefined, subpath: string): boolean {
  const normList = normalizeRoles(roles);
  if (normList.includes("owner")) return true;

  // Clean subpath e.g. "/pos" or "/inventory"
  const clean = subpath.split("?")[0].replace(/\/+$/, "") || "/dashboard";

  return normList.some((r) => {
    const def = HOSPITALITY_ROLES[r];
    return def?.allowedSubpaths.some(
      (allowed) => clean === allowed || clean.startsWith(allowed + "/")
    );
  });
}

/**
 * Returns the unified set of allowed subpaths across all assigned roles.
 */
export function getAllowedSubpaths(roles: string | string[] | null | undefined): string[] {
  const normList = normalizeRoles(roles);
  if (normList.includes("owner")) {
    return HOSPITALITY_ROLES.owner.allowedSubpaths;
  }
  const set = new Set<string>();
  for (const r of normList) {
    const def = HOSPITALITY_ROLES[r];
    if (def) {
      for (const p of def.allowedSubpaths) {
        set.add(p);
      }
    }
  }
  return Array.from(set);
}

/**
 * Get default landing destination for a user holding one or more roles.
 * Priority order: owner > manager > reception > cashier > kitchen.
 */
export function getDefaultLandingPath(roles?: string | string[] | null | undefined, orgSlug?: string): string {
  const normList = normalizeRoles(roles);
  const slug = orgSlug || "workspace";

  const priorityOrder: HospitalityRole[] = ["owner", "manager", "reception", "cashier", "kitchen"];
  for (const p of priorityOrder) {
    if (normList.includes(p)) {
      return `/w/${slug}${HOSPITALITY_ROLES[p].defaultPath}`;
    }
  }
  return `/w/${slug}/pos`;
}

/**
 * Permission check helpers supporting multiple roles
 */
export function canManageBilling(roles?: string | string[] | null): boolean {
  return normalizeRoles(roles).includes("owner");
}

export function canManageTeam(roles?: string | string[] | null): boolean {
  return normalizeRoles(roles).includes("owner");
}

export function canViewTeam(roles?: string | string[] | null): boolean {
  const list = normalizeRoles(roles);
  return list.includes("owner") || list.includes("manager");
}

export function canConfigureFiscal(roles?: string | string[] | null): boolean {
  const list = normalizeRoles(roles);
  return list.includes("owner") || list.includes("manager");
}

export function canAccessInventory(roles?: string | string[] | null): boolean {
  const list = normalizeRoles(roles);
  return list.includes("owner") || list.includes("manager");
}

export function canAccessZReports(roles?: string | string[] | null): boolean {
  const list = normalizeRoles(roles);
  return list.includes("owner") || list.includes("manager");
}
