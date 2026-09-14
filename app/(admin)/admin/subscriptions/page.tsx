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
} from "lucide-react";
import Link from "next/link";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";

export default function AdminSubscriptionsPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [tenants, setTenants] = useState<any[]>([]);

  useEffect(() => {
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
  }, []);

  const activePaidTenants = tenants.filter(
    (t) => t.subscription && ["monthly", "yearly"].includes(t.subscription.plan)
  );

  return (
    <>
      <header className="header" style={{ borderBottom: "1px solid var(--border)" }}>
        <div style={{ flex: 1 }}>
          <div className="header-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CreditCard size={22} color="var(--purple)" />
            Subscriptions & Revenue Management
          </div>
          <div className="header-subtitle">
            Overview of tenant subscriptions, billing cycles, monthly vs yearly metrics
          </div>
        </div>
        <Link href="/admin/tenants" className="btn btn-primary btn-sm">
          Manage Tenant Access
        </Link>
      </header>

      <div className="page-content">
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
              Active Companies: <strong>{stats?.freeCount || 0}</strong>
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

        {/* Active Paid Subscribers List */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Active Paid Subscribers</div>
              <div className="card-description">Tenants currently on monthly or yearly plans</div>
            </div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {activePaidTenants.length === 0 ? (
              <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
                No active paid subscribers yet. You can grant access directly in the Tenants tab.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Tenant</th>
                      <th>Company</th>
                      <th>Plan Type</th>
                      <th>Cycle Price</th>
                      <th>Expires / Renews</th>
                      <th>Access Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePaidTenants.map((tenant) => (
                      <tr key={tenant.id}>
                        <td style={{ fontWeight: 600 }}>{tenant.name || tenant.email}</td>
                        <td style={{ color: "var(--text-secondary)" }}>
                          {tenant.primaryOrg?.name || "Workspace"}
                        </td>
                        <td>
                          {tenant.subscription?.plan === "yearly" ? (
                            <span className="badge badge-purple">Pro Yearly</span>
                          ) : (
                            <span className="badge badge-blue">Pro Monthly</span>
                          )}
                        </td>
                        <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                          {tenant.subscription?.plan === "yearly"
                            ? `ETB ${SUBSCRIPTION_CONFIG.plans.yearly.price.toLocaleString()}/yr`
                            : `ETB ${SUBSCRIPTION_CONFIG.plans.cafe.price.toLocaleString()}/mo`}
                        </td>
                        <td style={{ fontSize: 13, color: "var(--text-muted)" }}>
                          {tenant.subscription?.endDate
                            ? new Date(tenant.subscription.endDate).toLocaleDateString()
                            : "N/A"}
                        </td>
                        <td>
                          {tenant.subscription?.isAccessAllowed ? (
                            <span className="badge badge-green">Allowed</span>
                          ) : (
                            <span className="badge badge-yellow">Revoked</span>
                          )}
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
