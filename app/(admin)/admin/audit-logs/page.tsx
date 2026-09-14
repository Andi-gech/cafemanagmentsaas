"use client";

import { useEffect, useState } from "react";
import {
  ShieldAlert,
  Search,
  RotateCw,
  Clock,
  User,
  Shield,
  CreditCard,
  Building2,
  FileText,
  AlertCircle,
  Eye,
  Activity,
} from "lucide-react";

interface AuditLog {
  id: string;
  adminEmail: string;
  action: string;
  category: string;
  targetType: string;
  targetId?: string;
  targetName?: string;
  metadata: Record<string, any>;
  ip?: string;
  createdAt: string;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, security: 0, billing: 0, tenants: 0 });
  const [category, setCategory] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const fetchLogs = async (targetPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: targetPage.toString(),
        limit: "25",
        category,
        search: searchTerm,
      });

      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setLogs(data.logs || []);
        setStats(data.stats || { total: 0, security: 0, billing: 0, tenants: 0 });
        setTotalPages(data.pagination?.totalPages || 1);
        setPage(data.pagination?.page || 1);
      }
    } catch (err) {
      console.error("Failed to load audit logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, [category]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs(1);
  };

  const getActionBadgeClass = (action: string) => {
    if (action.includes("BAN") || action.includes("DELETE") || action.includes("PURGE")) return "badge-red";
    if (action.includes("IMPERSONATE")) return "badge-yellow";
    if (action.includes("ROLE") || action.includes("BROADCAST")) return "badge-purple";
    if (action.includes("RESTORE") || action.includes("UNBAN") || action.includes("VERIFY")) return "badge-green";
    return "badge-blue";
  };

  return (
    <>
      <header className="header" style={{ borderBottom: "1px solid var(--border)" }}>
        <div style={{ flex: 1 }}>
          <div className="header-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Activity size={22} color="var(--accent)" />
            Security & Operational Audit Trail
          </div>
          <div className="header-subtitle">
            Forensic history of all administrative interventions, impersonation sessions, role adjustments, and tenant overrides
          </div>
        </div>

        <button onClick={() => fetchLogs(page)} className="btn btn-secondary btn-sm" disabled={loading}>
          <RotateCw size={14} className={loading ? "spinner" : ""} />
          Refresh
        </button>
      </header>

      <div className="page-content">
        {/* Metric Cards */}
        <div className="stats-grid mb-6">
          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(59, 130, 246, 0.12)", color: "var(--accent)" }}>
                <FileText size={20} />
              </div>
              <span className="stat-badge blue">Total</span>
            </div>
            <div>
              <div className="stat-value">{stats.total}</div>
              <div className="stat-label">Logged Operations</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(239, 68, 68, 0.12)", color: "var(--danger)" }}>
                <ShieldAlert size={20} />
              </div>
              <span className="stat-badge red">Security</span>
            </div>
            <div>
              <div className="stat-value">{stats.security}</div>
              <div className="stat-label">Account & Role Events</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(168, 85, 247, 0.12)", color: "var(--purple)" }}>
                <CreditCard size={20} />
              </div>
              <span className="stat-badge purple">Billing</span>
            </div>
            <div>
              <div className="stat-value">{stats.billing}</div>
              <div className="stat-label">Subscription Overrides</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(34, 197, 94, 0.12)", color: "var(--success)" }}>
                <Building2 size={20} />
              </div>
              <span className="stat-badge green">Tenants</span>
            </div>
            <div>
              <div className="stat-value">{stats.tenants}</div>
              <div className="stat-label">Tenant Operations</div>
            </div>
          </div>
        </div>

        {/* Search & Category Filter Toolbar */}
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
          <form onSubmit={handleSearchSubmit} style={{ position: "relative", minWidth: 280, flex: 1, maxWidth: 420 }}>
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
              placeholder="Search by admin email, target, or action..."
              className="form-input"
              style={{ paddingLeft: 38 }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </form>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "all", label: "All Categories" },
              { id: "security", label: "Security & Access" },
              { id: "tenants", label: "Tenant Workspaces" },
              { id: "billing", label: "Subscriptions" },
              { id: "broadcasts", label: "Broadcasts" },
              { id: "system", label: "System Maintenance" },
            ].map((c) => (
              <button
                key={c.id}
                className={`btn btn-sm ${category === c.id ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Audit Logs Table */}
        <div className="card">
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ padding: 60, textAlign: "center" }}>
                <div className="spinner" style={{ width: 32, height: 32, margin: "0 auto 12px" }} />
                <div style={{ color: "var(--text-muted)", fontSize: 14 }}>Loading forensic audit trail...</div>
              </div>
            ) : logs.length === 0 ? (
              <div style={{ padding: 60, textAlign: "center", color: "var(--text-muted)" }}>
                <Clock size={36} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                <div style={{ fontWeight: 600, fontSize: 16 }}>No audit events found</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>Administrative operations will automatically be tracked here.</div>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Timestamp (EAT)</th>
                      <th>Super Admin</th>
                      <th>Action Executed</th>
                      <th>Target Entity</th>
                      <th>Category</th>
                      <th style={{ textAlign: "right" }}>Inspect Diff</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td style={{ fontSize: 13, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                          {new Date(log.createdAt).toLocaleString()}
                        </td>

                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div className="avatar avatar-sm" style={{ width: 26, height: 26, fontSize: 11 }}>
                              {(log.adminEmail || "A")[0].toUpperCase()}
                            </div>
                            <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 13 }}>
                              {log.adminEmail}
                            </span>
                          </div>
                        </td>

                        <td>
                          <span className={`badge ${getActionBadgeClass(log.action)}`} style={{ fontWeight: 600 }}>
                            {log.action}
                          </span>
                        </td>

                        <td>
                          <div>
                            <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 13 }}>
                              {log.targetName || log.targetId || "Global / System"}
                            </span>
                            <span style={{ fontSize: 11, color: "var(--text-muted)", marginLeft: 6 }}>
                              ({log.targetType})
                            </span>
                          </div>
                        </td>

                        <td>
                          <span className="badge" style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)", textTransform: "capitalize" }}>
                            {log.category}
                          </span>
                        </td>

                        <td style={{ textAlign: "right" }}>
                          <button
                            className="btn btn-sm btn-ghost"
                            onClick={() => setSelectedLog(log)}
                            style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                          >
                            <Eye size={13} /> View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "14px 20px",
                  borderTop: "1px solid var(--border)",
                  fontSize: 13,
                  color: "var(--text-secondary)",
                }}
              >
                <div>
                  Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({stats.total} entries)
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page <= 1 || loading}
                    onClick={() => fetchLogs(page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page >= totalPages || loading}
                    onClick={() => fetchLogs(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Audit Log Detail Drawer / Modal */}
        {selectedLog && (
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
            onClick={() => setSelectedLog(null)}
          >
            <div
              className="card"
              style={{ maxWidth: 580, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <ShieldAlert size={18} color="var(--accent)" />
                    Audit Event Inspection
                  </div>
                  <div className="card-description">Detailed audit record and mutation parameters</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedLog(null)}>
                  ✕
                </button>
              </div>

              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 13 }}>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Admin:</span>
                    <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{selectedLog.adminEmail}</div>
                  </div>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Timestamp:</span>
                    <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{new Date(selectedLog.createdAt).toLocaleString()}</div>
                  </div>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Action:</span>
                    <div><span className={`badge ${getActionBadgeClass(selectedLog.action)}`}>{selectedLog.action}</span></div>
                  </div>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Target:</span>
                    <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{selectedLog.targetName || selectedLog.targetId}</div>
                  </div>
                </div>

                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: 12, display: "block", marginBottom: 6 }}>
                    Metadata & State Payload:
                  </span>
                  <pre
                    style={{
                      background: "var(--bg-elevated)",
                      padding: 14,
                      borderRadius: "var(--radius-md)",
                      fontSize: 12,
                      fontFamily: "monospace",
                      overflowX: "auto",
                      border: "1px solid var(--border)",
                      color: "var(--text-primary)",
                      maxHeight: 280,
                    }}
                  >
                    {JSON.stringify(selectedLog.metadata, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
