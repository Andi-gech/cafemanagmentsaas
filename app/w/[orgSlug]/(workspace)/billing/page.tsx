"use client";

import { useEffect, useState } from "react";
import Header from "@/components/header";
import {
  Check,
  CreditCard,
  Shield,
  Sparkles,
  Calendar,
  AlertCircle,
  Building2,
  Receipt,
  ArrowRight,
  Printer,
  X,
  FileText,
  Crown,
  BedDouble,
  Coffee,
  Store,
  Lock,
} from "lucide-react";
import { SUBSCRIPTION_CONFIG, PlanId } from "@/config/subscriptions";
import { useTenant } from "@/components/tenant-provider";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";

export default function ScopedBillingPage() {
  const { locale, t } = useLanguage();
  const tenant = useTenant();
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(tenant?.org?.id || null);
  const [organization, setOrganization] = useState<{ id: string; name: string; slug: string; logo?: string | null } | null>(tenant?.org || null);
  const [userRole, setUserRole] = useState<string | null>(tenant?.membership?.role || null);
  const [organizationsList, setOrganizationsList] = useState<any[]>([]);
  const { data: session } = authClient.useSession();

  const [subscription, setSubscription] = useState<any>(tenant?.subscription || null);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(!tenant?.subscription);
  const [switching, setSwitching] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [targetUpgrade, setTargetUpgrade] = useState<string | null>(null);
  const [pendingTxRef, setPendingTxRef] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const up = params.get("upgrade");
      if (up) setTargetUpgrade(up);

      // Detect return from Chapa hosted checkout
      const paymentStatus = params.get("payment");
      const txRef = params.get("tx_ref");
      if (paymentStatus === "chapa_success" && txRef) {
        setPendingTxRef(txRef);
        verifyChapaPayment(txRef);
      }
    }
  }, [selectedOrgId]);

  const verifyChapaPayment = async (txRef: string, retryCount = 0) => {
    const orgId = selectedOrgId || organization?.id || tenant?.org?.id;
    setIsVerifying(true);
    setFeedback({
      type: "success",
      message:
        locale === "am"
          ? "የቻፓ ክፍያዎን ከባንክ ጌትዌይ ጋር እያረጋገጥን ነው..."
          : "Verifying your Chapa payment with bank gateway...",
    });

    try {
      const res = await fetch("/api/subscriptions/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId || "",
        },
        body: JSON.stringify({ txRef, organizationId: orgId }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setFeedback({
          type: "success",
          message:
            data.message ||
            (locale === "am"
              ? "ክፍያዎ ተረጋግጧል! የድርጅትዎ እቅድ ተሻሽሏል።"
              : "Payment verified! Your workspace subscription has been upgraded."),
        });
        setPendingTxRef(null);
        setIsVerifying(false);
        await fetchSubscription(orgId || undefined);
        await fetchInvoices(orgId || undefined);
        if (typeof window !== "undefined") {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } else if (res.status === 202 && retryCount < 4) {
        // Chapa bank status is pending; auto-retry with exponential delay
        setFeedback({
          type: "success",
          message:
            locale === "am"
              ? `ክፍያው በቻፓ በሂደት ላይ ነው (ሙከራ ${retryCount + 1}/4)... እባክዎ ጥቂት ሰከንዶች ይጠብቁ`
              : `Payment confirmation in progress with Chapa (${retryCount + 1}/4)... please wait a moment.`,
        });
        setTimeout(() => {
          verifyChapaPayment(txRef, retryCount + 1);
        }, 2000);
      } else {
        setIsVerifying(false);
        setFeedback({
          type: "error",
          message:
            data.error ||
            (locale === "am"
              ? "ክፍያውን ማረጋገጥ አልተቻለም። እባክዎ ከታች 'ክፍያ ያረጋግጡ' የሚለውን እንደገና ይጫኑ።"
              : "Could not verify payment with Chapa. If you were charged, click 'Verify Payment' below to re-check."),
        });
      }
    } catch (e: any) {
      setIsVerifying(false);
      setFeedback({
        type: "error",
        message: e.message || "Failed to verify payment with gateway",
      });
    }
  };

  // Invoices ledger state
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [selectedInvoiceForModal, setSelectedInvoiceForModal] = useState<any | null>(null);

  const fetchSubscription = async (orgIdToFetch?: string) => {
    try {
      const orgId = orgIdToFetch || selectedOrgId || tenant?.org?.id;
      if (!orgId) return;

      const res = await fetch(`/api/subscriptions?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      const data = await res.json();
      if (data.subscription) {
        setSubscription(data.subscription);
        setIsActive(data.isActive);
        if (data.organization) {
          setOrganization(data.organization);
        }
        if (data.userRole) {
          setUserRole(data.userRole);
        }
        if (data.activeOrgId && !selectedOrgId) {
          setSelectedOrgId(data.activeOrgId);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchOrganizations = async () => {
    try {
      const res = await fetch("/api/organization/list");
      if (res.ok) {
        const data = await res.json();
        setOrganizationsList(data.organizations || []);
      }
    } catch (e) {
      console.error("Failed to load organizations:", e);
    }
  };

  const fetchInvoices = async (orgIdToFetch?: string) => {
    try {
      const orgId = orgIdToFetch || selectedOrgId || tenant?.org?.id;
      if (!orgId) return;
      setLoadingInvoices(true);
      const res = await fetch(`/api/subscriptions/invoices?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        setInvoices(data.invoices || []);
      }
    } catch (e) {
      console.error("Failed to load invoices:", e);
    } finally {
      setLoadingInvoices(false);
    }
  };

  useEffect(() => {
    fetchSubscription();
    fetchOrganizations();
    fetchInvoices();
  }, [tenant?.org?.id]);

  const handleOrgChange = (newOrgId: string) => {
    setSelectedOrgId(newOrgId);
    setLoading(true);
    fetchSubscription(newOrgId);
    fetchInvoices(newOrgId);
  };

  const isOwner =
    userRole === "owner" ||
    Boolean(tenant?.user?.isSuperAdmin) ||
    (session?.user as any)?.role === "admin";

  const handleSelectPlan = async (plan: PlanId) => {
    if (!isOwner) {
      setFeedback({ type: "error", message: "Only the workspace owner has permission to change subscription plans." });
      return;
    }
    const orgId = selectedOrgId || organization?.id || tenant?.org?.id;
    if (!orgId) return;

    setSwitching(plan);
    setFeedback(null);

    // Free tier downgrade
    if (plan === "free") {
      try {
        const res = await fetch("/api/subscriptions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify({
            plan: "free",
            billingCycle: "none",
            organizationId: orgId,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setFeedback({
            type: "success",
            message: data.message || "Downgraded to Free plan.",
          });
          await fetchSubscription(orgId || undefined);
          await fetchInvoices(orgId || undefined);
        } else {
          setFeedback({ type: "error", message: data.error || "Failed to downgrade plan." });
        }
      } catch (e: any) {
        setFeedback({ type: "error", message: e.message || "Failed to update plan" });
      } finally {
        setSwitching(null);
      }
      return;
    }

    // Paid plans: Launch real Chapa secure checkout!
    try {
      const planName = SUBSCRIPTION_CONFIG.plans[plan]?.name || plan.toUpperCase();
      setFeedback({
        type: "success",
        message: locale === "am"
          ? `ወደ ቻፓ ደህንነቱ የተጠበቀ የክፍያ ገጽ እየተገናኘ ነው (${planName})...`
          : `Redirecting to Chapa Secure Checkout for ${planName}...`,
      });

      const res = await fetch("/api/subscriptions/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          plan,
          billingCycle: plan === "yearly" ? "yearly" : "monthly",
          organizationId: orgId,
        }),
      });

      const data = await res.json();
      if (res.ok && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        setFeedback({ type: "error", message: data.error || "Failed to initiate Chapa checkout." });
        setSwitching(null);
      }
    } catch (e: any) {
      setFeedback({ type: "error", message: e.message || "Failed to initiate payment" });
      setSwitching(null);
    }
  };

  const currentPlan = subscription?.plan || "free";

  return (
    <>
      <Header
        title={locale === "am" ? "የደንበኝነት ምዝገባ እና ክፍያ" : "Billing & Plans"}
        subtitle={locale === "am" ? "የድርጅትዎን የደንበኝነት ምዝገባ እና የክፍያ አማራጮች ያስተዳድሩ" : "Manage your company's subscription and payment options"}
      />
      <div className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-header-title">
              {locale === "am" ? "የደንበኝነት ምዝገባ እና ክፍያ" : "Subscription & Billing"}
            </h1>
            <p className="page-header-desc">
              {locale === "am"
                ? "ለድርጅትዎ የሚስማማውን እቅድ በወር ወይም በአመት ይምረጡ"
                : "Choose the right plan for your business with monthly or yearly billing"}
            </p>
          </div>
        </div>

        {feedback && (
          <div
            className={`alert ${feedback.type === "success" ? "alert-success" : "alert-error"} mb-6`}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {isVerifying && <span className="spinner" style={{ width: 16, height: 16 }} />}
              <span>{feedback.message}</span>
            </div>
            {pendingTxRef && (
              <button
                className="btn btn-sm btn-primary"
                disabled={isVerifying}
                onClick={() => verifyChapaPayment(pendingTxRef)}
                style={{ flexShrink: 0 }}
              >
                {isVerifying ? (
                  <span className="spinner" style={{ width: 14, height: 14 }} />
                ) : (
                  locale === "am" ? "ክፍያውን አሁን ያረጋግጡ" : "Verify Payment Now"
                )}
              </button>
            )}
          </div>
        )}

        {targetUpgrade === "hotel" && (
          <div
            className="card mb-6"
            style={{
              padding: "20px 24px",
              border: "1.5px solid var(--purple)",
              background: "linear-gradient(135deg, var(--bg-card) 0%, rgba(139, 92, 246, 0.12) 100%)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              flexWrap: "wrap",
              boxShadow: "0 8px 30px rgba(139, 92, 246, 0.25)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: "var(--radius-md)",
                  background: "rgba(139, 92, 246, 0.2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--purple)",
                  flexShrink: 0,
                }}
              >
                <Crown size={24} />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
                  {locale === "am" ? "ወደ ግራንድ ሆቴል እና ሎጅ ፕላን ማሳደግ" : "Upgrade to Grand Hotel & Lodge"}
                </div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 2 }}>
                  {locale === "am"
                    ? "የሆቴል ሪሴፕሽን፣ የክፍሎች ሰሌዳ፣ የፋይዳ ምዝገባ እና የክፍል ሂሳብ ማህደርን ለመክፈት አሁኑኑ ያሳድጉ።"
                    : "Unlock Front Desk Reception, Interactive Room Rack, Fayda ID Check-In, and Room Folio settlements."}
                </div>
              </div>
            </div>
            {isOwner ? (
              <button
                className="btn btn-primary"
                disabled={!!switching}
                onClick={() => handleSelectPlan("hotel")}
                style={{
                  fontWeight: 800,
                  background: "var(--purple)",
                  borderColor: "var(--purple)",
                  color: "#fff",
                  boxShadow: "0 4px 18px rgba(139, 92, 246, 0.4)",
                  padding: "10px 22px",
                }}
              >
                <Sparkles size={16} />
                {switching === "hotel" ? (
                  <span className="spinner" />
                ) : (
                  locale === "am" ? "አሁን ወደ ሆቴል አሳድግ (8,500 ETB)" : "Upgrade to Hotel Plan (8,500 ETB)"
                )}
              </button>
            ) : (
              <span className="badge badge-purple" style={{ padding: "8px 14px" }}>
                {locale === "am" ? "የባለቤት ፍቃድ ያስፈልጋል" : "Owner Action Required"}
              </span>
            )}
          </div>
        )}

        {/* Workspace Identity & Selector Banner */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            marginBottom: 20,
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            padding: "16px 20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: "var(--radius-md)",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                flexShrink: 0,
              }}
            >
              {organization?.logo ? (
                <img src={organization.logo} alt={organization.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <Building2 size={22} style={{ color: "var(--accent)" }} />
              )}
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                {organization?.name || (locale === "am" ? "ንቁ የስራ ቦታ" : "Active Workspace")}
                <span className={`badge ${isOwner ? "badge-blue" : "badge-purple"}`} style={{ fontSize: 11, textTransform: "capitalize" }}>
                  {userRole || (locale === "am" ? "አባል" : "Member")}
                </span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                Slug: /w/{organization?.slug || organization?.id || "workspace"}
              </div>
            </div>
          </div>

          {/* Org Switcher dropdown if multiple organizations exist */}
          {organizationsList.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <label htmlFor="billing-org-select" style={{ fontSize: 13, color: "var(--text-secondary)", fontWeight: 500 }}>
                {locale === "am" ? "የስራ ቦታ ይምረጡ፡" : "Manage Workspace:"}
              </label>
              <select
                id="billing-org-select"
                className="form-input"
                style={{ width: "auto", padding: "6px 12px", fontSize: 13 }}
                value={selectedOrgId || organization?.id || ""}
                onChange={(e) => handleOrgChange(e.target.value)}
              >
                {organizationsList.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.role})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Read-Only Notice for non-owners */}
        {!isOwner && userRole && (
          <div
            style={{
              background: "var(--accent-subtle)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-md)",
              padding: "14px 18px",
              marginBottom: 20,
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Shield size={20} style={{ color: "var(--accent)", flexShrink: 0 }} />
            <div style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              <strong style={{ color: "var(--text-primary)" }}>
                {locale === "am" ? "የማየት ፍቃድ ብቻ፡" : "Read-Only:"}
              </strong>{" "}
              {locale === "am"
                ? "የደንበኝነት ምዝገባዎችን መቀየር የሚችሉት ባለቤቶች ብቻ ናቸው።"
                : "Only workspace owners have permission to manage subscription plans."}
            </div>
          </div>
        )}

        {/* Current Plan Overview Card */}
        <div
          className="card mb-6"
          style={{
            background: "linear-gradient(135deg, var(--bg-card) 0%, var(--accent-subtle) 100%)",
            borderColor: "var(--accent-glow)",
          }}
        >
          <div className="card-body" style={{ padding: "24px 28px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  <span style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "1px", color: "var(--text-muted)", fontWeight: 600 }}>
                    {locale === "am" ? "የአሁኑ የድርጅቱ እቅድ" : "Current Company Plan"}
                  </span>
                  {isActive ? (
                    <span className="badge badge-green">{locale === "am" ? "ንቁ ምዝገባ" : "Active Subscription"}</span>
                  ) : (
                    <span className="badge badge-yellow">{locale === "am" ? "አገልግሎት ታግዷል" : "Access Suspended"}</span>
                  )}
                  {subscription?.isInherited && (
                    <span className="badge badge-purple" style={{ fontSize: 11 }}>
                      {locale === "am" ? "የቅርንጫፎች ፍቃድ" : "Fleet License"}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "var(--text-primary)" }}>
                  {SUBSCRIPTION_CONFIG.plans[currentPlan as PlanId]
                    ? `${SUBSCRIPTION_CONFIG.plans[currentPlan as PlanId].name} (${SUBSCRIPTION_CONFIG.plans[currentPlan as PlanId].currencySymbol}${SUBSCRIPTION_CONFIG.plans[currentPlan as PlanId].price.toLocaleString()} / ${SUBSCRIPTION_CONFIG.plans[currentPlan as PlanId].interval})`
                    : `${SUBSCRIPTION_CONFIG.plans.free.name} (${SUBSCRIPTION_CONFIG.plans.free.currencySymbol}0)`}
                </div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6, display: "flex", alignItems: "center", gap: 16 }}>
                  <span>
                    {locale === "am" ? "የሚታደስበት ቀን፡ " : "Renewal Date: "}
                    <strong>
                      {subscription?.endDate
                        ? new Date(subscription.endDate).toLocaleDateString()
                        : (locale === "am" ? "ቀጣይ" : "Ongoing")}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    {locale === "am" ? "የክፍያ ኡደት፡ " : "Billing: "}
                    <strong>{SUBSCRIPTION_CONFIG.plans[currentPlan as PlanId]?.interval || (locale === "am" ? "የ7 ቀን ነጻ ሙከራ" : "Trial (7 Days)")}</strong>
                  </span>
                </div>
                {subscription?.isInherited && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: "8px 14px",
                      borderRadius: "var(--radius-sm)",
                      background: "rgba(139, 92, 246, 0.1)",
                      border: "1px solid rgba(139, 92, 246, 0.25)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12.5,
                      color: "var(--purple)",
                    }}
                  >
                    <Crown size={14} />
                    <span>
                      {locale === "am"
                        ? `ይህ የስራ ቦታ በዋናው ${currentPlan === "yearly" ? "አመታዊ" : "ወርሃዊ"} ፕሮ እቅድዎ ስር የተሸፈነ ነው።`
                        : `Workspace covered under your Master ${currentPlan === "yearly" ? "Yearly" : "Monthly"} Pro package.`}
                    </span>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: 10 }}>
                {isOwner ? (
                  <>
                    {currentPlan !== "yearly" && (
                      <button
                        className="btn btn-primary"
                        disabled={!!switching}
                        onClick={() => handleSelectPlan("yearly")}
                      >
                        <Sparkles size={15} />
                        {locale === "am"
                          ? `ወደ አመታዊ አሳድግ (${SUBSCRIPTION_CONFIG.plans.yearly.currencySymbol}${SUBSCRIPTION_CONFIG.plans.monthly.price * 12 - SUBSCRIPTION_CONFIG.plans.yearly.price} ቆጥብ)`
                          : `Upgrade to Yearly (Save ${SUBSCRIPTION_CONFIG.plans.yearly.currencySymbol}${SUBSCRIPTION_CONFIG.plans.monthly.price * 12 - SUBSCRIPTION_CONFIG.plans.yearly.price})`}
                      </button>
                    )}
                    {currentPlan !== "monthly" && (
                      <button
                        className="btn btn-secondary"
                        disabled={!!switching}
                        onClick={() => handleSelectPlan("monthly")}
                      >
                        {locale === "am"
                          ? `ወደ ወርሃዊ ቀይር (${SUBSCRIPTION_CONFIG.plans.monthly.currencySymbol}${SUBSCRIPTION_CONFIG.plans.monthly.price})`
                          : `Switch to Monthly (${SUBSCRIPTION_CONFIG.plans.monthly.currencySymbol}${SUBSCRIPTION_CONFIG.plans.monthly.price})`}
                      </button>
                    )}
                  </>
                ) : (
                  <span className="badge badge-purple" style={{ padding: "8px 14px", fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                    <Shield size={14} /> {locale === "am" ? "በባለቤት የሚተዳደር" : "Owner Managed"}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Ethiopian Hospitality & Lodging Tiers */}
        <div style={{ marginBottom: 36 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                {locale === "am" ? "የኢትዮጵያ የእንግዳ ተቀባይነት እና ሆቴል እቅዶች (ETB)" : "Ethiopian Hospitality & Lodging Plans (ETB)"}
              </h2>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "4px 0 0" }}>
                {locale === "am"
                  ? "ለካፌዎች፣ ሬስቶራንቶች እና ባለሙሉ አገልግሎት ሆቴሎች የተዘጋጁ የብር እቅዶች"
                  : "Tailored tiers for fast-casual cafés, busy dining halls, and full-service lodging hotels."}
              </p>
            </div>
            <span className="badge badge-purple" style={{ fontSize: 11.5, display: "flex", alignItems: "center", gap: 4 }}>
              <Sparkles size={13} /> {locale === "am" ? "ቴሌብር እና ሲቢኢ ክፍያዎች ተካተዋል" : "Direct Telebirr & CBE Billing"}
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
            {/* 1. Starter Register */}
            <div
              className="card"
              style={{
                padding: 24,
                display: "flex",
                flexDirection: "column",
                border: currentPlan === "starter" ? "2px solid var(--accent)" : "1px solid var(--border)",
              }}
            >
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--accent)", marginBottom: 4 }}>
                  <Store size={18} />
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    {locale === "am" ? "መነሻ መመዝገቢያ" : "Speed Counter"}
                  </span>
                </div>
                <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-primary)" }}>
                  {SUBSCRIPTION_CONFIG.plans.starter.name}
                </div>
                <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 4 }}>
                  {SUBSCRIPTION_CONFIG.plans.starter.description}
                </p>
              </div>

              <div style={{ marginBottom: 20 }}>
                <span style={{ fontSize: 32, fontWeight: 800, color: "var(--text-primary)" }}>2,500 ETB</span>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}> / {locale === "am" ? "በወር" : "month"}</span>
              </div>

              <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 10, marginBottom: 24, flex: 1, padding: 0 }}>
                {SUBSCRIPTION_CONFIG.plans.starter.features.map((f, i) => (
                  <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "var(--text-secondary)" }}>
                    <Check size={15} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                className={`btn ${currentPlan === "starter" ? "btn-secondary" : "btn-ghost"}`}
                style={{ width: "100%", justifyContent: "center" }}
                disabled={currentPlan === "starter" || !isOwner || !!switching}
                onClick={() => handleSelectPlan("starter")}
              >
                {switching === "starter" ? (
                  <span className="spinner" />
                ) : currentPlan === "starter" ? (
                  (locale === "am" ? "የአሁኑ እቅድ" : "Current Plan")
                ) : !isOwner ? (
                  (locale === "am" ? "ለባለቤት ብቻ" : "Owner Only")
                ) : (
                  locale === "am" ? "ወደ ጀማሪ እቅድ ቀይር" : "Switch to Starter Register"
                )}
              </button>
            </div>

            {/* 2. Busy Café & Bar */}
            <div
              className="card"
              style={{
                padding: 24,
                display: "flex",
                flexDirection: "column",
                border: currentPlan === "cafe" ? "2px solid var(--accent)" : "1px solid var(--border)",
                position: "relative",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--accent)", marginBottom: 4 }}>
                    <Coffee size={18} />
                    <span style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                      {locale === "am" ? "ካፌ እና ባር" : "Full F&B Suite"}
                    </span>
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: "var(--text-primary)" }}>
                    {SUBSCRIPTION_CONFIG.plans.cafe.name}
                  </div>
                </div>
                <span className="badge badge-blue">{locale === "am" ? "ተመራጭ" : "Popular"}</span>
              </div>
              <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 0, marginBottom: 14 }}>
                {SUBSCRIPTION_CONFIG.plans.cafe.description}
              </p>

              <div style={{ marginBottom: 20 }}>
                <span style={{ fontSize: 32, fontWeight: 800, color: "var(--text-primary)" }}>4,500 ETB</span>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}> / {locale === "am" ? "በወር" : "month"}</span>
              </div>

              <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 10, marginBottom: 24, flex: 1, padding: 0 }}>
                {SUBSCRIPTION_CONFIG.plans.cafe.features.map((f, i) => (
                  <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "var(--text-primary)" }}>
                    <Check size={15} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                className={`btn ${currentPlan === "cafe" ? "btn-secondary" : "btn-primary"}`}
                style={{ width: "100%", justifyContent: "center" }}
                disabled={currentPlan === "cafe" || !isOwner || !!switching}
                onClick={() => handleSelectPlan("cafe")}
              >
                {switching === "cafe" ? (
                  <span className="spinner" />
                ) : currentPlan === "cafe" ? (
                  (locale === "am" ? "የአሁኑ እቅድ" : "Current Plan")
                ) : !isOwner ? (
                  (locale === "am" ? "ለባለቤት ብቻ" : "Owner Only")
                ) : (
                  locale === "am" ? "ወደ ካፌ እና ባር ቀይር" : "Switch to Busy Café & Bar"
                )}
              </button>
            </div>

            {/* 3. Grand Hotel & Lodge */}
            <div
              className="card"
              style={{
                padding: 24,
                display: "flex",
                flexDirection: "column",
                border: currentPlan === "hotel" || targetUpgrade === "hotel" ? "2px solid var(--purple)" : "1px solid var(--border)",
                background: "linear-gradient(180deg, rgba(139, 92, 246, 0.06) 0%, var(--bg-card) 100%)",
                position: "relative",
                boxShadow: targetUpgrade === "hotel" ? "0 0 24px rgba(139, 92, 246, 0.35)" : "none",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--purple)", marginBottom: 4 }}>
                    <Crown size={18} />
                    <span style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                      {locale === "am" ? "ሆቴል እና ሎጅ ፒኤምኤስ" : "Hotel Lodging PMS"}
                    </span>
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: "var(--purple)" }}>
                    {SUBSCRIPTION_CONFIG.plans.hotel.name}
                  </div>
                </div>
                <span className="badge badge-purple" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <Sparkles size={12} /> {locale === "am" ? "ሆቴል ይከፍታል" : "Unlocks PMS"}
                </span>
              </div>
              <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 0, marginBottom: 14 }}>
                {SUBSCRIPTION_CONFIG.plans.hotel.description}
              </p>

              <div style={{ marginBottom: 20 }}>
                <span style={{ fontSize: 32, fontWeight: 800, color: "var(--text-primary)" }}>8,500 ETB</span>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}> / {locale === "am" ? "በወር" : "month"}</span>
              </div>

              <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 10, marginBottom: 24, flex: 1, padding: 0 }}>
                {SUBSCRIPTION_CONFIG.plans.hotel.features.map((f, i) => (
                  <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "var(--text-primary)" }}>
                    <Check size={15} color="var(--purple)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span style={{ fontWeight: i >= 1 && i <= 4 ? 600 : 400 }}>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                className="btn btn-primary"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  background: currentPlan === "hotel" ? "var(--bg-elevated)" : "var(--purple)",
                  color: currentPlan === "hotel" ? "var(--text-primary)" : "#fff",
                  borderColor: "var(--purple)",
                  fontWeight: 700,
                }}
                disabled={currentPlan === "hotel" || !isOwner || !!switching}
                onClick={() => handleSelectPlan("hotel")}
              >
                {switching === "hotel" ? (
                  <span className="spinner" />
                ) : currentPlan === "hotel" ? (
                  (locale === "am" ? "የአሁኑ እቅድ (ክፍት ሆቴል)" : "Current Plan (Hotel Active)")
                ) : !isOwner ? (
                  (locale === "am" ? "ለባለቤት ብቻ" : "Owner Only")
                ) : (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Sparkles size={14} />
                    {locale === "am" ? "ወደ ግራንድ ሆቴል አሳድግ" : "Upgrade to Grand Hotel"}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Free Plan / Downgrade Option */}
        <div style={{ marginBottom: 32 }}>
          <div
            className="card"
            style={{
              padding: "20px 24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 20,
              flexWrap: "wrap",
              border: currentPlan === "free" ? "2px solid var(--accent)" : "1px solid var(--border)",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
                  {locale === "am" ? "የ7 ቀን ነጻ ሙከራ" : "Free 7-Day Trial"}
                </div>
                <span className="badge badge-gray">{locale === "am" ? "ነጻ" : "0 ETB"}</span>
              </div>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}>
                {locale === "am" ? "ሲስተሙን ያለ ምንም ክፍያ ሙሉ በሙሉ ይሞክሩ።" : "Explore the platform with zero commitment for up to 5 staff members."}
              </p>
            </div>

            <button
              className={`btn ${currentPlan === "free" ? "btn-secondary" : "btn-ghost"}`}
              style={{ minWidth: 160, justifyContent: "center" }}
              disabled={currentPlan === "free" || !isOwner || !!switching}
              onClick={() => handleSelectPlan("free")}
            >
              {currentPlan === "free"
                ? (locale === "am" ? "የአሁኑ እቅድ" : "Current Plan")
                : !isOwner
                ? (locale === "am" ? "ለባለቤት ብቻ" : "Owner Only")
                : (locale === "am" ? "ወደ ነጻ ሙከራ ቀይር" : "Downgrade to Trial")}
            </button>
          </div>
        </div>

        {/* Payment & Invoices Ledger */}
        <div className="card">
          <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div className="card-title">
                {locale === "am" ? "የክፍያ ታሪክ እና ደረሰኞች" : "Billing History & Invoices"}
              </div>
              <div className="card-description">
                {locale === "am" ? "ደረሰኞች እና የክፍያ ታሪክ" : "Invoices and payment receipts"}
              </div>
            </div>
            {invoices.length > 0 && (
              <span className="badge badge-green" style={{ fontSize: 11 }}>
                {invoices.length} {locale === "am" ? "ግብይቶች ተመዝግበዋል" : `Transaction${invoices.length > 1 ? "s" : ""} Recorded`}
              </span>
            )}
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loadingInvoices ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 20px", gap: 10, color: "var(--text-muted)" }}>
                <span className="spinner" /> {locale === "am" ? "ደረሰኞች በመጫን ላይ..." : "Loading invoices ledger..."}
              </div>
            ) : invoices.length === 0 ? (
              <div style={{ padding: "36px 20px", textAlign: "center", color: "var(--text-muted)" }}>
                <Receipt size={32} style={{ margin: "0 auto 10px", opacity: 0.35, color: "var(--accent)" }} />
                <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 14, marginBottom: 4 }}>
                  {locale === "am" ? "እስካሁን ምንም የተከፈለ ክፍያ የለም" : "No Paid Transactions Yet"}
                </div>
                <div style={{ fontSize: 13, maxWidth: 380, margin: "0 auto" }}>
                  {locale === "am"
                    ? "የተከፈሉ ክፍያዎች ደረሰኝ እዚህ ይታያሉ።"
                    : "Invoices will appear here once payments are processed."}
                </div>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>{locale === "am" ? "የደረሰኝ ቁጥር" : "Invoice ID"}</th>
                      <th>{locale === "am" ? "ቀን" : "Date"}</th>
                      <th>{locale === "am" ? "እቅድ / መግለጫ" : "Plan / Description"}</th>
                      <th>{locale === "am" ? "መጠን" : "Amount"}</th>
                      <th>{locale === "am" ? "ሁኔታ" : "Status"}</th>
                      <th style={{ textAlign: "right" }}>{locale === "am" ? "ደረሰኝ" : "Receipt"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td style={{ fontFamily: "monospace", fontSize: 12.5, fontWeight: 600, color: "var(--text-primary)" }}>
                          {inv.invoiceNumber}
                        </td>
                        <td style={{ color: "var(--text-secondary)", fontSize: 13 }}>
                          {new Date(inv.createdAt).toLocaleDateString()}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 13.5 }}>
                            {inv.description}
                          </div>
                          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
                            {locale === "am" ? "የአገልግሎት ጊዜ፡ " : "Period: "} {new Date(inv.periodStart).toLocaleDateString()} – {new Date(inv.periodEnd).toLocaleDateString()}
                          </div>
                        </td>
                        <td style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                          {SUBSCRIPTION_CONFIG.defaultCurrencySymbol}{inv.amount.toFixed(2)}
                        </td>
                        <td>
                          <span
                            style={{
                              textTransform: "uppercase",
                              fontSize: 11,
                              fontWeight: 600,
                              padding: "3px 8px",
                              borderRadius: "var(--radius-sm)",
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border)",
                              color: "var(--text-primary)",
                            }}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => setSelectedInvoiceForModal(inv)}
                          >
                            <Receipt size={14} style={{ marginRight: 4 }} />
                            {locale === "am" ? "ደረሰኝ እይ" : "View Receipt"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Verifiable Printable Receipt Modal */}
        {selectedInvoiceForModal && (
          <div
            id="receipt-modal-backdrop"
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(0, 0, 0, 0.75)",
              backdropFilter: "blur(4px)",
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedInvoiceForModal(null);
            }}
          >
            <div
              id="printable-receipt-card"
              style={{
                width: "100%",
                maxWidth: 580,
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-xl)",
                padding: "32px 36px",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
                display: "flex",
                flexDirection: "column",
                gap: 20,
              }}
            >
              {/* Receipt Header */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1px solid var(--border)", paddingBottom: 18 }}>
                <div>
                  <div style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: "1px", color: "var(--text-muted)", fontWeight: 700 }}>
                    {locale === "am" ? "ይፋዊ የክፍያ ደረሰኝ" : "Official Payment Receipt"}
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-primary)", marginTop: 2 }}>
                    {selectedInvoiceForModal.invoiceNumber}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedInvoiceForModal(null)}
                  style={{ padding: 6, borderRadius: "50%" }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Company & Billing Details Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, fontSize: 13 }}>
                <div>
                  <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 600 }}>
                    {locale === "am" ? "የተከፈለለት የስራ ቦታ" : "Billed To (Workspace)"}
                  </div>
                  <div style={{ fontWeight: 700, color: "var(--text-primary)", marginTop: 2, fontSize: 14 }}>
                    {organization?.name || (locale === "am" ? "የስራ ቦታ" : "Workspace")}
                  </div>
                  <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>
                    Slug: /w/{organization?.slug || "workspace"}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 600 }}>
                    {locale === "am" ? "የከፋይ ስም / ኢሜይል" : "Paid By"}
                  </div>
                  <div style={{ fontWeight: 600, color: "var(--text-primary)", marginTop: 2 }}>
                    {selectedInvoiceForModal.userEmail || session?.user?.email || (locale === "am" ? "የስራ ቦታ ባለቤት" : "Workspace Owner")}
                  </div>
                  <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>
                    {locale === "am" ? "ቀን፡ " : "Date: "} {new Date(selectedInvoiceForModal.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-md)", overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "var(--bg-elevated)", borderBottom: "1px solid var(--border)" }}>
                      <th style={{ padding: "10px 14px", textAlign: "left", color: "var(--text-muted)", fontWeight: 600 }}>
                        {locale === "am" ? "መግለጫ" : "Description"}
                      </th>
                      <th style={{ padding: "10px 14px", textAlign: "center", color: "var(--text-muted)", fontWeight: 600 }}>
                        {locale === "am" ? "የክፍያ ኡደት" : "Billing Cycle"}
                      </th>
                      <th style={{ padding: "10px 14px", textAlign: "right", color: "var(--text-muted)", fontWeight: 600 }}>
                        {locale === "am" ? "መጠን" : "Amount"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ padding: "14px 14px", color: "var(--text-primary)", fontWeight: 600 }}>
                        {selectedInvoiceForModal.description}
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)", fontWeight: 400, marginTop: 2 }}>
                          {locale === "am" ? "የአገልግሎት ጊዜ፡ " : "Service Period: "} {new Date(selectedInvoiceForModal.periodStart).toLocaleDateString()} – {new Date(selectedInvoiceForModal.periodEnd).toLocaleDateString()}
                        </div>
                      </td>
                      <td style={{ padding: "14px 14px", textAlign: "center", color: "var(--text-secondary)", textTransform: "capitalize" }}>
                        {selectedInvoiceForModal.billingCycle}
                      </td>
                      <td style={{ padding: "14px 14px", textAlign: "right", color: "var(--text-primary)", fontWeight: 700 }}>
                        {SUBSCRIPTION_CONFIG.defaultCurrencySymbol}{selectedInvoiceForModal.amount.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Total & Status Summary */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)" }}>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.5px", color: "var(--text-primary)", display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Check size={13} style={{ color: "var(--success)" }} />
                    {locale === "am" ? "ሁኔታ፡ ሙሉ በሙሉ የተከፈለ" : "STATUS: PAID IN FULL"}
                  </span>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
                    {locale === "am" ? "የገንዘብ አይነት፡ " : "Currency: "} {selectedInvoiceForModal.currency || SUBSCRIPTION_CONFIG.defaultCurrency}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>
                    {locale === "am" ? "ጠቅላላ የተከፈለ" : "Total Paid"}
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text-primary)" }}>
                    {SUBSCRIPTION_CONFIG.defaultCurrencySymbol}{selectedInvoiceForModal.amount.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, borderTop: "1px solid var(--border)", paddingTop: 16 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelectedInvoiceForModal(null)}
                >
                  {locale === "am" ? "ዝጋ" : "Close"}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => window.print()}
                >
                  <Printer size={15} />
                  {locale === "am" ? "አትም / PDF አስቀምጥ" : "Print / Save PDF"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
