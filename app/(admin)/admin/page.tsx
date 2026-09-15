"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  CreditCard,
  TrendingUp,
  Banknote,
  Building2,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldCheck,
  Calendar,
  UserCheck,
  LogIn,
  Loader2,
  Terminal,
} from "lucide-react";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";
import { authClient } from "@/lib/auth-client";

export default function AdminOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [recentUsers, setRecentUsers] = useState<any[]>([]);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);

  const handleImpersonate = async (userId: string) => {
    setImpersonatingId(userId);
    try {
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Impersonation failed");
      if (data.useClientSDK) {
        await authClient.admin.impersonateUser({ userId });
      }
      window.location.href = data.redirectUrl || "/dashboard";
    } catch (err: any) {
      alert(err.message || "Failed to impersonate user");
      setImpersonatingId(null);
    }
  };


  useEffect(() => {
    fetch("/api/admin/stats")
      .then((res) => res.json())
      .then((data) => {
        if (data.stats) {
          setStats(data.stats);
          setRecentUsers(data.recentUsers || []);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="page-content" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: 400 }}>
        <div className="spinner" style={{ width: 28, height: 28 }} />
      </div>
    );
  }

  const statItems = [
    {
      label: "Total Tenants / Companies",
      value: stats?.totalOrgs || 0,
      sub: `${stats?.totalUsers || 0} registered users`,
      icon: Building2,
      color: "var(--accent)",
      badgeClass: "blue",
    },
    {
      label: "Active Subscriptions",
      value: stats?.activeSubscriptions || 0,
      sub: `${stats?.monthlyCount || 0} monthly, ${stats?.yearlyCount || 0} yearly`,
      icon: CheckCircle2,
      color: "var(--success)",
      badgeClass: "green",
    },
    {
      label: "Estimated MRR",
      value: `ETB ${stats?.mrr?.toLocaleString() || 0}`,
      sub: "Monthly recurring revenue",
      icon: Banknote,
      color: "var(--purple)",
      badgeClass: "purple",
    },
    {
      label: "Annual Run Rate (ARR)",
      value: `ETB ${stats?.arr?.toLocaleString() || 0}`,
      sub: "Annualized subscription revenue",
      icon: TrendingUp,
      color: "var(--teal)",
      badgeClass: "teal",
    },
  ];

  return (
    <>
      <header className="header" style={{ borderBottom: "1px solid var(--border)" }}>
        <div style={{ flex: 1 }}>
          <div className="header-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <ShieldCheck size={22} color="var(--warning)" />
            Super Admin Portal
          </div>
          <div className="header-subtitle">
            Manage owners, company tenants, and toggle monthly/yearly subscription access
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/system-logs" className="btn btn-secondary btn-sm" id="btn-admin-system-logs" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Terminal size={15} color="var(--primary)" />
            Live System Logs
          </Link>
          <Link href="/admin/users" className="btn btn-secondary btn-sm" id="btn-admin-manage-users">
            <UserCheck size={15} />
            Manage Users
          </Link>
          <Link href="/admin/tenants" className="btn btn-primary btn-sm" id="btn-admin-manage-tenants">
            <Users size={15} />
            Manage Tenants
          </Link>
        </div>
      </header>

      <div className="page-content">
        {/* Live System Activity Banner */}
        <div
          style={{
            background: "linear-gradient(90deg, rgba(54, 200, 25, 0.08) 0%, rgba(59, 130, 246, 0.08) 100%)",
            border: "1px solid rgba(54, 200, 25, 0.3)",
            borderRadius: "var(--radius-md)",
            padding: "14px 20px",
            marginBottom: 20,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: "rgba(54, 200, 25, 0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--primary)",
              }}
            >
              <Terminal size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                System & User Activity Engine Active
                <span className="badge badge-green" style={{ fontSize: 10, padding: "1px 6px" }}>100% AUDIT</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                Real-time forensic telemetry capturing 100% of staff orders, cash shifts, inventory reconciliations, and auth events.
              </div>
            </div>
          </div>

          <Link href="/admin/system-logs" className="btn btn-primary btn-sm" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span>Open System Activity Console</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {/* Top Stats Grid */}
        <div className="stats-grid mb-6">
          {statItems.map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={i} className="stat-card">
                <div className="stat-header">
                  <div
                    className="stat-icon"
                    style={{ background: `${item.color}15`, color: item.color }}
                  >
                    <Icon size={20} />
                  </div>
                  <span className={`stat-badge ${item.badgeClass}`}>{item.label.split(" ")[0]}</span>
                </div>
                <div>
                  <div className="stat-value">{item.value}</div>
                  <div className="stat-label">{item.label}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                    {item.sub}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Subscription Plans Distribution */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 18, marginBottom: 24 }}>
          <div className="card" style={{ padding: "20px 24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span className="badge badge-blue">Café & Bar Plan</span>
              <span style={{ fontSize: 18, fontWeight: 700, color: "var(--accent)" }}>ETB {SUBSCRIPTION_CONFIG.plans.cafe.price.toLocaleString()}/mo</span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "var(--text-primary)" }}>
              {stats?.monthlyCount || 0}
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
              Active monthly company tenants
            </div>
          </div>

          <div className="card" style={{ padding: "20px 24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span className="badge badge-purple">Yearly Pro (2 Mo Free)</span>
              <span style={{ fontSize: 18, fontWeight: 700, color: "var(--purple)" }}>ETB {SUBSCRIPTION_CONFIG.plans.yearly.price.toLocaleString()}/yr</span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "var(--text-primary)" }}>
              {stats?.yearlyCount || 0}
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
              Annual subscribers with long-term commitment
            </div>
          </div>

          <div className="card" style={{ padding: "20px 24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span className="badge">Free Trial / Inactive</span>
              <span style={{ fontSize: 18, fontWeight: 700, color: "var(--text-muted)" }}>ETB 0</span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "var(--text-primary)" }}>
              {stats?.freeCount || 0}
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
              Free tier or expired tenant workspaces
            </div>
          </div>
        </div>

        {/* Recent Registrations Table */}
        <div className="card">
          <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div className="card-title">Recent Tenant Registrations</div>
              <div className="card-description">Newest owners and users registered in your platform</div>
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <Link href="/admin/users" className="btn btn-ghost btn-sm">
                View all users <ArrowRight size={14} style={{ marginLeft: 4 }} />
              </Link>
              <Link href="/admin/tenants" className="btn btn-ghost btn-sm">
                View all tenants <ArrowRight size={14} style={{ marginLeft: 4 }} />
              </Link>
            </div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {recentUsers.length === 0 ? (
              <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
                No tenants found
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Tenant Name</th>
                      <th>Email</th>
                      <th>System Role</th>
                      <th>Registered</th>
                      <th>Account Status</th>
                      <th style={{ textAlign: "right" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentUsers.map((user) => (
                      <tr key={user.id}>
                        <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div className="avatar avatar-sm">
                              {(user.name || "U")[0].toUpperCase()}
                            </div>
                            {user.name || "Anonymous Tenant"}
                          </div>
                        </td>
                        <td style={{ color: "var(--text-secondary)" }}>{user.email}</td>
                        <td>
                          {user.role === "admin" ? (
                            <span className="badge badge-yellow">Super Admin</span>
                          ) : (
                            <span className="badge">Tenant Owner</span>
                          )}
                        </td>
                        <td style={{ color: "var(--text-muted)", fontSize: 13 }}>
                          {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "Recent"}
                        </td>
                        <td>
                          {user.banned ? (
                            <span className="badge badge-red" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <XCircle size={12} /> Banned
                            </span>
                          ) : (
                            <span className="badge badge-green" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <CheckCircle2 size={12} /> Active
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: 6, alignItems: "center", justifyContent: "flex-end" }}>
                            <button
                              className="btn btn-sm btn-primary"
                              style={{
                                background: "var(--gradient-brand)",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                padding: "4px 8px",
                                fontSize: 12,
                              }}
                              title={`Impersonate ${user.name || user.email}`}
                              disabled={user.banned || impersonatingId === user.id}
                              onClick={() => handleImpersonate(user.id)}
                            >
                              {impersonatingId === user.id ? (
                                <Loader2 size={12} className="spinner" />
                              ) : (
                                <LogIn size={12} />
                              )}
                              Impersonate
                            </button>
                            <Link href="/admin/users" className="btn btn-ghost btn-sm">
                              Manage
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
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
