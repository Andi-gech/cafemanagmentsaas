"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  BarChart3,
  CreditCard,
  BedDouble,
  HelpCircle,
  ShieldCheck,
  UtensilsCrossed,
  LayoutGrid,
  Monitor,
  Store,
  Package,
  Receipt,
  Lock,
  Calendar,
  Gift,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { useBranding } from "@/components/branding-provider";
import { useTenant } from "@/components/tenant-provider";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";
import { useLanguage } from "@/lib/i18n";
import { formatEthiopianTime } from "@/lib/time";
import { HospitalityRole, HOSPITALITY_ROLES, normalizeRole, normalizeRoles } from "@/lib/features/rbac";

/** Parse "HH:MM" string into total minutes from midnight */
function toMinutes(timeStr: string): number {
  const [h, m] = (timeStr || "07:00").split(":").map(Number);
  return (isNaN(h) ? 7 : h) * 60 + (isNaN(m) ? 0 : m);
}

/** Given opening/closing "HH:MM" strings and a Date, return if business is open */
function isBusinessOpen(openingTime: string, closingTime: string, now: Date): boolean {
  // Use UTC+3 (EAT) for consistent comparison
  const eatMs = now.getTime() + 3 * 60 * 60 * 1000;
  const eat = new Date(eatMs);
  const nowMinutes = eat.getUTCHours() * 60 + eat.getUTCMinutes();
  const openMin = toMinutes(openingTime);
  const closeMin = toMinutes(closingTime);
  if (closeMin > openMin) {
    // Same-day range e.g. 07:00 - 23:00
    return nowMinutes >= openMin && nowMinutes < closeMin;
  }
  // Overnight e.g. 20:00 - 02:00
  return nowMinutes >= openMin || nowMinutes < closeMin;
}

interface HospitalityNavItem {
  label: string;
  subpath: string;
  icon: any;
  roles: HospitalityRole[];
}

const hospitalityNavItems: HospitalityNavItem[] = [
  // Executive Cockpit & Analytics
  { label: "executiveCockpit",    subpath: "/dashboard",    icon: LayoutDashboard,  roles: ["owner"] },
  { label: "executiveOverview",   subpath: "/dashboard",    icon: LayoutDashboard,  roles: ["manager"] },

  // Workstations
  { label: "posSpeedTill",        subpath: "/pos",          icon: Store,            roles: ["owner", "manager", "cashier"] },
  { label: "kitchenKds",          subpath: "/kds",          icon: Monitor,          roles: ["owner", "manager", "kitchen"] },
  { label: "frontDeskRooms",      subpath: "/reception",    icon: BedDouble,        roles: ["owner", "manager", "reception"] },
  { label: "tablesSections",      subpath: "/tables",       icon: LayoutGrid,       roles: ["owner", "manager", "cashier", "reception"] },
  { label: "menuPricing",         subpath: "/menu",         icon: UtensilsCrossed,  roles: ["owner", "manager", "cashier", "kitchen"] },

  // Management & Reporting
  { label: "shiftZReports",       subpath: "/z-reports",    icon: Receipt,          roles: ["owner", "manager"] },
  { label: "eventsRsvp",          subpath: "/events",       icon: Calendar,         roles: ["owner", "manager"] },
  { label: "luckySpinRewards",    subpath: "/lucky-spin",   icon: Gift,             roles: ["owner", "manager", "cashier"] },
  { label: "visualAnalytics",     subpath: "/analytics",    icon: BarChart3,        roles: ["owner", "manager"] },
  { label: "inventoryAndClosing", subpath: "/inventory",    icon: Package,          roles: ["owner", "manager"] },
  { label: "staffHotelSettings",  subpath: "/organization", icon: Users,            roles: ["owner"] },
  { label: "subscription",        subpath: "/billing",      icon: CreditCard,       roles: ["owner"] },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const { branding } = useBranding();
  const tenant = useTenant();
  const { locale, t } = useLanguage();
  const [sub, setSub] = useState<any>(null);

  const isSuperAdmin = Boolean(tenant?.user?.isSuperAdmin);
  const userRoles = normalizeRoles(tenant?.membership?.roles || tenant?.membership?.role || "owner");
  const primaryRole = userRoles[0] || "owner";
  const hasUniversalSwitch = isSuperAdmin || userRoles.includes("owner") || userRoles.includes("manager");
  const hasMultipleRoles = userRoles.length > 1;
  const canSwitchStation = hasUniversalSwitch || hasMultipleRoles;

  const selectableRoles: HospitalityRole[] = hasUniversalSwitch
    ? ["owner", "manager", "reception", "cashier", "kitchen"]
    : userRoles;

  const [activeRole, setActiveRole] = useState<HospitalityRole>(primaryRole);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [operatingHours, setOperatingHours] = useState<{ openingTime: string; closingTime: string } | null>(null);

  // Extract slug from tenant context or from current URL path (/w/[slug]/...)
  const pathMatch = pathname.match(/^\/w\/([^/]+)/);
  const activeSlug = tenant?.org?.slug || (pathMatch ? pathMatch[1] : null);

  const getHref = (subpath: string) => (activeSlug ? `/w/${activeSlug}${subpath}` : subpath);

  useEffect(() => {
    if (!canSwitchStation) {
      setActiveRole(primaryRole);
      return;
    }
    const savedRole = localStorage.getItem("hospitality_active_role") as HospitalityRole;
    if (savedRole && selectableRoles.includes(savedRole)) {
      setActiveRole(savedRole);
    } else {
      setActiveRole(primaryRole);
    }
  }, [primaryRole, canSwitchStation, selectableRoles]);

  // Live clock — ticks every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch operating hours once when org is known
  useEffect(() => {
    const orgId = tenant?.org?.id;
    if (!orgId) return;
    fetch(`/api/organization/customization?organizationId=${encodeURIComponent(orgId)}`, {
      headers: { "x-organization-id": orgId },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.organization) {
          setOperatingHours({
            openingTime: data.organization.openingTime || "07:00",
            closingTime: data.organization.closingTime || "23:00",
          });
        }
      })
      .catch(() => {});
  }, [tenant?.org?.id]);

  const handleRoleChange = (newRole: HospitalityRole) => {
    if (!canSwitchStation) return;
    setActiveRole(newRole);
    localStorage.setItem("hospitality_active_role", newRole);

    // Contextual direct navigation to role's primary workplace
    if (newRole === "kitchen" && !pathname.includes("/kds")) {
      router.push(getHref("/kds"));
    } else if (newRole === "cashier" && !pathname.includes("/pos")) {
      router.push(getHref("/pos"));
    } else if (newRole === "reception" && !pathname.includes("/reception")) {
      router.push(getHref("/reception"));
    } else if (newRole === "owner" || newRole === "manager") {
      if (
        !pathname.includes("/dashboard") &&
        !pathname.includes("/analytics") &&
        !pathname.includes("/organization") &&
        !pathname.includes("/billing") &&
        !pathname.includes("/z-reports")
      ) {
        router.push(getHref("/dashboard"));
      }
    }
  };

  useEffect(() => {
    if (tenant?.subscription) {
      setSub(tenant.subscription);
      return;
    }
    const orgId = tenant?.org?.id;
    if (!orgId) return;

    fetch(`/api/subscriptions?organizationId=${encodeURIComponent(orgId)}`, {
      headers: { "x-organization-id": orgId },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.subscription) {
          setSub(data.subscription);
        }
      })
      .catch(() => {});
  }, [tenant?.subscription, tenant?.org?.id]);

  const orgName = branding?.name || tenant?.org?.name || "Workspace";
  const orgLogo = branding?.logo || tenant?.org?.logo;

  const renderLogo = () => {
    if (orgLogo && (orgLogo.startsWith("http") || orgLogo.startsWith("/") || orgLogo.startsWith("data:"))) {
      return (
        <img
          src={orgLogo}
          alt={orgName}
          style={{
            width: 34,
            height: 34,
            borderRadius: "var(--radius-md)",
            objectFit: "cover",
            boxShadow: "var(--shadow-accent)",
          }}
        />
      );
    }
    if (orgLogo && orgLogo.length <= 4) {
      return (
        <div
          className="sidebar-logo-icon"
          style={{ fontSize: 20, background: "transparent", border: "1px solid var(--border-focus)" }}
        >
          {orgLogo}
        </div>
      );
    }
    return (
      <div className="sidebar-logo-icon">
        {orgName[0]?.toUpperCase() || "S"}
      </div>
    );
  };

  // Filter navigation items strictly by active role
  const visibleItems = hospitalityNavItems.filter((item) => item.roles.includes(activeRole));

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        {renderLogo()}
        <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
          <span
            className="sidebar-logo-text"
            style={{
              maxWidth: 140,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={orgName}
          >
            {orgName}
          </span>
          {/* Live Ethiopian clock */}
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: 10.5,
              fontWeight: 600,
              color: "var(--accent)",
              letterSpacing: 0.2,
              opacity: 0.85,
            }}
          >
            <span
              style={{
                width: 5,
                height: 5,
                borderRadius: "50%",
                background: "var(--accent)",
                display: "inline-block",
                animation: "sidebarClockPulse 2s ease-in-out infinite",
              }}
            />
            {formatEthiopianTime(currentTime, locale, { showSeconds: false })}
          </span>
          {/* Open / Closed status */}
          {operatingHours && (() => {
            const open = isBusinessOpen(operatingHours.openingTime, operatingHours.closingTime, currentTime);
            return (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  marginTop: 2,
                  padding: "2px 8px",
                  borderRadius: 20,
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: 0.4,
                  background: open ? "var(--success-subtle)" : "var(--danger-subtle)",
                  color: open ? "var(--success)" : "var(--danger)",
                  border: "1px solid var(--border)",
                  textTransform: "uppercase",
                }}
              >
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: "50%",
                    background: open ? "#22c55e" : "#ef4444",
                    display: "inline-block",
                    boxShadow: open ? "0 0 5px #22c55e" : "0 0 5px #ef4444",
                    animation: open ? "sidebarClockPulse 2s ease-in-out infinite" : "none",
                  }}
                />
                {open
                  ? (locale === "am" ? "ክፍት" : "Open")
                  : (locale === "am" ? "ዝግ" : "Closed")}
              </span>
            );
          })()}
        </div>
      </div>

      {/* Role Switcher (Owners/Managers) or Fixed Station Badge (Staff) */}
      <div
        style={{
          padding: "10px 14px",
          margin: "0 12px 14px",
          background: "var(--bg-elevated)",
          borderRadius: "var(--radius-md)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        {canSwitchStation ? (
          <>
            <label
              style={{
                display: "block",
                fontSize: 10,
                fontWeight: 700,
                color: "var(--text-muted)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 5,
              }}
            >
              {t("activeStation")}
            </label>
            <select
              value={activeRole}
              onChange={(e) => handleRoleChange(e.target.value as HospitalityRole)}
              style={{
                width: "100%",
                padding: "6px 8px",
                borderRadius: 6,
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                color: "var(--text-primary)",
                fontSize: 11.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {selectableRoles.map((r) => {
                const def = HOSPITALITY_ROLES[r];
                return (
                  <option key={r} value={r}>
                    {locale === "am" ? def?.labelAm : def?.labelEn}
                  </option>
                );
              })}
            </select>
          </>
        ) : (
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 4,
              }}
            >
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                {locale === "am" ? "የተመደበ ጣቢያ" : "Assigned Station"}
              </span>
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 700,
                  padding: "1px 6px",
                  borderRadius: "var(--radius-sm)",
                  background: HOSPITALITY_ROLES[primaryRole]?.badgeBg || "var(--bg-card)",
                  color: HOSPITALITY_ROLES[primaryRole]?.badgeColor || "var(--text-secondary)",
                  border: `1px solid ${HOSPITALITY_ROLES[primaryRole]?.badgeBorder || "var(--border)"}`,
                }}
              >
                {primaryRole.toUpperCase()}
              </span>
            </div>
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--text-primary)",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              {locale === "am"
                ? HOSPITALITY_ROLES[primaryRole]?.labelAm
                : HOSPITALITY_ROLES[primaryRole]?.labelEn}
            </div>
          </div>
        )}
      </div>

      <nav className="sidebar-nav">
        <span className="sidebar-section-label">
          {activeRole === "kitchen"
            ? t("sectionKitchenStation")
            : activeRole === "cashier"
            ? t("sectionPosTill")
            : activeRole === "reception"
            ? t("sectionFrontDesk")
            : t("sectionOperations")}
        </span>
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const href = getHref(item.subpath);
          const isActive = pathname === href || pathname.startsWith(href + "/");
          // item.label is now a translation key
          const label = t(item.label as any) || item.label;
          const isHotelLocked = item.subpath === "/reception" && !tenant?.planCapabilities?.hasRooms;
          if (isHotelLocked) return null;

          return (
            <Link
              key={`${item.subpath}-${item.roles.join("-")}`}
              href={href}
              className={`sidebar-link${isActive ? " active" : ""}`}
              id={`sidebar-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Icon size={18} />
                <span>{label}</span>
              </span>
              {isHotelLocked && (
                <span
                  style={{
                    fontSize: 10,
                    padding: "1px 6px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--warning-subtle)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                  }}
                  title={locale === "am" ? "የሆቴል እቅድ ይፈልጋል" : "Grand Hotel Plan Required"}
                >
                  <Lock size={10} />
                  <span>{locale === "am" ? "አሻሽል" : "Hotel"}</span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-footer" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {isSuperAdmin && (
          <Link
            href="/admin"
            className="sidebar-link"
            style={{
              background: "rgba(245, 158, 11, 0.1)",
              color: "var(--warning)",
              border: "1px solid rgba(245, 158, 11, 0.2)",
              borderRadius: "var(--radius-md)",
              padding: "8px 12px",
              fontSize: 13,
              fontWeight: 600,
            }}
            id="sidebar-super-admin"
          >
            <ShieldCheck size={18} color="var(--warning)" />
            {t("superAdmin")}
          </Link>
        )}

        {(activeRole === "owner" || isSuperAdmin) && (
          <Link
            href={getHref("/billing")}
            style={{
              padding: "8px 12px",
              borderRadius: "var(--radius-md)",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 12,
              color: "var(--text-secondary)",
            }}
          >
            {(() => {
              const planKey = (sub?.plan || "free") as keyof typeof SUBSCRIPTION_CONFIG.plans;
              const planDef = SUBSCRIPTION_CONFIG.plans[planKey] || SUBSCRIPTION_CONFIG.plans.free;
              const planName =
                planKey === "hotel"
                  ? (locale === "am" ? "ግራንድ ሆቴል እና ሎጅ" : "Grand Hotel & Lodge")
                  : planKey === "cafe"
                  ? (locale === "am" ? "ካፌ እና ባር" : "Busy Café & Bar")
                  : planKey === "starter"
                  ? (locale === "am" ? "ስታርተር መመዝገቢያ" : "Starter Register")
                  : planKey === "yearly"
                  ? t("yearlyPlan")
                  : planKey === "monthly"
                  ? t("monthlyPlan")
                  : t("freePlan");

              const badgeClass =
                planKey === "hotel" || planKey === "yearly"
                  ? "badge-purple"
                  : planKey === "cafe" || planKey === "monthly" || planKey === "starter"
                  ? "badge-blue"
                  : "badge-green";

              const badgePrice =
                planKey === "free"
                  ? `${planDef.currencySymbol}0 Free`
                  : `${planDef.currencySymbol}${planDef.price.toLocaleString()}/${planDef.interval === "month" ? "mo" : planDef.interval === "year" ? "yr" : planDef.interval}`;

              return (
                <>
                  <span>
                    {t("billing")}:{" "}
                    <strong style={{ color: "var(--text-primary)" }}>
                      {planName}
                    </strong>
                  </span>
                  <span className={`badge ${badgeClass}`}>
                    {badgePrice}
                  </span>
                </>
              );
            })()}
          </Link>
        )}

      </div>
    </aside>
  );
}
