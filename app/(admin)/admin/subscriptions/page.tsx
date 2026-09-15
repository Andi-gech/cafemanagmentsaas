"use client";

import { useEffect, useState } from "react";
import {
  CreditCard,
  Banknote,
  TrendingUp,
  CheckCircle2,
  Calendar,
  Sparkles,
  Layers,
  ArrowUpRight,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Send,
  X,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";

export default function AdminSubscriptionsPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [tenants, setTenants] = useState<any[]>([]);

  // Filter state
  const [statusFilter, setStatusFilter] = useState<"all" | "grace" | "active" | "expired">("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOrgId, setSelectedOrgId] = useState("");
  const [selectedOrgName, setSelectedOrgName] = useState("");
  const [extDays, setExtDays] = useState(7);
  const [extReason, setExtReason] = useState("Telebirr / Chapa reconciliation pending");
  const [extNotifyOwner, setExtNotifyOwner] = useState(true);
  const [submittingExt, setSubmittingExt] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = () => {
    setLoading(true);
    Promise.all([
      fetch("/api/admin/stats").then((r) => r.json()),
      fetch("/api/admin/tenants").then((r) => r.json()),
    ])
      .then(([statsData, tenantsData]) => {
        if (statsData.stats) setStats(statsData.stats);
        if (tenantsData.tenants) setTenants(tenantsData.tenants);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const openExtensionModal = (tenant?: any) => {
    if (tenant) {
      setSelectedOrgId(tenant.id || tenant.subscription?.organizationId);
      setSelectedOrgName(tenant.name || tenant.primaryOrg?.name || "Workspace");
    } else if (tenants.length > 0) {
      setSelectedOrgId(tenants[0].id);
      setSelectedOrgName(tenants[0].name || "Workspace");
    }
    setExtDays(7);
    setExtReason("Telebirr / Chapa payment reconciliation hold");
    setExtNotifyOwner(true);
    setModalOpen(true);
  };

  const handleGrantExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrgId) {
      showFeedback("error", "Please choose a workspace.");
      return;
    }

    setSubmittingExt(true);
    try {
      const res = await fetch("/api/admin/subscriptions/extend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: selectedOrgId,
          days: extDays,
          reason: extReason,
          notifyOwner: extNotifyOwner,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        showFeedback("success", data.message || `Granted +${extDays} days emergency extension!`);
        setModalOpen(false);
        loadData();
      } else {
        showFeedback("error", data.error || "Failed to grant emergency extension.");
      }
    } catch (err: any) {
      console.error("Extension error:", err);
      showFeedback("error", "Network error while granting emergency extension.");
    } finally {
      setSubmittingExt(false);
    }
  };

  // Filter tenants
  const filteredTenants = tenants.filter((t) => {
    const billing = t.subscription?.billingDetails;
    if (statusFilter === "grace") return billing?.isInGracePeriod;
    if (statusFilter === "expired") return billing?.billingState === "expired";
    if (statusFilter === "active") return billing?.billingState === "active";
    return true;
  });

  const graceCount = tenants.filter((t) => t.subscription?.billingDetails?.isInGracePeriod).length;

  return (
    <>
      <header className="header" style={{ borderBottom: "1px solid var(--border)" }}>
        <div style={{ flex: 1 }}>
          <div className="header-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CreditCard size={22} color="var(--purple)" />
            Subscriptions & Revenue Management
          </div>
          <div className="header-subtitle">
            Overview of tenant subscriptions, billing cycles, monthly vs yearly metrics & emergency grace buffers
          </div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={() => openExtensionModal()}
            className="btn btn-primary btn-sm"
            style={{ display: "flex", alignItems: "center", gap: 6, background: "var(--purple, #8b5cf6)" }}
          >
            <ShieldAlert size={15} />
            Grant Emergency Extension
          </button>
          <Link href="/admin/tenants" className="btn btn-secondary btn-sm">
            Manage Tenants
          </Link>
        </div>
      </header>

      <div className="page-content">
        {/* Feedback Alert */}
        {feedback && (
          <div
            style={{
              padding: "12px 18px",
              borderRadius: 8,
              marginBottom: 20,
              display: "flex",
              alignItems: "center",
              gap: 10,
              background: feedback.type === "success" ? "rgba(16, 185, 129, 0.12)" : "rgba(239, 68, 68, 0.12)",
              border: `1px solid ${feedback.type === "success" ? "rgba(16, 185, 129, 0.3)" : "rgba(239, 68, 68, 0.3)"}`,
              color: feedback.type === "success" ? "var(--success, #10b981)" : "var(--danger, #ef4444)",
              fontSize: 14,
            }}
          >
            {feedback.type === "success" ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Grace Period Alert Banner if any cafes are in grace buffer */}
        {graceCount > 0 && (
          <div
            style={{
              padding: "12px 18px",
              borderRadius: 8,
              marginBottom: 20,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "rgba(245, 158, 11, 0.12)",
              border: "1px solid rgba(245, 158, 11, 0.3)",
              color: "#f59e0b",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Clock size={18} />
              <span style={{ fontSize: 13, fontWeight: 600 }}>
                {graceCount} restaurant{graceCount !== 1 ? "s are" : " is"} currently operating under the 5-day{" "}
                <strong>Billing Grace Period</strong>. Cash registers remain live without interruption.
              </span>
            </div>
            <button
              onClick={() => setStatusFilter("grace")}
              style={{
                background: "#f59e0b",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                padding: "4px 12px",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              View In-Grace Tenants
            </button>
          </div>
        )}

        {/* Metric Cards */}
        <div className="stats-grid mb-6">
          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon purple">
                <Banknote size={20} />
              </div>
              <span className="stat-badge purple">MRR</span>
            </div>
            <div>
              <div className="stat-value">ETB {stats?.mrr?.toLocaleString() || 0}</div>
              <div className="stat-label">Monthly Recurring Revenue</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon teal">
                <TrendingUp size={20} />
              </div>
              <span className="stat-badge teal">ARR</span>
            </div>
            <div>
              <div className="stat-value">ETB {stats?.arr?.toLocaleString() || 0}</div>
              <div className="stat-label">Annualized Run Rate</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon blue">
                <Layers size={20} />
              </div>
              <span className="stat-badge blue">Subscribers</span>
            </div>
            <div>
              <div className="stat-value">{stats?.activeSubscriptions || 0}</div>
              <div className="stat-label">Total Active Subscribers</div>
            </div>
          </div>
        </div>

        {/* Plan Pricing Matrix */}
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: "var(--text-primary)" }}>
          Configured Subscription Plans
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20, marginBottom: 32 }}>
          {/* Free Trial */}
          <div className="card" style={{ padding: 24 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 8 }}>
              {SUBSCRIPTION_CONFIG.plans.free.name}
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: "var(--text-primary)", marginBottom: 12 }}>
              ETB 0 <span style={{ fontSize: 14, fontWeight: 400, color: "var(--text-muted)" }}>/ 7 days</span>
            </div>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16 }}>
              {SUBSCRIPTION_CONFIG.plans.free.description}
            </p>
            <div style={{ fontSize: 13, color: "var(--text-muted)", borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
              Active Workspaces: <strong>{stats?.freeCount || 0}</strong>
            </div>
          </div>

          {/* Busy Café & Bar (Monthly) */}
          <div className="card" style={{ padding: 24, border: "1px solid var(--accent)", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--accent)" }}>{SUBSCRIPTION_CONFIG.plans.cafe.name}</div>
              <span className="badge badge-blue">Popular</span>
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: "var(--text-primary)", marginBottom: 12 }}>
              ETB {SUBSCRIPTION_CONFIG.plans.cafe.price.toLocaleString()} <span style={{ fontSize: 14, fontWeight: 400, color: "var(--text-muted)" }}>/ month</span>
            </div>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16 }}>
              {SUBSCRIPTION_CONFIG.plans.cafe.description}
            </p>
            <div style={{ fontSize: 13, color: "var(--text-muted)", borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
              Active Subscribers: <strong>{stats?.monthlyCount || 0}</strong> (ETB {((stats?.monthlyCount || 0) * SUBSCRIPTION_CONFIG.plans.cafe.price).toLocaleString()}/mo)
            </div>
          </div>

          {/* Yearly Pro */}
          <div className="card" style={{ padding: 24, border: "1px solid var(--purple)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--purple)" }}>{SUBSCRIPTION_CONFIG.plans.yearly.name}</div>
              <span className="badge badge-purple">Save {SUBSCRIPTION_CONFIG.plans.yearly.currencySymbol}{(SUBSCRIPTION_CONFIG.plans.cafe.price * 12 - SUBSCRIPTION_CONFIG.plans.yearly.price).toLocaleString()}</span>
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: "var(--text-primary)", marginBottom: 12 }}>
              ETB {SUBSCRIPTION_CONFIG.plans.yearly.price.toLocaleString()} <span style={{ fontSize: 14, fontWeight: 400, color: "var(--text-muted)" }}>/ year</span>
            </div>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16 }}>
              {SUBSCRIPTION_CONFIG.plans.yearly.description}
            </p>
            <div style={{ fontSize: 13, color: "var(--text-muted)", borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
              Active Subscribers: <strong>{stats?.yearlyCount || 0}</strong> (ETB {((stats?.yearlyCount || 0) * SUBSCRIPTION_CONFIG.plans.yearly.price).toLocaleString()}/yr)
            </div>
          </div>
        </div>

        {/* Tenant Subscriptions Table with Filter Tabs */}
        <div className="card">
          <div
            className="card-header"
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}
          >
            <div>
              <div className="card-title">Tenant Subscriptions & Emergency Control</div>
              <div className="card-description">Operational status, grace periods, and emergency override extensions</div>
            </div>

            {/* Filter Pills */}
            <div style={{ display: "flex", gap: 8 }}>
              {[
                { id: "all", label: "All Workspaces" },
                { id: "grace", label: `Grace Period (${graceCount})` },
                { id: "active", label: "Active" },
                { id: "expired", label: "Expired / Locked" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id as any)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    border: "1px solid var(--border)",
                    cursor: "pointer",
                    background: statusFilter === tab.id ? "var(--primary)" : "var(--bg-main, #0b1118)",
                    color: statusFilter === tab.id ? "#fff" : "var(--foreground)",
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card-body" style={{ padding: 0 }}>
            {filteredTenants.length === 0 ? (
              <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
                No workspaces matching the current filter.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Workspace</th>
                      <th>Owner</th>
                      <th>Plan</th>
                      <th>Operational Status</th>
                      <th>Coverage Ends</th>
                      <th style={{ textAlign: "right" }}>Emergency Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTenants.map((t) => {
                      const billing = t.subscription?.billingDetails;
                      const isGrace = billing?.isInGracePeriod;
                      const isExpired = billing?.billingState === "expired";
                      const isExtended = Boolean(t.subscription?.emergencyExtension);
                      const ext = t.subscription?.emergencyExtension;

                      return (
                        <tr key={t.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{t.name || "Workspace"}</div>
                            <div style={{ fontSize: 11, color: "var(--muted)", fontFamily: "monospace" }}>
                              {t.slug || t.id}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: 13 }}>{t.owner?.name || "No Owner"}</div>
                            <div style={{ fontSize: 11, color: "var(--muted)" }}>{t.owner?.email || ""}</div>
                          </td>
                          <td>
                            {t.subscription?.plan === "yearly" ? (
                              <span className="badge badge-purple">Pro Yearly</span>
                            ) : t.subscription?.plan === "monthly" || t.subscription?.plan === "cafe" ? (
                              <span className="badge badge-blue">Pro Monthly</span>
                            ) : (
                              <span className="badge badge-gray">Free Trial</span>
                            )}
                          </td>
                          <td>
                            {isGrace ? (
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                  padding: "3px 8px",
                                  borderRadius: 4,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  background: "rgba(245, 158, 11, 0.15)",
                                  color: "#f59e0b",
                                  border: "1px solid rgba(245, 158, 11, 0.3)",
                                }}
                              >
                                <AlertTriangle size={12} />
                                Grace Period ({billing.graceDaysRemaining}d left)
                              </span>
                            ) : isExpired ? (
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                  padding: "3px 8px",
                                  borderRadius: 4,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  background: "rgba(239, 68, 68, 0.15)",
                                  color: "#ef4444",
                                }}
                              >
                                Expired / Locked
                              </span>
                            ) : isExtended ? (
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                  padding: "3px 8px",
                                  borderRadius: 4,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  background: "rgba(139, 92, 246, 0.15)",
                                  color: "#8b5cf6",
                                }}
                                title={`Reason: ${ext?.reason || "Emergency hold"}`}
                              >
                                <ShieldCheck size={12} />
                                Extended (+{ext?.days}d)
                              </span>
                            ) : (
                              <span className="badge badge-green">Active Service</span>
                            )}
                          </td>
                          <td style={{ fontSize: 13, color: "var(--text-muted)" }}>
                            {t.subscription?.endDate
                              ? new Date(t.subscription.endDate).toLocaleDateString()
                              : "N/A"}
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <button
                              onClick={() => openExtensionModal(t)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                padding: "5px 12px",
                                fontSize: 12,
                                fontWeight: 600,
                                borderRadius: 6,
                                background: "var(--bg-main, #0b1118)",
                                border: "1px solid var(--border)",
                                color: "var(--foreground)",
                                cursor: "pointer",
                              }}
                            >
                              <ShieldAlert size={14} style={{ color: "#8b5cf6" }} />
                              Extend
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Emergency Extension Modal */}
      {modalOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 20,
          }}
        >
          <div
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              width: "100%",
              maxWidth: 520,
              padding: 24,
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <ShieldAlert size={22} style={{ color: "#8b5cf6" }} />
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Grant Emergency Extension</h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 18 }}
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 20 }}>
              Instantly grants operational extension days, refreshes the 5-day grace period, and ensures restaurant POS
              registers, KDS, and waitstaff tools remain 100% active.
            </p>

            <form onSubmit={handleGrantExtension}>
              {/* Target Workspace */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                  Target Workspace:
                </label>
                <select
                  value={selectedOrgId}
                  onChange={(e) => {
                    setSelectedOrgId(e.target.value);
                    const target = tenants.find((t) => t.id === e.target.value);
                    setSelectedOrgName(target?.name || "Workspace");
                  }}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: 6,
                    border: "1px solid var(--border)",
                    background: "var(--bg-main, #0b1118)",
                    color: "var(--foreground)",
                    fontSize: 13,
                  }}
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.slug || t.id})
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Days Preset Pills */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                  Extension Duration:
                </label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                  {[
                    { days: 3, label: "+3 Days (Weekend Pass)" },
                    { days: 7, label: "+7 Days (Recommended)" },
                    { days: 14, label: "+14 Days (Bank Hold)" },
                    { days: 30, label: "+30 Days (Full Month)" },
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.days}
                      onClick={() => setExtDays(p.days)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 600,
                        border: `1px solid ${extDays === p.days ? "#8b5cf6" : "var(--border)"}`,
                        background: extDays === p.days ? "rgba(139, 92, 246, 0.15)" : "var(--bg-main, #0b1118)",
                        color: extDays === p.days ? "#8b5cf6" : "var(--foreground)",
                        cursor: "pointer",
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>Or custom days:</span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={extDays}
                    onChange={(e) => setExtDays(parseInt(e.target.value) || 1)}
                    style={{
                      width: 80,
                      padding: "6px 10px",
                      borderRadius: 6,
                      border: "1px solid var(--border)",
                      background: "var(--bg-main, #0b1118)",
                      color: "var(--foreground)",
                      fontSize: 13,
                    }}
                  />
                </div>
              </div>

              {/* Reason */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                  Reason / Operational Reference:
                </label>
                <input
                  type="text"
                  value={extReason}
                  onChange={(e) => setExtReason(e.target.value)}
                  placeholder="e.g. Telebirr downtime, bank reconciliation in progress"
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: 6,
                    border: "1px solid var(--border)",
                    background: "var(--bg-main, #0b1118)",
                    color: "var(--foreground)",
                    fontSize: 13,
                    marginBottom: 8,
                  }}
                />
                {/* Quick reason chips */}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {[
                    "Telebirr SMS gateway delay",
                    "CBE bank reconciliation pending",
                    "Owner weekend grace request",
                    "Promotional evaluation period",
                  ].map((chip) => (
                    <span
                      key={chip}
                      onClick={() => setExtReason(chip)}
                      style={{
                        fontSize: 11,
                        padding: "2px 8px",
                        borderRadius: 4,
                        background: "var(--bg-main, #0b1118)",
                        border: "1px solid var(--border)",
                        color: "var(--muted)",
                        cursor: "pointer",
                      }}
                    >
                      + {chip}
                    </span>
                  ))}
                </div>
              </div>

              {/* Notify Owner Checkbox */}
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={extNotifyOwner}
                    onChange={(e) => setExtNotifyOwner(e.target.checked)}
                    style={{ accentColor: "var(--primary)" }}
                  />
                  <span>Dispatch reassuring confirmation email to workspace owner</span>
                </label>
              </div>

              {/* Actions */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 6,
                    border: "1px solid var(--border)",
                    background: "transparent",
                    color: "var(--foreground)",
                    cursor: "pointer",
                    fontSize: 13,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingExt}
                  style={{
                    padding: "8px 18px",
                    borderRadius: 6,
                    border: "none",
                    background: "#8b5cf6",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: submittingExt ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 13,
                  }}
                >
                  <ShieldCheck size={16} />
                  {submittingExt ? "Granting..." : `Grant +${extDays} Days`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
