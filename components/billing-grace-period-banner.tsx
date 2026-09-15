"use client";

import { useTenant } from "@/components/tenant-provider";
import Link from "next/link";
import { AlertTriangle, ShieldCheck, CreditCard, ArrowRight, Lock } from "lucide-react";
import { useState } from "react";

export default function BillingGracePeriodBanner() {
  const tenant = useTenant();
  const [dismissedExtended, setDismissedExtended] = useState(false);

  if (!tenant || !tenant.billingDetails) return null;

  const { billingDetails, org, subscription } = tenant;
  const {
    billingState,
    isInGracePeriod,
    graceDaysRemaining,
    gracePeriodEndsAt,
    isEmergencyExtended,
    emergencyExtension,
  } = billingDetails;

  const formattedGraceEnd = gracePeriodEndsAt
    ? new Date(gracePeriodEndsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : null;

  const formattedPeriodEnd = subscription?.endDate
    ? new Date(subscription.endDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : null;

  // 1. In Grace Period (Amber Warning)
  if (isInGracePeriod || billingState === "grace_period") {
    return (
      <div
        id="banner-billing-grace-period"
        style={{
          background: "linear-gradient(90deg, #b45309 0%, #d97706 100%)",
          color: "#ffffff",
          padding: "10px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          fontSize: 13,
          fontWeight: 600,
          boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
          zIndex: 40,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <AlertTriangle size={18} style={{ color: "#fef3c7", flexShrink: 0 }} />
          <span>
            <strong>Service Grace Period Active:</strong> Your plan expired on {formattedPeriodEnd}. Cash registers &
            kitchen displays will remain operational for{" "}
            <span style={{ textDecoration: "underline", fontWeight: 800 }}>
              {graceDaysRemaining} more day{graceDaysRemaining !== 1 ? "s" : ""}
            </span>{" "}
            (until {formattedGraceEnd}). Please renew to ensure uninterrupted service.
          </span>
        </div>

        <Link
          href={`/w/${org.slug}/billing`}
          style={{
            background: "#ffffff",
            color: "#92400e",
            padding: "5px 14px",
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 700,
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
          }}
        >
          <CreditCard size={14} />
          Renew Subscription
          <ArrowRight size={14} />
        </Link>
      </div>
    );
  }

  // 2. Hard Expired Past Grace Period (Red Lockout Alert)
  if (billingState === "expired") {
    return (
      <div
        id="banner-billing-expired"
        style={{
          background: "linear-gradient(90deg, #991b1b 0%, #dc2626 100%)",
          color: "#ffffff",
          padding: "10px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          fontSize: 13,
          fontWeight: 600,
          boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
          zIndex: 40,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Lock size={18} style={{ color: "#fee2e2", flexShrink: 0 }} />
          <span>
            <strong>Subscription & Grace Period Expired:</strong> Restaurant modifications and order punch-ins are
            temporarily restricted. Renew your subscription immediately to restore operations.
          </span>
        </div>

        <Link
          href={`/w/${org.slug}/billing`}
          style={{
            background: "#ffffff",
            color: "#991b1b",
            padding: "5px 14px",
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 700,
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
          }}
        >
          <CreditCard size={14} />
          Renew Plan Now
          <ArrowRight size={14} />
        </Link>
      </div>
    );
  }

  // 3. Recently Emergency Extended (Reassurance Banner, Dismissible)
  if (isEmergencyExtended && emergencyExtension && !dismissedExtended) {
    const extDays = emergencyExtension.days;
    const extEnd = new Date(emergencyExtension.newEndDate).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

    return (
      <div
        id="banner-billing-extension"
        style={{
          background: "rgba(16, 185, 129, 0.12)",
          borderBottom: "1px solid rgba(16, 185, 129, 0.3)",
          color: "#10b981",
          padding: "8px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 12,
          fontWeight: 600,
          zIndex: 40,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ShieldCheck size={16} />
          <span>
            <strong>Emergency Extension Active:</strong> Super administration granted a +{extDays}-day operational
            extension. Your workspace is fully active until {extEnd}.
          </span>
        </div>

        <button
          onClick={() => setDismissedExtended(true)}
          style={{
            background: "transparent",
            border: "none",
            color: "var(--muted, #94a3b8)",
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 700,
            padding: "0 4px",
          }}
          aria-label="Dismiss extension notification"
        >
          ✕
        </button>
      </div>
    );
  }

  return null;
}
