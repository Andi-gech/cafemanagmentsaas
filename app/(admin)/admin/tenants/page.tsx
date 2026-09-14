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
} from "lucide-react";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";
import { authClient } from "@/lib/auth-client";

export default function AdminTenantsPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterPlan, setFilterPlan] = useState("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [impersonatingOwnerId, setImpersonatingOwnerId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState("");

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
              { id: "all", label: "All Tenants" },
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
    </>
  );
}
