"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldAlert, ArrowRight, Home, Lock } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import {
  HOSPITALITY_ROLES,
  normalizeRole,
  normalizeRoles,
  canAccessPage,
  getDefaultLandingPath,
} from "@/lib/features/rbac";

interface RoleGateProps {
  children: React.ReactNode;
  userRole?: string | null;
  userRoles?: string[] | string | null;
  isSuperAdmin?: boolean;
  orgSlug?: string;
}

export default function RoleGate({
  children,
  userRole,
  userRoles,
  isSuperAdmin = false,
  orgSlug = "",
}: RoleGateProps) {
  const pathname = usePathname() || "";
  const { locale } = useLanguage();

  const assignedRoles = normalizeRoles(userRoles || userRole);
  const primaryRole = assignedRoles[0] || "cashier";

  // Extract relative subpath within the workspace: /w/[orgSlug]/[subpath]
  const match = pathname.match(/^\/w\/[^/]+(\/.*)?$/);
  const subpath = match && match[1] ? match[1] : "/dashboard";

  // Super admins have universal root access
  if (isSuperAdmin) {
    return <>{children}</>;
  }

  const hasAccess = canAccessPage(assignedRoles, subpath);

  if (hasAccess) {
    return <>{children}</>;
  }

  const roleDef = HOSPITALITY_ROLES[primaryRole];
  const landingPath = getDefaultLandingPath(assignedRoles, orgSlug);

  return (
    <div
      style={{
        minHeight: "75vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 16px",
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: 520,
          width: "100%",
          padding: "36px 32px",
          textAlign: "center",
          boxShadow: "var(--shadow-lg)",
          border: "1px solid var(--border-subtle)",
          background: "var(--bg-card)",
          borderRadius: "var(--radius-lg)",
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: "rgba(239, 68, 68, 0.12)",
            color: "#ef4444",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 20,
          }}
        >
          <ShieldAlert size={32} />
        </div>

        <h2
          style={{
            fontSize: 20,
            fontWeight: 800,
            color: "var(--text-primary)",
            marginBottom: 10,
            letterSpacing: "-0.02em",
          }}
        >
          {locale === "am" ? "የጣቢያ መዳረሻ ተገድቧል" : "Station Access Restricted"}
        </h2>

        <p
          style={{
            fontSize: 14,
            color: "var(--text-secondary)",
            lineHeight: 1.6,
            marginBottom: 20,
          }}
        >
          {locale === "am"
            ? `ይህ ገጽ ለተመደበው የስራ ድርሻዎ አልተፈቀደም። እርስዎ በዚህ ካፌ ውስጥ የተመደቡት በ`
            : `You are signed in with the hospitality role of `}
          {assignedRoles.map((r) => {
            const def = HOSPITALITY_ROLES[r];
            return (
              <strong
                key={r}
                style={{
                  color: def?.badgeColor || "var(--accent)",
                  padding: "2px 6px",
                  background: def?.badgeBg || "var(--bg-elevated)",
                  borderRadius: "var(--radius-sm)",
                  marginLeft: 4,
                  marginRight: 4,
                }}
              >
                {locale === "am" ? def?.labelAm : def?.labelEn || r}
              </strong>
            );
          })}
          {locale === "am"
            ? ` ድርሻ ሲሆን፤ ወደ ተመደበልዎት የስራ ክፍል ይሂዱ።`
            : `. This station requires higher or different operational privileges.`}
        </p>

        <div
          style={{
            padding: "14px 18px",
            background: "var(--bg-elevated)",
            borderRadius: "var(--radius-md)",
            border: "1px solid var(--border-subtle)",
            marginBottom: 24,
            textAlign: "left",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: "var(--radius-md)",
              background: roleDef?.badgeBg || "var(--bg-surface)",
              color: roleDef?.badgeColor || "var(--accent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Lock size={18} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>
              {locale === "am" ? roleDef?.labelAm : roleDef?.labelEn}
            </div>
            <div
              style={{
                fontSize: 11.5,
                color: "var(--text-muted)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {locale === "am" ? roleDef?.shortDescAm : roleDef?.shortDescEn}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Link
            href={landingPath}
            className="btn btn-primary"
            style={{
              width: "100%",
              justifyContent: "center",
              padding: "12px 18px",
              fontWeight: 700,
              fontSize: 14,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span>
              {locale === "am"
                ? `ወደ ተመደበው ጣቢያ ይሂዱ (${roleDef?.defaultPath || "/pos"})`
                : `Go to Assigned Station (${roleDef?.defaultPath || "/pos"})`}
            </span>
            <ArrowRight size={16} />
          </Link>

          <Link
            href={`/w/${orgSlug}/settings?tab=notifications`}
            className="btn btn-ghost"
            style={{
              width: "100%",
              justifyContent: "center",
              fontSize: 13,
              color: "var(--text-secondary)",
            }}
          >
            <Home size={14} style={{ marginRight: 6 }} />
            {locale === "am" ? "ማሳወቂያዎችን ይመልከቱ" : "View My Notifications"}
          </Link>
        </div>
      </div>
    </div>
  );
}
