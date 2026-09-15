"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Building2,
  CheckCircle,
  XCircle,
  Search,
  RotateCw,
  Ban,
  ExternalLink,
  LogIn,
  Loader2,
  Sliders,
  Wrench,
  Download,
  AlertTriangle,
  Activity,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";
import { authClient } from "@/lib/auth-client";

export default function AdminTenantsPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterPlan, setFilterPlan] = useState("all");
  const [healthFilter, setHealthFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [impersonatingOwnerId, setImpersonatingOwnerId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState("");

  // Modals state
  const [featuresModalTenant, setFeaturesModalTenant] = useState<any | null>(null);
  const [tempFeatureFlags, setTempFeatureFlags] = useState<Record<string, boolean>>({});
  const [savingFeatures, setSavingFeatures] = useState(false);

  const [rescueModalTenant, setRescueModalTenant] = useState<any | null>(null);
  const [purgeConfirmInput, setPurgeConfirmInput] = useState("");
  const [rescueLoading, setRescueLoading] = useState(false);

  // Emergency Extension Modal state
  const [extModalTenant, setExtModalTenant] = useState<any | null>(null);
  const [extDays, setExtDays] = useState(7);
  const [extReason, setExtReason] = useState("Telebirr / Chapa payment hold");
  const [extNotifyOwner, setExtNotifyOwner] = useState(true);
  const [extSubmitting, setExtSubmitting] = useState(false);


  const handleImpersonateOwner = async (ownerId: string, slug: string) => {
    setImpersonatingOwnerId(ownerId);
    try {
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: ownerId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Impersonation failed");
      if (data.useClientSDK) {
        await authClient.admin.impersonateUser({ userId: ownerId });
      }
      window.location.href = `/w/${slug}/dashboard`;
    } catch (err: any) {
      alert(err.message || "Failed to impersonate tenant owner");
      setImpersonatingOwnerId(null);
    }
  };


  const loadTenants = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/tenants");
      const data = await res.json();
      if (data.tenants) {
        setTenants(data.tenants);
      }
    } catch (e) {
      console.error("Error loading tenants:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTenants();
  }, []);

  const handleUpdateAccess = async (params: {
    organizationId: string;
    userId?: string;
    allowedAccess?: boolean;
    plan?: string;
    extendDays?: number;
    banUser?: boolean;
    role?: string;
  }) => {
    setUpdatingId(params.organizationId);
    try {
      const res = await fetch("/api/admin/tenants/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg("Tenant access updated successfully!");
        setTimeout(() => setSuccessMsg(""), 3500);
        await loadTenants();
      } else {
        alert(data.error || "Failed to update tenant access");
      }
    } catch (e: any) {
      alert(e.message || "Failed to update tenant access");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveFeatures = async () => {
    if (!featuresModalTenant) return;
    setSavingFeatures(true);
    try {
      const res = await fetch("/api/admin/tenants/features", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: featuresModalTenant.id,
          featureFlags: tempFeatureFlags,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg("Feature modules updated successfully!");
        setTimeout(() => setSuccessMsg(""), 3500);
        setFeaturesModalTenant(null);
        await loadTenants();
      } else {
        alert(data.error || "Failed to update features");
      }
    } catch (e: any) {
      alert(e.message || "Failed to update features");
    } finally {
      setSavingFeatures(false);
    }
  };

  const handlePurgeTestData = async () => {
    if (!rescueModalTenant) return;
    if (purgeConfirmInput !== "PURGE-TEST-DATA") {
      alert("Please type PURGE-TEST-DATA exactly to confirm.");
      return;
    }

    setRescueLoading(true);
    try {
      const res = await fetch("/api/admin/tenants/rescue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "purge-test-data",
          organizationId: rescueModalTenant.id,
          confirmToken: purgeConfirmInput,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message || "Test data successfully purged!");
        setRescueModalTenant(null);
        setPurgeConfirmInput("");
        await loadTenants();
      } else {
        alert(data.error || "Failed to purge test data");
      }
    } catch (e: any) {
      alert(e.message || "Failed to purge test data");
    } finally {
      setRescueLoading(false);
    }
  };

  const handleExportBackup = async (orgId: string, orgName: string) => {
    try {
      const res = await fetch("/api/admin/tenants/rescue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "export-backup",
          organizationId: orgId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.exportData) {
        const jsonStr = JSON.stringify(data.exportData, null, 2);
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `backup-${orgName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        alert(data.error || "Failed to export backup");
      }
    } catch (e: any) {
      alert(e.message || "Failed to export backup");
    }
  };

  const handleGrantExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extModalTenant) return;

    setExtSubmitting(true);
    try {
      const res = await fetch("/api/admin/subscriptions/extend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: extModalTenant.id,
          days: extDays,
          reason: extReason,
          notifyOwner: extNotifyOwner,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(data.message || `Granted +${extDays} days extension`);
        setTimeout(() => setSuccessMsg(""), 5000);
        setExtModalTenant(null);
        loadTenants();
      } else {
        alert(data.error || "Failed to grant emergency extension");
      }
    } catch (err: any) {
      alert(err.message || "Failed to grant emergency extension");
    } finally {
      setExtSubmitting(false);
    }
  };

  const filteredTenants = tenants.filter((t) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      (t.name || "").toLowerCase().includes(term) ||
      (t.slug || "").toLowerCase().includes(term) ||
      (t.owner?.name || "").toLowerCase().includes(term) ||
      (t.owner?.email || "").toLowerCase().includes(term);

    if (!matchesSearch) return false;

    if (filterPlan === "monthly") return t.subscription?.plan === "monthly";
    if (filterPlan === "yearly") return t.subscription?.plan === "yearly";
    if (filterPlan === "free") return !t.subscription || t.subscription?.plan === "free";
    if (filterPlan === "blocked")
      return t.owner?.banned || t.subscription?.allowedAccess === false;

    if (healthFilter !== "all" && t.healthStatus !== healthFilter) {
      return false;
    }

    return true;
  });

  const monthlyDef = SUBSCRIPTION_CONFIG.plans.monthly;
  const yearlyDef = SUBSCRIPTION_CONFIG.plans.yearly;
  const freeDef = SUBSCRIPTION_CONFIG.plans.free;

  return (
    <>
      <header className="header" style={{ borderBottom: "1px solid var(--border)" }}>
        <div style={{ flex: 1 }}>
          <div className="header-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Building2 size={22} color="var(--accent)" />
            Tenant Workspaces & Subscriptions
          </div>
          <div className="header-subtitle">
            Manage company workspaces, team seat capacities, and subscription billing overrides
          </div>
        </div>
        <button onClick={loadTenants} className="btn btn-secondary btn-sm" disabled={loading}>
          <RotateCw size={14} className={loading ? "spinner" : ""} />
          Refresh
        </button>
      </header>

      <div className="page-content">
        {successMsg && (
          <div className="alert alert-success mb-4" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <CheckCircle size={16} />
            {successMsg}
          </div>
        )}

        {/* Filter and Search Bar */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          <div style={{ position: "relative", minWidth: 280, flex: 1, maxWidth: 420 }}>
            <Search
              size={16}
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
              }}
            />
            <input
              type="text"
              placeholder="Search workspace, slug, or owner email..."
              className="form-input"
              style={{ paddingLeft: 38 }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[
              { id: "all", label: "All Plans" },
              {
                id: "monthly",
                label: `${monthlyDef.name} (${monthlyDef.currencySymbol}${monthlyDef.price})`,
              },
              {
                id: "yearly",
                label: `${yearlyDef.name} (${yearlyDef.currencySymbol}${yearlyDef.price})`,
              },
              { id: "free", label: freeDef.name },
              { id: "blocked", label: "Suspended" },
            ].map((f) => (
              <button
                key={f.id}
                className={`btn btn-sm ${filterPlan === f.id ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setFilterPlan(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Health Telemetry Quick Filter */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18, alignItems: "center" }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 4, marginRight: 4 }}>
            <Activity size={14} color="var(--accent)" /> Engagement Health:
          </span>
          {[
            { id: "all", label: "All Tenants" },
            { id: "active", label: "🟢 Active (Orders in 48h)" },
            { id: "at_risk", label: "🟡 At Risk (Inactivity)" },
            { id: "dormant", label: "🔴 Dormant (>7d)" },
            { id: "new", label: "🔵 New Workspace" },
          ].map((h) => (
            <button
              key={h.id}
              className={`btn btn-sm ${healthFilter === h.id ? "btn-primary" : "btn-secondary"}`}
              style={{ fontSize: 12, padding: "3px 10px", height: "auto" }}
              onClick={() => setHealthFilter(h.id)}
            >
              {h.label}
            </button>
          ))}
        </div>

        {/* Tenants Table */}
        <div className="card">
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ padding: 40, textAlign: "center" }}>
                <div className="spinner" style={{ width: 28, height: 28, margin: "0 auto" }} />
              </div>
            ) : filteredTenants.length === 0 ? (
              <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>
                No tenant workspaces matching your criteria.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Workspace (Tenant)</th>
                      <th>Health & Telemetry</th>
                      <th>Owner Account</th>
                      <th>Subscription Plan</th>
                      <th>Tenant Status</th>
                      <th>Valid Until</th>
                      <th style={{ textAlign: "right", minWidth: 280 }}>Super Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTenants.map((tenant) => {
                      const sub = tenant.subscription;
                      const isBanned = !!tenant.owner?.banned;
                      const hasAccess = !isBanned && sub?.isAccessAllowed;
                      const isUpdating = updatingId === tenant.id;
                      const plan = sub?.plan || "free";

                      return (
                        <tr key={tenant.id} style={{ opacity: isBanned ? 0.7 : 1 }}>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                              {tenant.logo ? (
                                <img
                                  src={tenant.logo}
                                  alt={tenant.name}
                                  style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: "var(--radius-sm)",
                                    objectFit: "cover",
                                  }}
                                />
                              ) : (
                                <div
                                  className="avatar avatar-sm"
                                  style={{
                                    background: "var(--gradient-brand)",
                                    color: "#fff",
                                    fontWeight: 700,
                                  }}
                                >
                                  {(tenant.name || "W")[0].toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                  <strong style={{ color: "var(--text-primary)" }}>{tenant.name}</strong>
                                  <span className="badge badge-blue" style={{ fontSize: 10, padding: "2px 6px" }}>
                                    {tenant.memberCount} {tenant.memberCount === 1 ? "member" : "members"}
                                  </span>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
                                  <Link
                                    href={`/w/${tenant.slug}/dashboard`}
                                    target="_blank"
                                    style={{
                                      fontSize: 12,
                                      color: "var(--accent)",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 3,
                                      textDecoration: "none",
                                    }}
                                  >
                                    /w/{tenant.slug}
                                    <ExternalLink size={10} />
                                  </Link>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td>
                            <div>
                              {tenant.healthStatus === "active" ? (
                                <span className="badge badge-green" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                  <CheckCircle size={11} /> Active ({tenant.orderCount7d || 0} orders / 7d)
                                </span>
                              ) : tenant.healthStatus === "at_risk" ? (
                                <span className="badge badge-yellow" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                  <AlertTriangle size={11} /> At Risk (Inactivity)
                                </span>
                              ) : tenant.healthStatus === "dormant" ? (
                                <span className="badge badge-red" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                  <XCircle size={11} /> Dormant (&gt;7d)
                                </span>
                              ) : (
                                <span className="badge badge-blue">New Workspace</span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>
                              {tenant.lastOrderAt ? `Last: ${new Date(tenant.lastOrderAt).toLocaleDateString()}` : "No orders"}
                            </div>
                          </td>

                          <td>
                            {tenant.owner ? (
                              <div>
                                <div style={{ fontWeight: 600, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 6 }}>
                                  {tenant.owner.name}
                                  {tenant.owner.banned && (
                                    <span className="badge badge-red" style={{ fontSize: 9, padding: "1px 5px" }}>
                                      Banned
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                                  {tenant.owner.email}
                                </div>
                              </div>
                            ) : (
                              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                                No owner assigned
                              </span>
                            )}
                          </td>

                          <td>
                            {plan === "yearly" ? (
                              <span className="badge badge-purple" style={{ fontWeight: 600 }}>
                                {yearlyDef.name} ({yearlyDef.currencySymbol}{yearlyDef.price}/yr)
                              </span>
                            ) : plan === "monthly" ? (
                              <span className="badge badge-blue" style={{ fontWeight: 600 }}>
                                {monthlyDef.name} ({monthlyDef.currencySymbol}{monthlyDef.price}/mo)
                              </span>
                            ) : (
                              <span className="badge" style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>
                                {freeDef.name}
                              </span>
                            )}
                          </td>

                          <td>
                            {isBanned ? (
                              <span className="badge badge-red" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <Ban size={12} /> Owner Banned
                              </span>
                            ) : hasAccess ? (
                              <span className="badge badge-green" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <CheckCircle size={12} /> Active
                              </span>
                            ) : (
                              <span className="badge badge-yellow" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <XCircle size={12} /> Suspended
                              </span>
                            )}
                          </td>

                          <td style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                            {sub?.endDate ? new Date(sub.endDate).toLocaleDateString() : "Permanent"}
                          </td>

                          <td style={{ textAlign: "right" }}>
                            <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center" }}>
                              {/* 0. Impersonate Owner Button */}
                              {tenant.owner && (
                                <button
                                  className="btn btn-sm btn-primary"
                                  style={{
                                    background: "var(--gradient-brand)",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 5,
                                    fontSize: 12,
                                    fontWeight: 600,
                                  }}
                                  title={`Impersonate ${tenant.owner.name || tenant.owner.email} and enter ${tenant.name}`}
                                  disabled={isUpdating || isBanned || impersonatingOwnerId === tenant.owner.id}
                                  onClick={() => handleImpersonateOwner(tenant.owner.id, tenant.slug)}
                                  id={`btn-impersonate-tenant-${tenant.id}`}
                                >
                                  {impersonatingOwnerId === tenant.owner.id ? (
                                    <>
                                      <Loader2 size={13} className="spinner" />
                                      Entering...
                                    </>
                                  ) : (
                                    <>
                                      <LogIn size={13} />
                                      Impersonate Owner
                                    </>
                                  )}
                                </button>
                              )}

                              {/* 0.1 Features Modal Trigger */}
                              <button
                                className="btn btn-sm btn-ghost"
                                title="Manage tenant feature flags (KDS, Rooms, Meat Log, Table QR, Inventory)"
                                onClick={() => {
                                  setFeaturesModalTenant(tenant);
                                  setTempFeatureFlags(
                                    tenant.featureFlags || {
                                      enableKds: true,
                                      enableRooms: true,
                                      enableMeatLog: true,
                                      enableTableQr: true,
                                      enableInventory: true,
                                    }
                                  );
                                }}
                              >
                                <Sliders size={13} /> Features
                              </button>

                              {/* 0.2 Rescue & Reset Modal Trigger */}
                              <button
                                className="btn btn-sm btn-ghost"
                                style={{ color: "var(--warning)" }}
                                title="Purge test data or export workspace backup"
                                onClick={() => {
                                  setRescueModalTenant(tenant);
                                  setPurgeConfirmInput("");
                                }}
                              >
                                <Wrench size={13} /> Rescue
                              </button>

                              {/* 0.3 Emergency Extension Modal Trigger */}
                              <button
                                className="btn btn-sm btn-ghost"
                                style={{ color: "#8b5cf6" }}
                                title="Grant 1-click emergency extension (+3, +7, +14 days)"
                                onClick={() => {
                                  setExtModalTenant(tenant);
                                  setExtDays(7);
                                  setExtReason("Telebirr / Chapa payment hold");
                                }}
                              >
                                <ShieldAlert size={13} /> Extend
                              </button>

                              {/* 1. Toggle Access Button */}
                              {hasAccess ? (
                                <button
                                  className="btn btn-sm btn-ghost"
                                  style={{ color: "var(--danger)" }}
                                  title="Revoke workspace access immediately"
                                  disabled={isUpdating}
                                  onClick={() =>
                                    handleUpdateAccess({
                                      organizationId: tenant.id,
                                      userId: tenant.owner?.id,
                                      allowedAccess: false,
                                    })
                                  }
                                >
                                  Suspend Workspace
                                </button>
                              ) : (
                                <button
                                  className="btn btn-sm btn-primary"
                                  style={{ background: "var(--success)", borderColor: "var(--success)" }}
                                  title="Restore workspace access"
                                  disabled={isUpdating}
                                  onClick={() =>
                                    handleUpdateAccess({
                                      organizationId: tenant.id,
                                      userId: tenant.owner?.id,
                                      allowedAccess: true,
                                      extendDays: 30,
                                      plan: plan === "free" ? "monthly" : plan,
                                    })
                                  }
                                >
                                  Restore Access
                                </button>
                              )}

                              {/* 2. Grant Monthly Access (+30 days) */}
                              <button
                                className="btn btn-sm btn-secondary"
                                title="Grant 1 month subscription access"
                                disabled={isUpdating}
                                onClick={() =>
                                  handleUpdateAccess({
                                    organizationId: tenant.id,
                                    userId: tenant.owner?.id,
                                    allowedAccess: true,
                                    plan: "monthly",
                                    extendDays: 30,
                                  })
                                }
                              >
                                +1 Mo ({monthlyDef.currencySymbol}{monthlyDef.price})
                              </button>

                              {/* 3. Grant Yearly Access (+365 days) */}
                              <button
                                className="btn btn-sm btn-secondary"
                                title="Grant 1 year subscription access"
                                disabled={isUpdating}
                                onClick={() =>
                                  handleUpdateAccess({
                                    organizationId: tenant.id,
                                    userId: tenant.owner?.id,
                                    allowedAccess: true,
                                    plan: "yearly",
                                    extendDays: 365,
                                  })
                                }
                              >
                                +1 Yr ({yearlyDef.currencySymbol}{yearlyDef.price})
                              </button>

                              {/* 4. Ban / Unban Owner */}
                              {tenant.owner && (
                                isBanned ? (
                                  <button
                                    className="btn btn-sm btn-secondary"
                                    style={{ color: "var(--success)" }}
                                    disabled={isUpdating}
                                    onClick={() =>
                                      handleUpdateAccess({
                                        organizationId: tenant.id,
                                        userId: tenant.owner.id,
                                        banUser: false,
                                      })
                                    }
                                  >
                                    Unban Owner
                                  </button>
                                ) : (
                                  <button
                                    className="btn btn-sm btn-ghost"
                                    style={{ color: "var(--text-muted)" }}
                                    title="Ban workspace owner"
                                    disabled={isUpdating}
                                    onClick={() => {
                                      if (confirm(`Are you sure you want to ban ${tenant.owner.name || tenant.owner.email}? This will block their login.`)) {
                                        handleUpdateAccess({
                                          organizationId: tenant.id,
                                          userId: tenant.owner.id,
                                          banUser: true,
                                        });
                                      }
                                    }}
                                  >
                                    <Ban size={14} />
                                  </button>
                                )
                              )}
                            </div>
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

      {/* Feature Flags Modal */}
      {featuresModalTenant && (
        <div
          className="modal-overlay"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setFeaturesModalTenant(null)}
        >
          <div
            className="card"
            style={{ maxWidth: 520, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Sliders size={18} color="var(--accent)" />
                  Feature Modules — {featuresModalTenant.name}
                </div>
                <div className="card-description">
                  Dynamically enable or restrict operational capabilities for this café workspace.
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setFeaturesModalTenant(null)}>
                ✕
              </button>
            </div>

            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {[
                {
                  key: "enableKds",
                  label: "Kitchen Display System (KDS)",
                  sub: "Live digital order dispatch screen for kitchen prep stations and baristas.",
                },
                {
                  key: "enableRooms",
                  label: "Room & Table Hold Management",
                  sub: "VIP lounge reservations, private room hold timers, and custom deposits.",
                },
                {
                  key: "enableMeatLog",
                  label: "Meat Log & Butcher Portions",
                  sub: "Raw meat inventory receiving, shrinkage tracking, and portion accountability.",
                },
                {
                  key: "enableTableQr",
                  label: "Customer QR Self-Ordering",
                  sub: "Dine-in guests can scan table QR codes to browse menu and order directly.",
                },
                {
                  key: "enableInventory",
                  label: "Inventory & Outflows Tracking",
                  sub: "Stock movement, ingredient depletion logs, and petty cash outflows.",
                },
              ].map((feat) => {
                const isEnabled = tempFeatureFlags[feat.key] !== false;
                return (
                  <div
                    key={feat.key}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 12,
                      padding: "10px 14px",
                      background: "var(--bg-elevated)",
                      borderRadius: "var(--radius-md)",
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 13, color: "var(--text-primary)" }}>{feat.label}</strong>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{feat.sub}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      onChange={(e) =>
                        setTempFeatureFlags((prev) => ({
                          ...prev,
                          [feat.key]: e.target.checked,
                        }))
                      }
                      style={{ width: 18, height: 18, cursor: "pointer", marginTop: 2 }}
                    />
                  </div>
                );
              })}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
                <button className="btn btn-secondary" onClick={() => setFeaturesModalTenant(null)}>
                  Cancel
                </button>
                <button
                  className="btn btn-primary"
                  disabled={savingFeatures}
                  onClick={handleSaveFeatures}
                >
                  {savingFeatures ? "Saving Modules..." : "Save Feature Flags"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tenant Rescue & Reset Modal */}
      {rescueModalTenant && (
        <div
          className="modal-overlay"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setRescueModalTenant(null)}
        >
          <div
            className="card"
            style={{ maxWidth: 540, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--warning)" }}>
                  <Wrench size={18} />
                  Workspace Maintenance & Rescue — {rescueModalTenant.name}
                </div>
                <div className="card-description">Administrative backup export and safe test data purge tools</div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setRescueModalTenant(null)}>
                ✕
              </button>
            </div>

            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {/* Export Backup Section */}
              <div style={{ padding: "14px", background: "var(--bg-elevated)", borderRadius: "var(--radius-md)" }}>
                <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>Export Workspace Configuration:</strong>
                <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "4px 0 12px" }}>
                  Download a complete JSON backup of this café's menus, categories, tables, and settings.
                </p>
                <button
                  className="btn btn-secondary btn-sm"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                  onClick={() => handleExportBackup(rescueModalTenant.id, rescueModalTenant.name)}
                >
                  <Download size={14} /> Download Configuration Backup (.json)
                </button>
              </div>

              {/* Purge Test Data Section */}
              <div style={{ padding: "14px", background: "rgba(239, 68, 68, 0.08)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--danger)", fontWeight: 700, fontSize: 14 }}>
                  <AlertTriangle size={16} />
                  Purge Test Orders & Register Shifts
                </div>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "6px 0 12px" }}>
                  Use this before a client's grand opening to clear all test POS orders, receipts, and cashier shifts.
                  <strong> Menus, tables, rooms, and staff accounts will be safely preserved.</strong>
                </p>

                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 12, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                    Type <code style={{ color: "var(--danger)", fontWeight: 700 }}>PURGE-TEST-DATA</code> to confirm:
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="PURGE-TEST-DATA"
                    value={purgeConfirmInput}
                    onChange={(e) => setPurgeConfirmInput(e.target.value)}
                  />
                </div>

                <button
                  className="btn btn-primary btn-sm"
                  style={{ background: "var(--danger)", borderColor: "var(--danger)" }}
                  disabled={rescueLoading || purgeConfirmInput !== "PURGE-TEST-DATA"}
                  onClick={handlePurgeTestData}
                >
                  {rescueLoading ? "Purging Transactions..." : "Confirm & Purge Test Data"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Emergency Extension Modal */}
      {extModalTenant && (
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
              maxWidth: 500,
              padding: 24,
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <ShieldAlert size={22} style={{ color: "#8b5cf6" }} />
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                  Emergency Extension: {extModalTenant.name}
                </h3>
              </div>
              <button
                onClick={() => setExtModalTenant(null)}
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
              {/* Quick Days Preset Pills */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                  Extension Duration:
                </label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                  {[
                    { days: 3, label: "+3 Days (Weekend)" },
                    { days: 7, label: "+7 Days (Standard)" },
                    { days: 14, label: "+14 Days (Hold)" },
                    { days: 30, label: "+30 Days (Month)" },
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
                  Reason / Reference:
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
                  <span>Dispatch confirmation email to owner ({extModalTenant.owner?.email || "owner"})</span>
                </label>
              </div>

              {/* Actions */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setExtModalTenant(null)}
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
                  disabled={extSubmitting}
                  style={{
                    padding: "8px 18px",
                    borderRadius: 6,
                    border: "none",
                    background: "#8b5cf6",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: extSubmitting ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 13,
                  }}
                >
                  <ShieldCheck size={16} />
                  {extSubmitting ? "Granting..." : `Grant +${extDays} Days`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
