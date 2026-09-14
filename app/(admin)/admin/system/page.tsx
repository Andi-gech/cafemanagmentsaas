"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  RotateCw,
  Database,
  Mail,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Send,
  Clock,
  HardDrive,
  ShieldCheck,
  Zap,
  Info,
} from "lucide-react";

interface DiagnosticsData {
  db: {
    healthy: boolean;
    latencyMs: number;
    dbName: string;
    collectionsCount: number;
    error: string | null;
  };
  smtp: {
    healthy: boolean;
    message: string;
    host: string;
    port: string;
    from: string;
  };
  envChecklist: Array<{
    key: string;
    label: string;
    configured: boolean;
    required: boolean;
    maskedValue: string;
    description: string;
  }>;
  runtime: {
    nodeVersion: string;
    platform: string;
    arch: string;
    uptimeSeconds: number;
    timestamp: string;
    memory: {
      rssMb: number;
      heapTotalMb: number;
      heapUsedMb: number;
    };
  };
}

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const parts = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(" ");
}

export default function AdminSystemPage() {
  const [data, setData] = useState<DiagnosticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [testEmailRecipient, setTestEmailRecipient] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadDiagnostics = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/system");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      } else {
        showFeedback("error", "Failed to retrieve diagnostics data");
      }
    } catch (err) {
      console.error("Failed to load diagnostics:", err);
      showFeedback("error", "Network error when probing system diagnostics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDiagnostics();
  }, []);

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmailRecipient || !testEmailRecipient.includes("@")) {
      showFeedback("error", "Please provide a valid recipient email address.");
      return;
    }

    setSendingEmail(true);
    try {
      const res = await fetch("/api/admin/system", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_test_email",
          email: testEmailRecipient.trim(),
        }),
      });

      const resData = await res.json();

      if (res.ok) {
        showFeedback("success", resData.message || "Test email dispatched successfully!");
        setTestEmailRecipient("");
      } else {
        showFeedback("error", resData.error || "Failed to dispatch test email.");
      }
    } catch (err) {
      console.error("Test email error:", err);
      showFeedback("error", "Network error while sending test email.");
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="admin-page" style={{ padding: "28px 36px", maxWidth: 1400, margin: "0 auto" }}>
      {/* Top Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Activity size={24} style={{ color: "var(--primary)" }} />
            <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>System Health & Diagnostics</h1>
          </div>
          <p style={{ color: "var(--muted)", margin: "6px 0 0 0", fontSize: 14 }}>
            Real-time infrastructure probes, database connection latency, SMTP handshake, and environment integrity.
          </p>
        </div>

        <button
          onClick={loadDiagnostics}
          disabled={loading}
          className="btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 16px",
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            color: "var(--foreground)",
            cursor: loading ? "not-allowed" : "pointer",
            fontWeight: 600,
          }}
        >
          <RotateCw size={16} className={loading ? "animate-spin" : ""} />
          <span>{loading ? "Probing..." : "Run Diagnostics"}</span>
        </button>
      </div>

      {/* Alerts / Feedback */}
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

      {/* Top 3 Diagnostic Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: 20,
          marginBottom: 24,
        }}
      >
        {/* 1. Database Connection Card */}
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 22,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  background: data?.db.healthy ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: data?.db.healthy ? "#10b981" : "#ef4444",
                }}
              >
                <Database size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Database Cluster</h3>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>MongoDB Atlas / Replica Set</span>
              </div>
            </div>

            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
                padding: "3px 10px",
                borderRadius: 20,
                background: data?.db.healthy ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
                color: data?.db.healthy ? "#10b981" : "#ef4444",
              }}
            >
              {loading ? "Checking..." : data?.db.healthy ? "Online" : "Unreachable"}
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
            <div style={{ background: "var(--bg-main, #0b1118)", padding: "10px 14px", borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>Roundtrip Ping</div>
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  marginTop: 4,
                  color:
                    (data?.db.latencyMs || 0) < 100
                      ? "#10b981"
                      : (data?.db.latencyMs || 0) < 300
                      ? "#f59e0b"
                      : "#ef4444",
                }}
              >
                {data?.db.latencyMs !== undefined ? `${data.db.latencyMs} ms` : "—"}
              </div>
            </div>

            <div style={{ background: "var(--bg-main, #0b1118)", padding: "10px 14px", borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>Collections</div>
              <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
                {data?.db.collectionsCount !== undefined ? data.db.collectionsCount : "—"}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14, fontSize: 12, color: "var(--muted)" }}>
            Database Name:{" "}
            <strong style={{ color: "var(--foreground)", fontFamily: "monospace" }}>
              {data?.db.dbName || "cafeapps"}
            </strong>
          </div>

          {data?.db.error && (
            <div
              style={{
                marginTop: 12,
                fontSize: 12,
                color: "var(--danger, #ef4444)",
                background: "rgba(239, 68, 68, 0.08)",
                padding: "8px 12px",
                borderRadius: 6,
              }}
            >
              Error: {data.db.error}
            </div>
          )}
        </div>

        {/* 2. SMTP Mailer Card */}
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 22,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  background: data?.smtp.healthy ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: data?.smtp.healthy ? "#10b981" : "#ef4444",
                }}
              >
                <Mail size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>SMTP Mail Gateway</h3>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>Nodemailer Transport</span>
              </div>
            </div>

            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
                padding: "3px 10px",
                borderRadius: 20,
                background: data?.smtp.healthy ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
                color: data?.smtp.healthy ? "#10b981" : "#ef4444",
              }}
            >
              {loading ? "Verifying..." : data?.smtp.healthy ? "Connected" : "Failed"}
            </span>
          </div>

          <div style={{ background: "var(--bg-main, #0b1118)", padding: "10px 14px", borderRadius: 8, marginTop: 12 }}>
            <div style={{ fontSize: 11, color: "var(--muted)" }}>Configured Endpoint</div>
            <div style={{ fontSize: 13, fontWeight: 600, fontFamily: "monospace", marginTop: 2 }}>
              {data?.smtp.host}:{data?.smtp.port}
            </div>
            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
              Sender: {data?.smtp.from}
            </div>
          </div>

          {/* Test Email Form */}
          <form onSubmit={handleSendTestEmail} style={{ marginTop: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Send Diagnostic Probe Email:</div>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="email"
                placeholder="recipient@example.com"
                value={testEmailRecipient}
                onChange={(e) => setTestEmailRecipient(e.target.value)}
                style={{
                  flex: 1,
                  padding: "7px 12px",
                  fontSize: 12,
                  background: "var(--bg-main, #0b1118)",
                  border: "1px solid var(--border)",
                  borderRadius: 6,
                  color: "var(--foreground)",
                }}
              />
              <button
                type="submit"
                disabled={sendingEmail || !testEmailRecipient}
                style={{
                  padding: "7px 14px",
                  fontSize: 12,
                  fontWeight: 600,
                  background: "var(--primary)",
                  border: "none",
                  borderRadius: 6,
                  color: "#fff",
                  cursor: sendingEmail ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Send size={13} />
                {sendingEmail ? "Sending..." : "Test"}
              </button>
            </div>
          </form>
        </div>

        {/* 3. Node.js & Memory Telemetry */}
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 22,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  background: "rgba(59, 130, 246, 0.15)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#3b82f6",
                }}
              >
                <Cpu size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Runtime Environment</h3>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>Next.js / Node.js Engine</span>
              </div>
            </div>

            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
                padding: "3px 10px",
                borderRadius: 20,
                background: "rgba(59, 130, 246, 0.15)",
                color: "#3b82f6",
              }}
            >
              {data?.runtime.nodeVersion || "Node.js"}
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
            <div style={{ background: "var(--bg-main, #0b1118)", padding: "10px 14px", borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>Process Uptime</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4, fontFamily: "monospace" }}>
                {data?.runtime.uptimeSeconds !== undefined ? formatUptime(data.runtime.uptimeSeconds) : "—"}
              </div>
            </div>

            <div style={{ background: "var(--bg-main, #0b1118)", padding: "10px 14px", borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>Heap Memory Used</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4, fontFamily: "monospace" }}>
                {data?.runtime.memory.heapUsedMb !== undefined
                  ? `${data.runtime.memory.heapUsedMb} MB / ${data.runtime.memory.heapTotalMb} MB`
                  : "—"}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14, fontSize: 12, color: "var(--muted)" }}>
            Platform:{" "}
            <strong style={{ color: "var(--foreground)" }}>
              {data?.runtime.platform} ({data?.runtime.arch})
            </strong>
          </div>
        </div>
      </div>

      {/* Environment Integrity Matrix Table */}
      <div
        style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={18} style={{ color: "var(--primary)" }} />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Configuration & Security Key Matrix</h3>
          </div>
          <span style={{ fontSize: 12, color: "var(--muted)" }}>
            Audits required API keys, secrets, and connection URIs
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "var(--bg-main, #0b1118)", borderBottom: "1px solid var(--border)" }}>
                <th style={{ padding: "12px 20px", color: "var(--muted)", fontWeight: 600 }}>Variable</th>
                <th style={{ padding: "12px 20px", color: "var(--muted)", fontWeight: 600 }}>Type</th>
                <th style={{ padding: "12px 20px", color: "var(--muted)", fontWeight: 600 }}>Status</th>
                <th style={{ padding: "12px 20px", color: "var(--muted)", fontWeight: 600 }}>Masked Value</th>
                <th style={{ padding: "12px 20px", color: "var(--muted)", fontWeight: 600 }}>Description</th>
              </tr>
            </thead>
            <tbody>
              {data?.envChecklist.map((item) => (
                <tr
                  key={item.key}
                  style={{ borderBottom: "1px solid var(--border)", transition: "background 0.2s" }}
                >
                  <td style={{ padding: "14px 20px", fontWeight: 600, fontFamily: "monospace", fontSize: 12 }}>
                    {item.key}
                  </td>
                  <td style={{ padding: "14px 20px" }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        padding: "2px 8px",
                        borderRadius: 4,
                        background: item.required ? "rgba(239, 68, 68, 0.1)" : "rgba(148, 163, 184, 0.1)",
                        color: item.required ? "#ef4444" : "var(--muted)",
                      }}
                    >
                      {item.required ? "Required" : "Optional"}
                    </span>
                  </td>
                  <td style={{ padding: "14px 20px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {item.configured ? (
                        <>
                          <CheckCircle2 size={16} style={{ color: "#10b981" }} />
                          <span style={{ color: "#10b981", fontWeight: 600 }}>Configured</span>
                        </>
                      ) : (
                        <>
                          <XCircle size={16} style={{ color: item.required ? "#ef4444" : "#f59e0b" }} />
                          <span style={{ color: item.required ? "#ef4444" : "#f59e0b", fontWeight: 600 }}>
                            {item.required ? "Missing" : "Unset"}
                          </span>
                        </>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: "14px 20px", fontFamily: "monospace", fontSize: 12, color: "var(--muted)" }}>
                    {item.maskedValue}
                  </td>
                  <td style={{ padding: "14px 20px", color: "var(--muted)", fontSize: 12 }}>
                    {item.description}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
