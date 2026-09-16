"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Activity,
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
  CheckCircle2,
  XCircle,
  Download,
  Filter,
  Users,
  Terminal,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Utensils,
  DollarSign,
  Package,
  Calendar,
  BedDouble,
  ShieldAlert,
  HelpCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";

interface SystemLog {
  id: string;
  timestamp: string;
  userId: string;
  userEmail: string;
  userName: string;
  userRole: string;
  organizationId?: string;
  organizationName?: string;
  organizationSlug?: string;
  module: string;
  action: string;
  method: string;
  path: string;
  statusCode: number;
  status: "SUCCESS" | "FAILED" | "WARNING" | "UNAUTHORIZED" | "BLOCKED";
  ip?: string;
  userAgent?: string;
  durationMs?: number;
  details?: Record<string, any>;
}

interface SystemStats {
  totalCount: number;
  todayCount: number;
  successCount: number;
  failedCount: number;
  blockedCount: number;
  successRate: number;
  activeUsersCount: number;
  activeOrgsCount: number;
  moduleBreakdown: Array<{ module: string; count: number; percentage: number }>;
  topActiveUsers: Array<{
    userId: string;
    userName: string;
    userEmail: string;
    userRole: string;
    actionCount: number;
    lastActive: string;
  }>;
  topActiveOrgs: Array<{
    organizationId: string;
    organizationName: string;
    organizationSlug: string;
    actionCount: number;
    lastActive: string;
  }>;
  volumeTimeline: Array<{
    hour: string;
    count: number;
  }>;
}

export default function AdminSystemLogsPage() {
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedModule, setSelectedModule] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [dateRange, setDateRange] = useState("all");
  const [autoRefresh, setAutoRefresh] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalEntries, setTotalEntries] = useState(0);

  // Inspection Modal
  const [selectedLog, setSelectedLog] = useState<SystemLog | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Calculate Date bounds for quick filter
  const getDateBounds = (preset: string) => {
    const now = new Date();
    if (preset === "today") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return { dateFrom: start.toISOString() };
    }
    if (preset === "24h") {
      const start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      return { dateFrom: start.toISOString() };
    }
    if (preset === "7d") {
      const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { dateFrom: start.toISOString() };
    }
    if (preset === "30d") {
      const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { dateFrom: start.toISOString() };
    }
    return {};
  };

  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const dateParams = getDateBounds(dateRange);
      const params = new URLSearchParams();
      params.set("module", selectedModule);
      params.set("status", selectedStatus);
      params.set("search", searchTerm);
      if (dateParams.dateFrom) params.set("dateFrom", dateParams.dateFrom);

      const res = await fetch(`/api/admin/system-logs/stats?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
      }
    } catch (err) {
      console.error("Failed to load system log stats:", err);
    } finally {
      setStatsLoading(false);
    }
  };

  const fetchLogs = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const dateParams = getDateBounds(dateRange);
        const params = new URLSearchParams();
        params.set("page", targetPage.toString());
        params.set("limit", "25");
        params.set("module", selectedModule);
        params.set("status", selectedStatus);
        params.set("search", searchTerm);
        if (dateParams.dateFrom) params.set("dateFrom", dateParams.dateFrom);

        const res = await fetch(`/api/admin/system-logs?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setLogs(data.logs || []);
          setTotalPages(data.pagination?.totalPages || 1);
          setPage(data.pagination?.page || 1);
          setTotalEntries(data.pagination?.totalCount || 0);
        }
      } catch (err) {
        console.error("Failed to load system logs:", err);
      } finally {
        setLoading(false);
      }
    },
    [selectedModule, selectedStatus, dateRange, searchTerm]
  );

  useEffect(() => {
    fetchLogs(1);
    fetchStats();
  }, [selectedModule, selectedStatus, dateRange]);

  // Auto-refresh timer
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchLogs(page);
      fetchStats();
    }, 15000);
    return () => clearInterval(interval);
  }, [autoRefresh, page, fetchLogs]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs(1);
    fetchStats();
  };

  const handleExport = async (format: "csv" | "json") => {
    setExporting(true);
    try {
      const dateParams = getDateBounds(dateRange);
      const params = new URLSearchParams();
      params.set("format", format);
      params.set("module", selectedModule);
      params.set("status", selectedStatus);
      params.set("search", searchTerm);
      if (dateParams.dateFrom) params.set("dateFrom", dateParams.dateFrom);

      window.open(`/api/admin/system-logs/export?${params.toString()}`, "_blank");
    } catch (err) {
      console.error("Export failed:", err);
    } finally {
      setExporting(false);
    }
  };

  const handleClearLogs = async () => {
    setClearing(true);
    try {
      const res = await fetch("/api/admin/system-logs?all=true", {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to clear logs");
      setShowClearConfirm(false);
      await Promise.all([fetchLogs(1), fetchStats()]);
    } catch (err: any) {
      alert(err.message || "Failed to clear activity logs");
    } finally {
      setClearing(false);
    }
  };

  const handleCopyPayload = () => {
    if (!selectedLog?.details) return;
    navigator.clipboard.writeText(JSON.stringify(selectedLog.details, null, 2));
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2500);
  };

  const getModuleBadgeColor = (module: string) => {
    switch (module) {
      case "ORDERS":
        return { bg: "rgba(54, 200, 25, 0.15)", color: "#36c819" };
      case "CASH_FLOW":
        return { bg: "rgba(16, 185, 129, 0.15)", color: "#10b981" };
      case "INVENTORY":
        return { bg: "rgba(20, 184, 166, 0.15)", color: "#14b8a6" };
      case "MENU":
        return { bg: "rgba(168, 85, 247, 0.15)", color: "#a855f7" };
      case "RESERVATIONS":
        return { bg: "rgba(59, 130, 246, 0.15)", color: "#3b82f6" };
      case "TABLES_ROOMS":
        return { bg: "rgba(99, 102, 241, 0.15)", color: "#818cf8" };
      case "MEMBERS_RBAC":
        return { bg: "rgba(245, 158, 11, 0.15)", color: "#f59e0b" };
      case "BILLING":
        return { bg: "rgba(236, 72, 153, 0.15)", color: "#ec4899" };
      case "AUTH":
        return { bg: "rgba(6, 182, 212, 0.15)", color: "#06b6d4" };
      case "ADMIN":
        return { bg: "rgba(239, 68, 68, 0.15)", color: "#ef4444" };
      default:
        return { bg: "rgba(148, 163, 184, 0.15)", color: "#94a3b8" };
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "SUCCESS":
        return <span className="badge badge-green">SUCCESS</span>;
      case "FAILED":
        return <span className="badge badge-red">FAILED</span>;
      case "WARNING":
        return <span className="badge badge-yellow">WARNING</span>;
      case "UNAUTHORIZED":
      case "BLOCKED":
        return <span className="badge badge-purple">{status}</span>;
      default:
        return <span className="badge">{status}</span>;
    }
  };

  return (
    <>
      <header className="header" style={{ borderBottom: "1px solid var(--border)" }}>
        <div style={{ flex: 1 }}>
          <div className="header-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Terminal size={22} color="var(--primary)" />
            System & User Activity Logs
          </div>
          <div className="header-subtitle">
            100% forensic audit trail tracking every operation, mutation, and interaction performed by users across all tenant workspaces
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Auto-Refresh Toggle */}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`btn btn-sm ${autoRefresh ? "btn-primary" : "btn-secondary"}`}
            title="Auto-refresh every 15 seconds"
            style={{ display: "flex", alignItems: "center", gap: 6 }}
          >
            <RefreshCw size={13} className={autoRefresh ? "spinner" : ""} />
            {autoRefresh ? "Live (15s)" : "Auto-Refresh: Off"}
          </button>

          {/* Refresh button */}
          <button
            onClick={() => {
              fetchLogs(page);
              fetchStats();
            }}
            className="btn btn-secondary btn-sm"
            disabled={loading}
          >
            <RotateCw size={14} className={loading ? "spinner" : ""} />
            Refresh
          </button>

          {/* Export Dropdown */}
          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={() => handleExport("csv")}
              className="btn btn-secondary btn-sm"
              disabled={exporting}
              title="Export filtered logs as CSV"
            >
              <Download size={14} />
              CSV
            </button>
            <button
              onClick={() => handleExport("json")}
              className="btn btn-secondary btn-sm"
              disabled={exporting}
              title="Export filtered logs as JSON"
            >
              <Download size={14} />
              JSON
            </button>
            <button
              onClick={() => setShowClearConfirm(true)}
              className="btn btn-ghost btn-sm"
              style={{ color: "var(--danger)", display: "flex", alignItems: "center", gap: 6 }}
              title="Clear all activity logs"
            >
              <Trash2 size={14} />
              Clear Logs
            </button>
          </div>
        </div>
      </header>

      <div className="page-content">
        {/* 100% Counters & Metric Cards */}
        <div className="stats-grid mb-6">
          <div className="stat-card">
            <div className="stat-header">
              <div
                className="stat-icon"
                style={{ background: "rgba(54, 200, 25, 0.12)", color: "var(--primary)" }}
              >
                <Activity size={20} />
              </div>
              <span className="stat-badge green">100% Count</span>
            </div>
            <div>
              <div className="stat-value">{statsLoading ? "—" : (stats?.totalCount || 0).toLocaleString()}</div>
              <div className="stat-label">Total Recorded Operations</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div
                className="stat-icon"
                style={{ background: "rgba(59, 130, 246, 0.12)", color: "var(--accent)" }}
              >
                <TrendingUp size={20} />
              </div>
              <span className="stat-badge blue">Today</span>
            </div>
            <div>
              <div className="stat-value">{statsLoading ? "—" : (stats?.todayCount || 0).toLocaleString()}</div>
              <div className="stat-label">Actions Today (Live Velocity)</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div
                className="stat-icon"
                style={{ background: "rgba(168, 85, 247, 0.12)", color: "var(--purple)" }}
              >
                <Users size={20} />
              </div>
              <span className="stat-badge purple">Operators</span>
            </div>
            <div>
              <div className="stat-value">{statsLoading ? "—" : stats?.activeUsersCount || 0}</div>
              <div className="stat-label">Distinct Active Users</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div
                className="stat-icon"
                style={{ background: "rgba(16, 185, 129, 0.12)", color: "var(--success)" }}
              >
                <CheckCircle2 size={20} />
              </div>
              <span className="stat-badge green">Integrity</span>
            </div>
            <div>
              <div className="stat-value">{statsLoading ? "—" : `${stats?.successRate || 100}%`}</div>
              <div className="stat-label">
                Success Rate ({stats?.failedCount || 0} errors, {stats?.blockedCount || 0} blocked)
              </div>
            </div>
          </div>
        </div>

        {/* Analytics Breakdown Grid: Top Active Users & Module Distribution */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
            gap: 20,
            marginBottom: 24,
          }}
        >
          {/* Top Active Users Leaderboard */}
          <div className="card">
            <div
              className="card-header"
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <div>
                <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Users size={18} color="var(--primary)" />
                  Top Active Users (100% Count Leaderboard)
                </div>
                <div className="card-description">Exact count of operations executed per staff member</div>
              </div>
              <span className="badge badge-blue">Ranked</span>
            </div>
            <div className="card-body" style={{ padding: "8px 16px" }}>
              {statsLoading ? (
                <div style={{ padding: 24, textAlign: "center" }}>
                  <div className="spinner" style={{ width: 20, height: 20, margin: "0 auto 8px" }} />
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Calculating user rankings...</span>
                </div>
              ) : !stats?.topActiveUsers?.length ? (
                <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
                  No user activity recorded yet.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {stats.topActiveUsers.slice(0, 5).map((user, idx) => (
                    <div
                      key={user.userId + idx}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "8px 10px",
                        background: "var(--bg-elevated)",
                        borderRadius: "var(--radius-sm)",
                        fontSize: 13,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: "50%",
                            background: idx === 0 ? "var(--primary)" : "var(--bg-card)",
                            color: idx === 0 ? "#000" : "var(--text-secondary)",
                            fontWeight: 700,
                            fontSize: 11,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {idx + 1}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{user.userName}</div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{user.userEmail}</div>
                        </div>
                      </div>

                      <div style={{ textAlign: "right" }}>
                        <span
                          className="badge badge-green"
                          style={{ fontWeight: 700, fontSize: 12 }}
                        >
                          {user.actionCount.toLocaleString()} actions
                        </span>
                        <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 2, textTransform: "capitalize" }}>
                          {user.userRole}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Module Activity Breakdown */}
          <div className="card">
            <div
              className="card-header"
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <div>
                <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <TrendingUp size={18} color="var(--accent)" />
                  Operations Volume by Feature Module
                </div>
                <div className="card-description">Action distribution across system capabilities</div>
              </div>
              <span className="badge badge-purple">Breakdown</span>
            </div>
            <div className="card-body" style={{ padding: "12px 20px" }}>
              {statsLoading ? (
                <div style={{ padding: 24, textAlign: "center" }}>
                  <div className="spinner" style={{ width: 20, height: 20, margin: "0 auto 8px" }} />
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Compiling module telemetry...</span>
                </div>
              ) : !stats?.moduleBreakdown?.length ? (
                <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
                  No feature activity logged yet.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {stats.moduleBreakdown.slice(0, 5).map((mod) => {
                    const badge = getModuleBadgeColor(mod.module);
                    return (
                      <div key={mod.module}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: 12,
                            marginBottom: 4,
                          }}
                        >
                          <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{mod.module}</span>
                          <span style={{ color: "var(--text-muted)" }}>
                            <strong>{mod.count.toLocaleString()}</strong> ({mod.percentage}%)
                          </span>
                        </div>
                        <div
                          style={{
                            height: 6,
                            background: "var(--bg-elevated)",
                            borderRadius: 3,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              height: "100%",
                              width: `${Math.min(100, mod.percentage)}%`,
                              background: badge.color,
                              borderRadius: 3,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Search & Multi-Facet Filters */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            marginBottom: 20,
            background: "var(--bg-card)",
            padding: 16,
            borderRadius: "var(--radius-md)",
            border: "1px solid var(--border)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            {/* Search Input */}
            <form onSubmit={handleSearchSubmit} style={{ position: "relative", flex: 1, minWidth: 260 }}>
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
                placeholder="Search by user email, cafe name, action, endpoint, or IP..."
                className="form-input"
                style={{ paddingLeft: 38 }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </form>

            {/* Date Range Selector */}
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <Clock size={14} style={{ color: "var(--text-muted)" }} />
              {[
                { id: "all", label: "All Time" },
                { id: "today", label: "Today" },
                { id: "24h", label: "24h" },
                { id: "7d", label: "7d" },
                { id: "30d", label: "30d" },
              ].map((d) => (
                <button
                  key={d.id}
                  className={`btn btn-sm ${dateRange === d.id ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setDateRange(d.id)}
                  style={{ fontSize: 12, padding: "4px 10px" }}
                >
                  {d.label}
                </button>
              ))}
            </div>

            {/* Status Dropdown */}
            <select
              className="form-input"
              style={{ width: "auto", minWidth: 140, fontSize: 12 }}
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="FAILED">FAILED</option>
              <option value="WARNING">WARNING</option>
              <option value="BLOCKED">BLOCKED</option>
              <option value="UNAUTHORIZED">UNAUTHORIZED</option>
            </select>
          </div>

          {/* Module Selector Buttons */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", borderTop: "1px solid var(--border)", paddingTop: 12 }}>
            {[
              { id: "all", label: "All Modules" },
              { id: "ORDERS", label: "Orders" },
              { id: "CASH_FLOW", label: "Cash Flow & Fiscal" },
              { id: "INVENTORY", label: "Inventory & Meat" },
              { id: "MENU", label: "Menu Catalog" },
              { id: "RESERVATIONS", label: "Reservations" },
              { id: "TABLES_ROOMS", label: "Tables & Rooms" },
              { id: "MEMBERS_RBAC", label: "Members & RBAC" },
              { id: "BILLING", label: "Billing & Plans" },
              { id: "AUTH", label: "Auth & Access" },
              { id: "SERVICE", label: "Service Calls" },
              { id: "ADMIN", label: "Super Admin" },
            ].map((m) => (
              <button
                key={m.id}
                className={`btn btn-sm ${selectedModule === m.id ? "btn-primary" : "btn-ghost"}`}
                onClick={() => setSelectedModule(m.id)}
                style={{ fontSize: 11, padding: "3px 9px", borderRadius: 4 }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Forensic Logs Table */}
        <div className="card">
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ padding: 60, textAlign: "center" }}>
                <div className="spinner" style={{ width: 32, height: 32, margin: "0 auto 12px" }} />
                <div style={{ color: "var(--text-muted)", fontSize: 14 }}>Streaming forensic activity logs...</div>
              </div>
            ) : logs.length === 0 ? (
              <div style={{ padding: 60, textAlign: "center", color: "var(--text-muted)" }}>
                <Terminal size={36} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                <div style={{ fontWeight: 600, fontSize: 16 }}>No activity records match your criteria</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>
                  Actions performed by cafe users will automatically stream into this console.
                </div>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Timestamp (EAT)</th>
                      <th>User / Staff</th>
                      <th>Workspace / Cafe</th>
                      <th>Module & Action</th>
                      <th>Endpoint</th>
                      <th>Status</th>
                      <th>Client IP</th>
                      <th style={{ textAlign: "right" }}>Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => {
                      const modStyle = getModuleBadgeColor(log.module);
                      return (
                        <tr key={log.id}>
                          {/* Timestamp */}
                          <td style={{ fontSize: 12, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                            <div>{new Date(log.timestamp).toLocaleTimeString("en-US", { timeZone: "Africa/Addis_Ababa" })}</div>
                            <div style={{ fontSize: 10, opacity: 0.7 }}>
                              {new Date(log.timestamp).toLocaleDateString("en-US", { timeZone: "Africa/Addis_Ababa" })}
                            </div>
                          </td>

                          {/* User */}
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <div className="avatar avatar-sm" style={{ width: 24, height: 24, fontSize: 10 }}>
                                {(log.userName || log.userEmail || "U")[0].toUpperCase()}
                              </div>
                              <div>
                                <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 12 }}>
                                  {log.userName || "User"}
                                </div>
                                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                                  {log.userEmail}
                                  <span style={{ marginLeft: 4, textTransform: "capitalize", opacity: 0.8 }}>
                                    ({log.userRole})
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Workspace / Cafe */}
                          <td>
                            <div>
                              <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 12 }}>
                                {log.organizationName || "Platform"}
                              </div>
                              {log.organizationSlug && (
                                <span
                                  style={{
                                    fontSize: 10,
                                    color: "var(--text-muted)",
                                    fontFamily: "monospace",
                                  }}
                                >
                                  /w/{log.organizationSlug}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Module & Action */}
                          <td>
                            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "2px 6px",
                                  borderRadius: 4,
                                  background: modStyle.bg,
                                  color: modStyle.color,
                                  fontWeight: 700,
                                  fontSize: 10,
                                  width: "fit-content",
                                }}
                              >
                                {log.module}
                              </span>
                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: "var(--text-primary)",
                                  fontFamily: "monospace",
                                }}
                              >
                                {log.action}
                              </span>
                            </div>
                          </td>

                          {/* Endpoint & Method */}
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: "1px 5px",
                                  borderRadius: 3,
                                  background:
                                    log.method === "POST"
                                      ? "rgba(54, 200, 25, 0.2)"
                                      : log.method === "DELETE"
                                      ? "rgba(239, 68, 68, 0.2)"
                                      : log.method === "PATCH" || log.method === "PUT"
                                      ? "rgba(245, 158, 11, 0.2)"
                                      : "rgba(59, 130, 246, 0.2)",
                                  color:
                                    log.method === "POST"
                                      ? "var(--primary)"
                                      : log.method === "DELETE"
                                      ? "var(--danger)"
                                      : log.method === "PATCH" || log.method === "PUT"
                                      ? "var(--warning)"
                                      : "var(--accent)",
                                }}
                              >
                                {log.method}
                              </span>
                              <span
                                style={{
                                  fontSize: 11,
                                  color: "var(--text-secondary)",
                                  fontFamily: "monospace",
                                  maxWidth: 160,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                                title={log.path}
                              >
                                {log.path}
                              </span>
                            </div>
                          </td>

                          {/* Status */}
                          <td>
                            <div>
                              {getStatusBadge(log.status)}
                              {log.statusCode && (
                                <span style={{ fontSize: 10, color: "var(--text-muted)", marginLeft: 6 }}>
                                  ({log.statusCode})
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Client IP & Latency */}
                          <td style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "monospace" }}>
                            <div>{log.ip || "127.0.0.1"}</div>
                            {log.durationMs !== undefined && (
                              <div style={{ fontSize: 10, color: "var(--text-muted)" }}>{log.durationMs}ms</div>
                            )}
                          </td>

                          {/* Action button */}
                          <td style={{ textAlign: "right" }}>
                            <button
                              className="btn btn-sm btn-ghost"
                              onClick={() => setSelectedLog(log)}
                              style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 8px" }}
                            >
                              <Eye size={13} /> Inspect
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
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
                  Showing page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalEntries.toLocaleString()} total entries counted)
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page <= 1 || loading}
                    onClick={() => fetchLogs(page - 1)}
                  >
                    <ChevronLeft size={14} /> Previous
                  </button>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page >= totalPages || loading}
                    onClick={() => fetchLogs(page + 1)}
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Forensic Deep Inspection Drawer / Modal */}
        {selectedLog && (
          <div
            className="modal-overlay"
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: "rgba(0,0,0,0.65)",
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
              style={{
                maxWidth: 680,
                width: "100%",
                maxHeight: "90vh",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div
                className="card-header"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <div>
                  <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Terminal size={18} color="var(--primary)" />
                    Forensic Activity Inspection
                  </div>
                  <div className="card-description">
                    ID: <span style={{ fontFamily: "monospace" }}>{selectedLog.id}</span>
                  </div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedLog(null)}>
                  ✕
                </button>
              </div>

              {/* Modal Body */}
              <div
                className="card-body"
                style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 16, padding: 20 }}
              >
                {/* Key metadata grid */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                    gap: 12,
                    background: "var(--bg-elevated)",
                    padding: 14,
                    borderRadius: "var(--radius-sm)",
                    fontSize: 12,
                  }}
                >
                  <div>
                    <span style={{ color: "var(--text-muted)", display: "block" }}>Staff Operator:</span>
                    <strong style={{ color: "var(--text-primary)" }}>{selectedLog.userName}</strong>
                    <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>{selectedLog.userEmail}</div>
                    <div style={{ color: "var(--text-muted)", fontSize: 10, textTransform: "capitalize" }}>
                      Role: {selectedLog.userRole}
                    </div>
                  </div>

                  <div>
                    <span style={{ color: "var(--text-muted)", display: "block" }}>Tenant Workspace:</span>
                    <strong style={{ color: "var(--text-primary)" }}>{selectedLog.organizationName || "Global"}</strong>
                    {selectedLog.organizationSlug && (
                      <div style={{ color: "var(--text-secondary)", fontSize: 11, fontFamily: "monospace" }}>
                        /w/{selectedLog.organizationSlug}
                      </div>
                    )}
                    {selectedLog.organizationId && (
                      <div style={{ color: "var(--text-muted)", fontSize: 10 }}>ID: {selectedLog.organizationId}</div>
                    )}
                  </div>

                  <div>
                    <span style={{ color: "var(--text-muted)", display: "block" }}>Timestamp:</span>
                    <strong style={{ color: "var(--text-primary)" }}>
                      {new Date(selectedLog.timestamp).toLocaleString("en-US", { timeZone: "Africa/Addis_Ababa" })}
                    </strong>
                    <div style={{ color: "var(--text-muted)", fontSize: 10 }}>EAT (East Africa Time)</div>
                  </div>

                  <div>
                    <span style={{ color: "var(--text-muted)", display: "block" }}>Operation & Status:</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
                      {getStatusBadge(selectedLog.status)}
                      <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                        Code {selectedLog.statusCode}
                      </span>
                    </div>
                    <div style={{ color: "var(--text-muted)", fontSize: 11, fontFamily: "monospace", marginTop: 2 }}>
                      {selectedLog.method} {selectedLog.path}
                    </div>
                  </div>

                  <div>
                    <span style={{ color: "var(--text-muted)", display: "block" }}>Network Origin:</span>
                    <div style={{ fontFamily: "monospace", color: "var(--text-primary)" }}>{selectedLog.ip || "127.0.0.1"}</div>
                    {selectedLog.durationMs !== undefined && (
                      <div style={{ color: "var(--text-muted)", fontSize: 11 }}>Latency: {selectedLog.durationMs} ms</div>
                    )}
                  </div>

                  <div>
                    <span style={{ color: "var(--text-muted)", display: "block" }}>User Agent / Device:</span>
                    <div
                      style={{
                        color: "var(--text-secondary)",
                        fontSize: 11,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        maxWidth: 200,
                      }}
                      title={selectedLog.userAgent || "Unknown Client"}
                    >
                      {selectedLog.userAgent || "Unknown Client"}
                    </div>
                  </div>
                </div>

                {/* Sanitized State Payload */}
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>
                      Request Payload & Operational State (Sanitized):
                    </span>
                    {selectedLog.details && (
                      <button
                        onClick={handleCopyPayload}
                        className="btn btn-sm btn-ghost"
                        style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, padding: "2px 8px" }}
                      >
                        {copiedPayload ? <Check size={12} color="var(--primary)" /> : <Copy size={12} />}
                        {copiedPayload ? "Copied" : "Copy JSON"}
                      </button>
                    )}
                  </div>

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
                    {selectedLog.details && Object.keys(selectedLog.details).length > 0
                      ? JSON.stringify(selectedLog.details, null, 2)
                      : JSON.stringify({ message: "No payload captured or read-only operation" }, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Clear Confirmation Modal */}
        {showClearConfirm && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.65)",
              backdropFilter: "blur(4px)",
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
            }}
            onClick={() => setShowClearConfirm(false)}
          >
            <div
              className="card"
              style={{
                maxWidth: 440,
                width: "100%",
                padding: 24,
                border: "1px solid var(--border)",
                boxShadow: "var(--shadow-xl)",
                background: "var(--bg-surface)",
                borderRadius: "var(--radius-lg)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: "rgba(239, 68, 68, 0.15)",
                    color: "var(--danger)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                    Clear System Activity Logs
                  </h3>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "4px 0 0" }}>
                    Permanently delete recorded activity logs
                  </p>
                </div>
              </div>

              <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: 20 }}>
                Are you sure you want to purge all system activity logs? This action resets the forensic activity audit trail.
              </p>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowClearConfirm(false)}
                  disabled={clearing}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: "var(--danger)", color: "#fff", display: "flex", alignItems: "center", gap: 6 }}
                  onClick={handleClearLogs}
                  disabled={clearing}
                >
                  {clearing ? <span className="spinner" /> : <Trash2 size={14} />}
                  {clearing ? "Clearing..." : "Yes, Purge Logs"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
