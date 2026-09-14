"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Search,
  RotateCw,
  Ban,
  CheckCircle2,
  XCircle,
  LogIn,
  ExternalLink,
  MailCheck,
  MoreVertical,
  Building2,
  Info,
  Copy,
  Check,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

interface UserOrg {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  role: string;
  createdAt: string;
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  isSuperAdmin: boolean;
  emailVerified: boolean;
  banned: boolean;
  banReason: string | null;
  image: string | null;
  createdAt: string;
  updatedAt?: string;
  organizations: UserOrg[];
  primaryOrg: UserOrg | null;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<{
    total: number;
    admins: number;
    banned: number;
    verified: number;
  }>({ total: 0, admins: 0, banned: 0, verified: 0 });

  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [verifiedFilter, setVerifiedFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Operation states
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modals
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [banModalUser, setBanModalUser] = useState<AdminUser | null>(null);
  const [banReasonInput, setBanReasonInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadUsers = async (targetPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: targetPage.toString(),
        limit: "25",
        search: searchTerm,
        role: roleFilter,
        status: statusFilter,
        verified: verifiedFilter,
      });

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const data = await res.json();

      if (res.ok) {
        setUsers(data.users || []);
        setStats(data.stats || { total: 0, admins: 0, banned: 0, verified: 0 });
        setTotalPages(data.pagination?.totalPages || 1);
        setPage(data.pagination?.page || 1);
      } else {
        showFeedback("error", data.error || "Failed to load platform users");
      }
    } catch (err: any) {
      showFeedback("error", err.message || "Failed to load platform users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers(1);
  }, [roleFilter, statusFilter, verifiedFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadUsers(1);
  };

  // Impersonation Handler
  const handleImpersonate = async (user: AdminUser) => {
    if (impersonatingId) return;
    setImpersonatingId(user.id);

    try {
      // 1. Call server impersonate route
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Impersonation failed");
      }

      // 2. If server requests client SDK invocation or as sync
      if (data.useClientSDK) {
        const clientRes = await authClient.admin.impersonateUser({
          userId: user.id,
        });
        if (clientRes.error) {
          throw new Error(clientRes.error.message || "Client impersonation failed");
        }
      }

      showFeedback("success", `Now impersonating ${user.name || user.email}. Redirecting...`);

      // Determine redirect URL
      const destination = data.redirectUrl || (user.primaryOrg?.slug ? `/w/${user.primaryOrg.slug}/dashboard` : "/dashboard");
      window.location.href = destination;
    } catch (err: any) {
      showFeedback("error", err.message || "Failed to impersonate user");
      setImpersonatingId(null);
    }
  };

  // User Management Actions
  const handleUserAction = async (action: string, userId: string, payload: any = {}) => {
    setActionLoadingId(userId);
    try {
      const res = await fetch("/api/admin/users/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, userId, ...payload }),
      });
      const data = await res.json();

      if (res.ok) {
        showFeedback("success", data.message || "User updated successfully");
        if (banModalUser) setBanModalUser(null);
        if (selectedUser && selectedUser.id === userId) {
          // Update selected user view
          setSelectedUser((prev) => (prev ? { ...prev, ...payload } : null));
        }
        await loadUsers(page);
      } else {
        showFeedback("error", data.error || "Action failed");
      }
    } catch (err: any) {
      showFeedback("error", err.message || "Action failed");
    } finally {
      setActionLoadingId(null);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <>
      <header className="header" style={{ borderBottom: "1px solid var(--border)" }}>
        <div style={{ flex: 1 }}>
          <div className="header-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <UserCheck size={22} color="var(--accent)" />
            User Management & Impersonation
          </div>
          <div className="header-subtitle">
            Inspect all user accounts, switch between workspace identities, manage roles, and review security access
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            onClick={() => loadUsers(page)}
            className="btn btn-secondary btn-sm"
            disabled={loading}
            id="btn-refresh-users"
          >
            <RotateCw size={14} className={loading ? "spinner" : ""} />
            Refresh
          </button>
        </div>
      </header>

      <div className="page-content">
        {feedback && (
          <div
            className={`alert ${feedback.type === "success" ? "alert-success" : "alert-error"} mb-4`}
            style={{ display: "flex", alignItems: "center", gap: 8 }}
          >
            {feedback.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            {feedback.message}
          </div>
        )}

        {/* Stats Metrics Grid */}
        <div className="stats-grid mb-6">
          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(59, 130, 246, 0.12)", color: "var(--accent)" }}>
                <Users size={20} />
              </div>
              <span className="stat-badge blue">Total</span>
            </div>
            <div>
              <div className="stat-value">{stats.total}</div>
              <div className="stat-label">Registered Accounts</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                Across all tenant workspaces
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(234, 179, 8, 0.12)", color: "var(--warning)" }}>
                <ShieldCheck size={20} />
              </div>
              <span className="stat-badge yellow">Admins</span>
            </div>
            <div>
              <div className="stat-value">{stats.admins}</div>
              <div className="stat-label">Super Administrators</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                Platform management privileges
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(34, 197, 94, 0.12)", color: "var(--success)" }}>
                <MailCheck size={20} />
              </div>
              <span className="stat-badge green">Verified</span>
            </div>
            <div>
              <div className="stat-value">{stats.verified}</div>
              <div className="stat-label">Verified Emails</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                Confirmed ownership
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(239, 68, 68, 0.12)", color: "var(--danger)" }}>
                <Ban size={20} />
              </div>
              <span className="stat-badge red">Suspended</span>
            </div>
            <div>
              <div className="stat-value">{stats.banned}</div>
              <div className="stat-label">Banned / Locked</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                Access revoked platform-wide
              </div>
            </div>
          </div>
        </div>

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
              placeholder="Search user by name, email, or ID..."
              className="form-input"
              style={{ paddingLeft: 38 }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </form>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {/* Role Filter */}
            <div style={{ display: "flex", background: "var(--bg-elevated)", padding: 3, borderRadius: "var(--radius-md)" }}>
              {[
                { id: "all", label: "All Roles" },
                { id: "admin", label: "Super Admins" },
                { id: "user", label: "Users" },
              ].map((f) => (
                <button
                  key={f.id}
                  className={`btn btn-sm ${roleFilter === f.id ? "btn-primary" : "btn-ghost"}`}
                  style={{ fontSize: 12, padding: "4px 10px", height: "auto" }}
                  onClick={() => setRoleFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Status Filter */}
            <div style={{ display: "flex", background: "var(--bg-elevated)", padding: 3, borderRadius: "var(--radius-md)" }}>
              {[
                { id: "all", label: "All Status" },
                { id: "active", label: "Active" },
                { id: "banned", label: "Banned" },
              ].map((f) => (
                <button
                  key={f.id}
                  className={`btn btn-sm ${statusFilter === f.id ? "btn-primary" : "btn-ghost"}`}
                  style={{ fontSize: 12, padding: "4px 10px", height: "auto" }}
                  onClick={() => setStatusFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="card">
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ padding: 60, textAlign: "center" }}>
                <div className="spinner" style={{ width: 32, height: 32, margin: "0 auto 12px" }} />
                <div style={{ color: "var(--text-muted)", fontSize: 14 }}>Loading platform accounts...</div>
              </div>
            ) : users.length === 0 ? (
              <div style={{ padding: 60, textAlign: "center", color: "var(--text-muted)" }}>
                <Users size={36} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                <div style={{ fontWeight: 600, fontSize: 16 }}>No users found</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>No accounts match the current filters or search terms.</div>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User Account</th>
                      <th>Workspaces & Roles</th>
                      <th>System Role</th>
                      <th>Email Status</th>
                      <th>Account Status</th>
                      <th>Registered</th>
                      <th style={{ textAlign: "right", minWidth: 200 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const isBanned = u.banned;
                      const isImpersonating = impersonatingId === u.id;
                      const isActionLoading = actionLoadingId === u.id;

                      return (
                        <tr key={u.id} style={{ opacity: isBanned ? 0.65 : 1 }}>
                          {/* User Info */}
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                              {u.image ? (
                                <img
                                  src={u.image}
                                  alt={u.name}
                                  style={{ width: 36, height: 36, borderRadius: "50%", objectFit: "cover" }}
                                />
                              ) : (
                                <div
                                  className="avatar avatar-sm"
                                  style={{
                                    background: u.isSuperAdmin ? "var(--warning)" : "var(--gradient-brand)",
                                    color: "#fff",
                                    fontWeight: 700,
                                  }}
                                >
                                  {(u.name || u.email || "U")[0].toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div style={{ fontWeight: 600, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 6 }}>
                                  {u.name || "Anonymous"}
                                  {u.isSuperAdmin && (
                                    <span title="Super Admin">
                                      <ShieldCheck size={14} color="var(--warning)" />
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{u.email}</div>
                              </div>
                            </div>
                          </td>

                          {/* Workspaces & Team Roles */}
                          <td>
                            {u.organizations.length > 0 ? (
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                                {u.organizations.map((org) => (
                                  <Link
                                    key={org.id}
                                    href={`/w/${org.slug}/dashboard`}
                                    target="_blank"
                                    className="badge badge-blue"
                                    style={{
                                      textDecoration: "none",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 4,
                                      fontSize: 11,
                                    }}
                                  >
                                    <Building2 size={11} />
                                    {org.name}
                                    <span style={{ opacity: 0.7, fontWeight: 400 }}>({org.role})</span>
                                  </Link>
                                ))}
                              </div>
                            ) : (
                              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>None (Independent)</span>
                            )}
                          </td>

                          {/* System Role */}
                          <td>
                            {u.isSuperAdmin ? (
                              <span className="badge badge-yellow" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 700 }}>
                                <Shield size={12} /> Super Admin
                              </span>
                            ) : (
                              <span className="badge" style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}>
                                Standard User
                              </span>
                            )}
                          </td>

                          {/* Email Verified */}
                          <td>
                            {u.emailVerified ? (
                              <span className="badge badge-green" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <CheckCircle2 size={12} /> Verified
                              </span>
                            ) : (
                              <span className="badge badge-yellow" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <XCircle size={12} /> Unverified
                              </span>
                            )}
                          </td>

                          {/* Account Status */}
                          <td>
                            {isBanned ? (
                              <span className="badge badge-red" style={{ display: "inline-flex", alignItems: "center", gap: 4 }} title={u.banReason || "Suspended"}>
                                <Ban size={12} /> Suspended
                              </span>
                            ) : (
                              <span className="badge badge-green" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <CheckCircle2 size={12} /> Active
                              </span>
                            )}
                          </td>

                          {/* Registration Date */}
                          <td style={{ fontSize: 12, color: "var(--text-muted)" }}>
                            {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "Recent"}
                          </td>

                          {/* Actions */}
                          <td style={{ textAlign: "right" }}>
                            <div style={{ display: "inline-flex", gap: 6, alignItems: "center", justifyContent: "flex-end" }}>
                              {/* Impersonate Button */}
                              <button
                                className="btn btn-sm btn-primary"
                                style={{
                                  background: "var(--gradient-brand)",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                  padding: "5px 10px",
                                  fontSize: 12,
                                  fontWeight: 600,
                                }}
                                disabled={isImpersonating || isBanned}
                                onClick={() => handleImpersonate(u)}
                                title={`Impersonate ${u.name || u.email} and open their workspace view`}
                                id={`btn-impersonate-${u.id}`}
                              >
                                {isImpersonating ? (
                                  <>
                                    <Loader2 size={13} className="spinner" />
                                    Entering...
                                  </>
                                ) : (
                                  <>
                                    <LogIn size={13} />
                                    Impersonate
                                  </>
                                )}
                              </button>

                              {/* Details Modal Trigger */}
                              <button
                                className="btn btn-sm btn-secondary"
                                onClick={() => setSelectedUser(u)}
                                title="Inspect User Details"
                              >
                                <Info size={14} />
                              </button>

                              {/* Quick Ban / Unban */}
                              {isBanned ? (
                                <button
                                  className="btn btn-sm btn-secondary"
                                  style={{ color: "var(--success)" }}
                                  disabled={isActionLoading}
                                  onClick={() => handleUserAction("unban", u.id)}
                                  title="Restore Account Access"
                                >
                                  Unban
                                </button>
                              ) : (
                                <button
                                  className="btn btn-sm btn-ghost"
                                  style={{ color: "var(--danger)" }}
                                  disabled={isActionLoading || u.isSuperAdmin}
                                  onClick={() => setBanModalUser(u)}
                                  title={u.isSuperAdmin ? "Cannot ban Super Admin" : "Suspend Account"}
                                >
                                  <Ban size={14} />
                                </button>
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
                  Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({stats.total} total users)
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page <= 1 || loading}
                    onClick={() => loadUsers(page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page >= totalPages || loading}
                    onClick={() => loadUsers(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* User Details Modal */}
        {selectedUser && (
          <div
            className="modal-overlay"
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: "rgba(0, 0, 0, 0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: 20,
            }}
            onClick={() => setSelectedUser(null)}
          >
            <div
              className="card"
              style={{ maxWidth: 540, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div className="card-title">User Account Overview</div>
                  <div className="card-description">Detailed profile, memberships, and administrative controls</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedUser(null)}>
                  ✕
                </button>
              </div>

              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Profile Header */}
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div
                    className="avatar avatar-md"
                    style={{
                      width: 48,
                      height: 48,
                      fontSize: 18,
                      background: selectedUser.isSuperAdmin ? "var(--warning)" : "var(--gradient-brand)",
                      color: "#fff",
                      fontWeight: 700,
                    }}
                  >
                    {(selectedUser.name || selectedUser.email || "U")[0].toUpperCase()}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
                      {selectedUser.name || "Anonymous User"}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{selectedUser.email}</div>
                  </div>
                </div>

                {/* ID Card */}
                <div
                  style={{
                    background: "var(--bg-elevated)",
                    padding: "10px 14px",
                    borderRadius: "var(--radius-md)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: 12,
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>User ID:</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <code style={{ fontFamily: "monospace", color: "var(--text-primary)" }}>{selectedUser.id}</code>
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 2, height: "auto" }}
                      onClick={() => copyToClipboard(selectedUser.id, "user-id")}
                    >
                      {copiedId === "user-id" ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>

                {/* Workspace Memberships */}
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", marginBottom: 8 }}>
                    Associated Workspaces ({selectedUser.organizations.length})
                  </div>
                  {selectedUser.organizations.length === 0 ? (
                    <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No workspace memberships</div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {selectedUser.organizations.map((org) => (
                        <div
                          key={org.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "8px 12px",
                            background: "var(--bg-elevated)",
                            borderRadius: "var(--radius-sm)",
                            fontSize: 13,
                          }}
                        >
                          <div>
                            <strong style={{ color: "var(--text-primary)" }}>{org.name}</strong>{" "}
                            <span style={{ color: "var(--text-muted)", fontSize: 12 }}>({org.slug})</span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span className="badge badge-blue">{org.role}</span>
                            <Link href={`/w/${org.slug}/dashboard`} target="_blank" className="btn btn-ghost btn-sm" style={{ padding: 4 }}>
                              <ExternalLink size={13} />
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Admin Quick Toggles */}
                <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", marginBottom: 12 }}>
                    Administrative Actions
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {/* Impersonate */}
                    <button
                      className="btn btn-primary"
                      style={{ background: "var(--gradient-brand)" }}
                      disabled={impersonatingId === selectedUser.id || selectedUser.banned}
                      onClick={() => handleImpersonate(selectedUser)}
                    >
                      <LogIn size={15} />
                      Impersonate User
                    </button>

                    {/* Email Verification */}
                    {!selectedUser.emailVerified && (
                      <button
                        className="btn btn-secondary"
                        onClick={() => handleUserAction("verify-email", selectedUser.id)}
                      >
                        <MailCheck size={15} color="var(--success)" />
                        Verify Email
                      </button>
                    )}

                    {/* Role Promotion / Demotion */}
                    {selectedUser.role === "admin" ? (
                      <button
                        className="btn btn-secondary"
                        onClick={() => handleUserAction("set-role", selectedUser.id, { role: "user" })}
                      >
                        <Shield size={15} />
                        Demote to Standard
                      </button>
                    ) : (
                      <button
                        className="btn btn-secondary"
                        style={{ color: "var(--warning)" }}
                        onClick={() => handleUserAction("set-role", selectedUser.id, { role: "admin" })}
                      >
                        <ShieldCheck size={15} />
                        Promote to Admin
                      </button>
                    )}

                    {/* Ban / Unban */}
                    {selectedUser.banned ? (
                      <button
                        className="btn btn-secondary"
                        style={{ color: "var(--success)" }}
                        onClick={() => handleUserAction("unban", selectedUser.id)}
                      >
                        <CheckCircle2 size={15} />
                        Restore Access (Unban)
                      </button>
                    ) : (
                      <button
                        className="btn btn-secondary"
                        style={{ color: "var(--danger)" }}
                        onClick={() => setBanModalUser(selectedUser)}
                      >
                        <Ban size={15} />
                        Suspend Account
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Ban User Confirmation Modal */}
        {banModalUser && (
          <div
            className="modal-overlay"
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: "rgba(0, 0, 0, 0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: 20,
            }}
            onClick={() => setBanModalUser(null)}
          >
            <div
              className="card"
              style={{ maxWidth: 460, width: "100%" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="card-header">
                <div className="card-title" style={{ color: "var(--danger)", display: "flex", alignItems: "center", gap: 8 }}>
                  <AlertTriangle size={18} />
                  Suspend User Account
                </div>
                <div className="card-description">
                  Suspending <strong>{banModalUser.name || banModalUser.email}</strong> will immediately terminate all active sessions across all devices.
                </div>
              </div>

              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label className="form-label" style={{ fontSize: 13, marginBottom: 6, display: "block" }}>
                    Reason for Suspension (Optional)
                  </label>
                  <textarea
                    className="form-input"
                    placeholder="e.g. Violation of terms, fraudulent chargeback, requested by owner"
                    rows={3}
                    value={banReasonInput}
                    onChange={(e) => setBanReasonInput(e.target.value)}
                    style={{ width: "100%", resize: "vertical" }}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
                  <button className="btn btn-secondary" onClick={() => setBanModalUser(null)}>
                    Cancel
                  </button>
                  <button
                    className="btn btn-primary"
                    style={{ background: "var(--danger)", borderColor: "var(--danger)" }}
                    disabled={actionLoadingId === banModalUser.id}
                    onClick={() =>
                      handleUserAction("ban", banModalUser.id, { reason: banReasonInput })
                    }
                  >
                    Confirm Suspension
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
