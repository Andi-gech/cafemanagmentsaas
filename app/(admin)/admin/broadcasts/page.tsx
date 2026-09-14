"use client";

import { useEffect, useState } from "react";
import {
  Megaphone,
  RotateCw,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Info,
  Clock,
  AlertOctagon,
  Radio,
} from "lucide-react";

interface Broadcast {
  id: string;
  title: string;
  message: string;
  type: "info" | "warning" | "maintenance" | "critical";
  target: string;
  active: boolean;
  dismissible: boolean;
  startsAt: string;
  expiresAt?: string | null;
  createdAt: string;
  createdBy: string;
}

export default function AdminBroadcastsPage() {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [type, setType] = useState<"info" | "warning" | "maintenance" | "critical">("info");
  const [dismissible, setDismissible] = useState(true);
  const [expiresHours, setExpiresHours] = useState("24");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadBroadcasts = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/broadcasts");
      const data = await res.json();
      if (res.ok) {
        setBroadcasts(data.broadcasts || []);
      }
    } catch (err) {
      console.error("Failed to load broadcasts:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBroadcasts();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      showFeedback("error", "Please provide a title and announcement message");
      return;
    }

    setSaving(true);
    try {
      let expiresAt: string | null = null;
      if (expiresHours !== "never") {
        const d = new Date();
        d.setHours(d.getHours() + parseInt(expiresHours, 10));
        expiresAt = d.toISOString();
      }

      const res = await fetch("/api/admin/broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          message,
          type,
          target: "all",
          dismissible,
          expiresAt,
        }),
      });
      const data = await res.json();

      if (res.ok) {
        showFeedback("success", "Broadcast announcement published live!");
        setTitle("");
        setMessage("");
        await loadBroadcasts();
      } else {
        showFeedback("error", data.error || "Failed to publish broadcast");
      }
    } catch (err: any) {
      showFeedback("error", err.message || "Failed to publish broadcast");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const res = await fetch("/api/admin/broadcasts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, active: !currentStatus }),
      });
      if (res.ok) {
        setBroadcasts((prev) =>
          prev.map((b) => (b.id === id ? { ...b, active: !currentStatus } : b))
        );
      }
    } catch (err) {
      console.error("Error toggling broadcast:", err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this broadcast?")) return;
    try {
      const res = await fetch(`/api/admin/broadcasts?id=${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setBroadcasts((prev) => prev.filter((b) => b.id !== id));
        showFeedback("success", "Broadcast deleted");
      }
    } catch (err) {
      console.error("Error deleting broadcast:", err);
    }
  };

  return (
    <>
      <header className="header" style={{ borderBottom: "1px solid var(--border)" }}>
        <div style={{ flex: 1 }}>
          <div className="header-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Megaphone size={22} color="var(--warning)" />
            System Broadcasts & Announcements
          </div>
          <div className="header-subtitle">
            Publish real-time in-app banners across all café staff terminals, POS screens, and tenant dashboards
          </div>
        </div>

        <button onClick={loadBroadcasts} className="btn btn-secondary btn-sm" disabled={loading}>
          <RotateCw size={14} className={loading ? "spinner" : ""} />
          Refresh
        </button>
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

        {/* Composer Card */}
        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Radio size={18} color="var(--accent)" />
              Compose Live In-App Announcement
            </div>
            <div className="card-description">
              This banner will instantly render at the top of the screen for all active logged-in users.
            </div>
          </div>

          <div className="card-body">
            <form onSubmit={handleCreate} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 12 }}>
                <div>
                  <label className="form-label" style={{ fontSize: 13, marginBottom: 4, display: "block" }}>
                    Announcement Headline
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Scheduled System Maintenance"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: 13, marginBottom: 4, display: "block" }}>
                    Severity / Visual Style
                  </label>
                  <select
                    className="form-input"
                    value={type}
                    onChange={(e) => setType(e.target.value as any)}
                  >
                    <option value="info">Info (Blue)</option>
                    <option value="warning">Warning (Amber)</option>
                    <option value="maintenance">Maintenance (Gray)</option>
                    <option value="critical">Critical / Urgent (Red)</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: 13, marginBottom: 4, display: "block" }}>
                    Duration / Auto-Expiry
                  </label>
                  <select
                    className="form-input"
                    value={expiresHours}
                    onChange={(e) => setExpiresHours(e.target.value)}
                  >
                    <option value="1">1 Hour</option>
                    <option value="6">6 Hours</option>
                    <option value="24">24 Hours</option>
                    <option value="72">3 Days</option>
                    <option value="never">Permanent (Until Closed)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label" style={{ fontSize: 13, marginBottom: 4, display: "block" }}>
                  Message Content
                </label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="e.g. CaféOS will undergo a 10-minute database optimization tonight at 2:00 AM EAT. POS terminals will automatically reconnect."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 6 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={dismissible}
                    onChange={(e) => setDismissible(e.target.checked)}
                  />
                  Allow users to dismiss banner on their device
                </label>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  <Megaphone size={14} />
                  {saving ? "Publishing..." : "Publish Broadcast"}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Existing Broadcasts Table */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Broadcast History & Active Alerts</div>
            <div className="card-description">Manage currently active and past platform announcements</div>
          </div>

          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ padding: 40, textAlign: "center" }}>
                <div className="spinner" style={{ width: 28, height: 28, margin: "0 auto" }} />
              </div>
            ) : broadcasts.length === 0 ? (
              <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>
                No active or historical broadcast announcements.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Headline & Message</th>
                      <th>Severity Style</th>
                      <th>Audience</th>
                      <th>Expires At</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {broadcasts.map((b) => (
                      <tr key={b.id} style={{ opacity: b.active ? 1 : 0.6 }}>
                        <td>
                          {b.active ? (
                            <span className="badge badge-green" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <Radio size={11} /> Live
                            </span>
                          ) : (
                            <span className="badge" style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>
                              Deactivated
                            </span>
                          )}
                        </td>

                        <td style={{ maxWidth: 360 }}>
                          <strong style={{ color: "var(--text-primary)", display: "block" }}>{b.title}</strong>
                          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{b.message}</span>
                        </td>

                        <td>
                          <span
                            className={`badge ${
                              b.type === "critical"
                                ? "badge-red"
                                : b.type === "warning"
                                ? "badge-yellow"
                                : b.type === "maintenance"
                                ? "badge-purple"
                                : "badge-blue"
                            }`}
                            style={{ textTransform: "capitalize" }}
                          >
                            {b.type}
                          </span>
                        </td>

                        <td style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                          {b.target === "all" ? "All Tenants" : b.target}
                        </td>

                        <td style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          {b.expiresAt ? new Date(b.expiresAt).toLocaleString() : "Permanent"}
                        </td>

                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: 6, alignItems: "center", justifyContent: "flex-end" }}>
                            <button
                              className={`btn btn-sm ${b.active ? "btn-secondary" : "btn-primary"}`}
                              onClick={() => handleToggleActive(b.id, b.active)}
                            >
                              {b.active ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              className="btn btn-sm btn-ghost"
                              style={{ color: "var(--danger)" }}
                              onClick={() => handleDelete(b.id)}
                            >
                              <Trash2 size={13} />
                            </button>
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
