"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { authClient } from "@/lib/auth-client";

export interface OrganizationBranding {
  id: string;
  name: string;
  logo: string;
  themeColor: string;
  secondaryColor?: string;
  themeMode: string;
  tagline: string;
  openingTime?: string;
  closingTime?: string;
  managerPin?: string;
  menuBgColor?: string;
  menuBgColorLight?: string;
  menuBgOpacity?: number;
  menuBgPattern?: string;
  menuPatternCount?: number;
}

interface BrandingContextType {
  branding: OrganizationBranding | null;
  loading: boolean;
  refreshBranding: () => Promise<void>;
  setBrandingLocally: (brand: OrganizationBranding) => void;
}

const BrandingContext = createContext<BrandingContextType>({
  branding: null,
  loading: true,
  refreshBranding: async () => {},
  setBrandingLocally: () => {},
});

function applyThemeVariables(primary: string, secondary?: string) {
  if (typeof document === "undefined" || !primary) return;

  const root = document.documentElement;

  // --- Primary accent color ---
  let hex = primary.replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const r = parseInt(hex.substring(0, 2), 16) || 54;
  const g = parseInt(hex.substring(2, 4), 16) || 200;
  const b = parseInt(hex.substring(4, 6), 16) || 25;

  root.style.setProperty("--accent", primary);
  root.style.setProperty("--accent-hover", "#2ea114");
  root.style.setProperty("--border-focus", primary);
  root.style.setProperty("--accent-glow", `rgba(${r}, ${g}, ${b}, 0.25)`);
  root.style.setProperty("--accent-subtle", `rgba(${r}, ${g}, ${b}, 0.08)`);
  root.style.setProperty(
    "--gradient-brand",
    `linear-gradient(135deg, ${primary} 0%, rgba(${r}, ${g}, ${b}, 0.8) 100%)`
  );

  try {
    localStorage.setItem("cafeos_cached_accent", primary);
  } catch (e) {}

  // --- Secondary color (sets --purple and --purple-subtle) ---
  const sec = secondary && secondary.startsWith("#") ? secondary : null;
  if (sec) {
    let shex = sec.replace("#", "");
    if (shex.length === 3) shex = shex.split("").map((c) => c + c).join("");
    const sr = parseInt(shex.substring(0, 2), 16) || 139;
    const sg = parseInt(shex.substring(2, 4), 16) || 92;
    const sb = parseInt(shex.substring(4, 6), 16) || 246;
    root.style.setProperty("--purple", sec);
    root.style.setProperty("--purple-subtle", `rgba(${sr}, ${sg}, ${sb}, 0.1)`);
    try {
      localStorage.setItem("cafeos_cached_purple", sec);
    } catch (e) {}
  } else {
    // Reset to defaults
    root.style.setProperty("--purple", "#8b5cf6");
    root.style.setProperty("--purple-subtle", "rgba(139, 92, 246, 0.1)");
  }
}

export function BrandingProvider({
  children,
  initialBranding,
}: {
  children: React.ReactNode;
  initialBranding?: OrganizationBranding | null;
}) {
  const activeOrg = (authClient as any).useActiveOrganization?.() ?? { data: null };
  const currentOrg = activeOrg?.data;

  const [branding, setBranding] = useState<OrganizationBranding | null>(initialBranding || null);
  const [loading, setLoading] = useState(!initialBranding);

  // Immediately apply initial branding on mount
  useEffect(() => {
    if (initialBranding?.themeColor) {
      applyThemeVariables(initialBranding.themeColor, initialBranding.secondaryColor);
    }
  }, [initialBranding]);

  const fetchBranding = useCallback(async () => {
    const targetOrgId = currentOrg?.id || initialBranding?.id;
    if (!targetOrgId) {
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(
        `/api/organization/customization?organizationId=${encodeURIComponent(targetOrgId)}`,
        {
          headers: {
            "x-organization-id": targetOrgId,
          },
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.organization) {
          setBranding(data.organization);
          applyThemeVariables(
            data.organization.themeColor || "#36c819",
            data.organization.secondaryColor || undefined
          );
        }
      }
    } catch (e) {
      console.error("Failed to load branding:", e);
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id, initialBranding?.id]);

  // Only fetch on client if initialBranding was not provided by server
  useEffect(() => {
    if (!initialBranding?.themeColor && currentOrg?.id) {
      fetchBranding();
    }
  }, [initialBranding?.themeColor, currentOrg?.id, fetchBranding]);

  const setBrandingLocally = (brand: OrganizationBranding) => {
    setBranding(brand);
    applyThemeVariables(brand.themeColor || "#36c819", brand.secondaryColor || undefined);
  };

  return (
    <BrandingContext.Provider
      value={{
        branding,
        loading,
        refreshBranding: fetchBranding,
        setBrandingLocally,
      }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export const useBranding = () => useContext(BrandingContext);
