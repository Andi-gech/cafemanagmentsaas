"use client";

import { useEffect, useState } from "react";
import {
  CreditCard,
  RotateCw,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  Eye,
  RefreshCw,
  Banknote,
  Send,
  Loader2,
  Clock,
} from "lucide-react";

interface WebhookEvent {
  id: string;
  txRef: string;
  status: string;
  eventType: string;
  amount: number;
  currency: string;
  organizationId?: string;
  signatureValid: boolean;
  error?: string;
  payload: Record<string, any>;
  createdAt: string;
}

export default function AdminPaymentsPage() {
  const [webhooks, setWebhooks] = useState<WebhookEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ totalVolume: 0, totalWebhooks: 0, processed: 0, failed: 0 });
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedPayload, setSelectedPayload] = useState<WebhookEvent | null>(null);
  const [replayingId, setReplayingId] = useState<string | null>(null);
  const [manualTxRef, setManualTxRef] = useState("");
  const [manualReplaying, setManualReplaying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const fetchPayments = async (targetPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: targetPage.toString(),
        limit: "25",
        status: statusFilter,
        search: searchTerm,
      });

      const res = await fetch(`/api/admin/payments?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setWebhooks(data.webhooks || []);
        setStats(data.stats || { totalVolume: 0, totalWebhooks: 0, processed: 0, failed: 0 });
        setTotalPages(data.pagination?.totalPages || 1);
        setPage(data.pagination?.page || 1);
      }
    } catch (err: any) {
      showFeedback("error", err.message || "Failed to load payment logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments(1);
  }, [statusFilter]);

  const handleReplay = async (txRef: string, webhookId?: string) => {
    setReplayingId(webhookId || txRef);
    try {
      const res = await fetch("/api/admin/payments/replay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txRef, webhookId }),
      });
      const data = await res.json();

      if (res.ok) {
        showFeedback("success", data.message || "Transaction reprocessed successfully!");
        await fetchPayments(page);
      } else {
        showFeedback("error", data.error || "Failed to reprocess transaction");
      }
    } catch (err: any) {
      showFeedback("error", err.message || "Failed to reprocess transaction");
    } finally {
      setReplayingId(null);
    }
  };

  const handleManualReplay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTxRef.trim()) return;
    setManualReplaying(true);
    try {
      const res = await fetch("/api/admin/payments/replay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txRef: manualTxRef.trim() }),
      });
      const data = await res.json();

      if (res.ok) {
        showFeedback("success", data.message || "Transaction reprocessed successfully!");
        setManualTxRef("");
        await fetchPayments(1);
      } else {
        showFeedback("error", data.error || "Transaction verification failed");
      }
    } catch (err: any) {
      showFeedback("error", err.message || "Error submitting manual txRef");
    } finally {
      setManualReplaying(false);
    }
  };

  return (
    <>
      <header className="header" style={{ borderBottom: "1px solid var(--border)" }}>
        <div style={{ flex: 1 }}>
          <div className="header-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CreditCard size={22} color="var(--purple)" />
            Chapa Payments & Webhook Monitor
          </div>
          <div className="header-subtitle">
            Live ingestion monitor for online transactions, subscription webhooks, signature verification, and manual replayer
          </div>
        </div>

        <button onClick={() => fetchPayments(page)} className="btn btn-secondary btn-sm" disabled={loading}>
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

        {/* Stats Grid */}
        <div className="stats-grid mb-6">
          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(168, 85, 247, 0.12)", color: "var(--purple)" }}>
                <Banknote size={20} />
              </div>
              <span className="stat-badge purple">Processed</span>
            </div>
            <div>
              <div className="stat-value">ETB {stats.totalVolume.toLocaleString()}</div>
              <div className="stat-label">Total Invoiced Volume</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(59, 130, 246, 0.12)", color: "var(--accent)" }}>
                <CreditCard size={20} />
              </div>
              <span className="stat-badge blue">Ingested</span>
            </div>
            <div>
              <div className="stat-value">{stats.totalWebhooks}</div>
              <div className="stat-label">Webhook Deliveries</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(34, 197, 94, 0.12)", color: "var(--success)" }}>
                <CheckCircle2 size={20} />
              </div>
              <span className="stat-badge green">Settled</span>
            </div>
            <div>
              <div className="stat-value">{stats.processed}</div>
              <div className="stat-label">Processed Successfully</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(239, 68, 68, 0.12)", color: "var(--danger)" }}>
                <AlertTriangle size={20} />
              </div>
              <span className="stat-badge red">Failed</span>
            </div>
            <div>
              <div className="stat-value">{stats.failed}</div>
              <div className="stat-label">Failed / Dropped Webhooks</div>
            </div>
          </div>
        </div>

        {/* Manual Webhook Replayer Box */}
        <div className="card mb-6" style={{ background: "var(--bg-elevated)", border: "1px dashed var(--border)" }}>
          <div className="card-body" style={{ padding: "16px 20px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>Manual Transaction Replayer:</strong>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                  Verify and process any missed Chapa payment by entering the transaction reference (tx_ref).
                </div>
              </div>

              <form onSubmit={handleManualReplay} style={{ display: "flex", gap: 8, minWidth: 320 }}>
                <input
                  type="text"
                  placeholder="e.g. SUB-org_123-abc456"
                  className="form-input"
                  style={{ flex: 1, fontSize: 13 }}
                  value={manualTxRef}
                  onChange={(e) => setManualTxRef(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={manualReplaying || !manualTxRef.trim()}
                  style={{ whiteSpace: "nowrap" }}
                >
                  {manualReplaying ? <Loader2 size={13} className="spinner" /> : <Play size={13} />}
                  Replay
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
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
              placeholder="Search by txRef or event type..."
              className="form-input"
              style={{ paddingLeft: 38 }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchPayments(1)}
            />
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "all", label: "All Events" },
              { id: "PROCESSED", label: "Processed" },
              { id: "VERIFICATION_FAILED", label: "Verification Failed" },
              { id: "ERROR", label: "Errors" },
            ].map((s) => (
              <button
                key={s.id}
                className={`btn btn-sm ${statusFilter === s.id ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setStatusFilter(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Webhooks Table */}
        <div className="card">
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ padding: 60, textAlign: "center" }}>
                <div className="spinner" style={{ width: 32, height: 32, margin: "0 auto 12px" }} />
                <div style={{ color: "var(--text-muted)", fontSize: 14 }}>Loading Chapa webhook logs...</div>
              </div>
            ) : webhooks.length === 0 ? (
              <div style={{ padding: 60, textAlign: "center", color: "var(--text-muted)" }}>
                <CreditCard size={36} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                <div style={{ fontWeight: 600, fontSize: 16 }}>No webhook events recorded</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>Incoming Chapa payment webhooks will be monitored here in real time.</div>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Transaction Reference (txRef)</th>
                      <th>Event Type</th>
                      <th>Amount</th>
                      <th>Signature</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right", minWidth: 160 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {webhooks.map((w) => {
                      const isReplaying = replayingId === w.id || replayingId === w.txRef;

                      return (
                        <tr key={w.id}>
                          <td style={{ fontSize: 13, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                            {new Date(w.createdAt).toLocaleString()}
                          </td>

                          <td>
                            <code style={{ fontFamily: "monospace", fontSize: 12, color: "var(--text-primary)" }}>
                              {w.txRef}
                            </code>
                          </td>

                          <td>
                            <span className="badge badge-blue" style={{ fontSize: 11 }}>
                              {w.eventType}
                            </span>
                          </td>

                          <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                            {w.currency} {w.amount?.toLocaleString()}
                          </td>

                          <td>
                            {w.signatureValid ? (
                              <span className="badge badge-green" style={{ fontSize: 10 }}>Valid</span>
                            ) : (
                              <span className="badge badge-red" style={{ fontSize: 10 }}>Invalid</span>
                            )}
                          </td>

                          <td>
                            {w.status === "PROCESSED" ? (
                              <span className="badge badge-green" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <CheckCircle2 size={12} /> Processed
                              </span>
                            ) : (
                              <span className="badge badge-red" style={{ display: "inline-flex", alignItems: "center", gap: 4 }} title={w.error || "Failed"}>
                                <XCircle size={12} /> {w.status}
                              </span>
                            )}
                          </td>

                          <td style={{ textAlign: "right" }}>
                            <div style={{ display: "inline-flex", gap: 6, alignItems: "center", justifyContent: "flex-end" }}>
                              <button
                                className="btn btn-sm btn-ghost"
                                onClick={() => setSelectedPayload(w)}
                                title="Inspect raw webhook JSON"
                              >
                                <Eye size={13} /> Inspect
                              </button>

                              <button
                                className="btn btn-sm btn-secondary"
                                style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                                disabled={isReplaying}
                                onClick={() => handleReplay(w.txRef, w.id)}
                                title="Re-verify and re-settle transaction"
                              >
                                {isReplaying ? (
                                  <Loader2 size={12} className="spinner" />
                                ) : (
                                  <RefreshCw size={12} />
                                )}
                                Replay
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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
                  Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({stats.totalWebhooks} events)
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page <= 1 || loading}
                    onClick={() => fetchPayments(page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page >= totalPages || loading}
                    onClick={() => fetchPayments(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Payload Inspector Modal */}
        {selectedPayload && (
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
            onClick={() => setSelectedPayload(null)}
          >
            <div
              className="card"
              style={{ maxWidth: 640, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div className="card-title">Chapa Webhook Raw Payload</div>
                  <div className="card-description">Reference: {selectedPayload.txRef}</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedPayload(null)}>
                  ✕
                </button>
              </div>

              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 13 }}>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Status:</span>
                    <div><span className={`badge ${selectedPayload.status === "PROCESSED" ? "badge-green" : "badge-red"}`}>{selectedPayload.status}</span></div>
                  </div>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Amount:</span>
                    <div style={{ fontWeight: 600 }}>{selectedPayload.currency} {selectedPayload.amount}</div>
                  </div>
                </div>

                {selectedPayload.error && (
                  <div className="alert alert-error" style={{ fontSize: 12, padding: "8px 12px" }}>
                    <strong>Error:</strong> {selectedPayload.error}
                  </div>
                )}

                <div>
                  <span style={{ fontSize: 12, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                    Raw JSON Received from Chapa:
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
                      maxHeight: 320,
                    }}
                  >
                    {JSON.stringify(selectedPayload.payload, null, 2)}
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
