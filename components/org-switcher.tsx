"use client";

import { useState, useRef, useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { Building2, ChevronDown, Plus, Check } from "lucide-react";

import { useRouter, usePathname } from "next/navigation";
import { useBranding } from "@/components/branding-provider";
import { useTenant } from "@/components/tenant-provider";
import { useLanguage } from "@/lib/i18n";

export default function OrgSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const tenant = useTenant();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { branding } = useBranding();

  const [organizations, setOrganizations] = useState<any[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [canCreateOrganization, setCanCreateOrganization] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);

  // Safely fallback to Better Auth client hooks if needed
  const activeOrgHook = (authClient as any).useActiveOrganization?.() ?? { data: null };
  const listOrgsHook = (authClient as any).useListOrganizations?.() ?? { data: [] };

  const fetchOrgs = async () => {
    try {
      const res = await fetch("/api/organization/list");
      if (res.ok) {
        const data = await res.json();
        if (typeof data.canCreateOrganization === "boolean") {
          setCanCreateOrganization(data.canCreateOrganization);
        }
        if (Array.isArray(data.organizations) && data.organizations.length > 0) {
          setOrganizations(data.organizations);
          setActiveOrgId(tenant?.org?.id || data.activeOrganizationId || data.organizations[0]?.id);
          return;
        }
      }
    } catch (e) {
      console.error("Failed to load organizations from API:", e);
    }
    // Fallback to hook data if API call failed
    const hookData = listOrgsHook?.data;
    if (Array.isArray(hookData) && hookData.length > 0) {
      const flattened = hookData.map((o: any) => Array.isArray(o) ? o[0] : o).filter(Boolean);
      setOrganizations(flattened);
      setActiveOrgId(tenant?.org?.id || activeOrgHook?.data?.id || flattened[0]?.id);
    }
  };

  useEffect(() => {
    fetchOrgs().finally(() => setLoading(false));
  }, [tenant?.org?.id]);

  const current =
    tenant?.org ||
    organizations.find((o) => o.id === activeOrgId || o.slug === tenant?.org?.slug) ||
    organizations[0] ||
    activeOrgHook?.data;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const switchOrg = async (targetOrg: any) => {
    const orgId = typeof targetOrg === "string" ? targetOrg : targetOrg.id;
    const foundOrg = typeof targetOrg === "string" ? organizations.find((o) => o.id === targetOrg) : targetOrg;
    const orgSlug = foundOrg?.slug || orgId;
    try {
      // Set active organization cookie immediately
      document.cookie = `active_org_id=${encodeURIComponent(orgId)}; path=/; max-age=31536000; SameSite=Lax`;

      // Trigger Better Auth's setActive in background if supported
      try {
        (authClient as any).organization?.setActive?.({ organizationId: orgId });
      } catch {}

      // Call server endpoint to update session & sync cookies
      await fetch("/api/organization/set-active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: orgId }),
      });
    } catch (err) {
      console.error("Error switching organization:", err);
    }
    setOpen(false);

    // Switch smoothly to the target workspace route
    const match = pathname.match(/^\/w\/[^/]+(\/.*)?$/);
    const subRoute = match ? match[1] || "/dashboard" : "/dashboard";
    router.push(`/w/${orgSlug}${subRoute}`);
  };

  if (organizations.length === 0 && !current) {
    return null;
  }

  const renderIcon = () => {
    if (branding?.logo && (branding.logo.startsWith("http") || branding.logo.startsWith("/"))) {
      return (
        <img
          src={branding.logo}
          alt="logo"
          style={{ width: 18, height: 18, borderRadius: 4, objectFit: "cover" }}
        />
      );
    }
    if (branding?.logo && branding.logo.length <= 4) {
      return <span style={{ fontSize: 14 }}>{branding.logo}</span>;
    }
    return <Building2 size={16} style={{ color: "var(--text-muted)" }} />;
  };

  return (
    <div className="dropdown-wrapper" ref={ref}>
      <button
        id="btn-org-switcher"
        className="btn btn-ghost"
        style={{ padding: "6px 10px", gap: 8 }}
        onClick={() => setOpen((v) => !v)}
      >
        {renderIcon()}
        <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text-secondary)", maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {branding?.name || current?.name || "Personal"}
        </span>
        <ChevronDown size={14} style={{ color: "var(--text-muted)" }} />
      </button>

      {open && (
        <div className="dropdown-menu" style={{ minWidth: 220 }}>
          <div className="dropdown-header">
            <div className="dropdown-name" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.8px", color: "var(--text-muted)" }}>
              {t("allWorkspaces")}
            </div>
          </div>

          {organizations.map((org: any) => (
            <button
              key={org.id}
              id={`org-switch-${org.id}`}
              className="dropdown-item"
              onClick={() => switchOrg(org.id)}
            >
              <div
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 4,
                  background: "var(--gradient-brand)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 10,
                  fontWeight: 700,
                  color: "#fff",
                  flexShrink: 0,
                }}
              >
                {org.name?.[0]?.toUpperCase()}
              </div>
              <span style={{ flex: 1 }}>{org.name}</span>
              {current?.id === org.id && <Check size={14} style={{ color: "var(--accent)" }} />}
            </button>
          ))}

          {canCreateOrganization && (
            <>
              <div className="dropdown-divider" />
              <button
                type="button"
                className="dropdown-item"
                id="dropdown-create-org"
                onClick={() => {
                  setOpen(false);
                  const targetSlug = current?.slug || tenant?.org?.slug;
                  if (targetSlug) {
                    router.push(`/w/${targetSlug}/organization?tab=workspaces`);
                  } else {
                    router.push("/organization");
                  }
                }}
              >
                <Plus size={15} />
                {t("createWorkspace")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
