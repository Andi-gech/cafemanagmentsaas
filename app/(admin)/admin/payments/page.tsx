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
  Loader2,
  Clock,
  FileText,
  Activity,
  Receipt,
  ExternalLink,
  Building2,
  Mail,
  User,
} from "lucide-react";

interface PaymentTransaction {
  id: string;
  txRef: string;
  amount: number;
  currency: string;
  status: "SUCCESS" | "INITIATED" | "FAILED" | string;
  eventType: string;
  email: string;
  customerName?: string;
  plan?: string | null;
  billingCycle?: string | null;
  organizationId?: string | null;
  paymentMethod?: string;
  checkoutUrl?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  payload?: Record<string, any>;
}

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  txRef?: string | null;
  amount: number;
  currency: string;
  status: string;
  plan: string;
  billingCycle: string;
  userEmail: string;
  organizationId?: string | null;
  paymentMethod?: string;
  createdAt: string;
}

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

interface PaymentStats {
  totalVolume: number;
  totalTransactions: number;
  successfulTransactions: number;
  initiatedTransactions: number;
  failedTransactions: number;
  totalInvoices: number;
  paidInvoices: number;
  totalWebhooks: number;
  processedWebhooks: number;
  failedWebhooks: number;
}

type TabType = "transactions" | "invoices" | "webhooks";

export default function AdminPaymentsPage() {
  const [activeTab, setActiveTab] = useState<TabType>("transactions");
  const [loading, setLoading] = useState(true);

  // Data states
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookEvent[]>([]);

  // Stats
  const [stats, setStats] = useState<PaymentStats>({
    totalVolume: 0,
    totalTransactions: 0,
    successfulTransactions: 0,
    initiatedTransactions: 0,
    failedTransactions: 0,
    totalInvoices: 0,
    paidInvoices: 0,
    totalWebhooks: 0,
    processedWebhooks: 0,
    failedWebhooks: 0,
  });

  // Filters & Pagination
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Inspector & Replay
  const [selectedItem, setSelectedItem] = useState<{ type: TabType; data: any } | null>(null);
  const [replayingId, setReplayingId] = useState<string | null>(null);
  const [manualTxRef, setManualTxRef] = useState("");
  const [manualReplaying, setManualReplaying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchPayments = async (targetPage = page, tab = activeTab) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        tab,
        page: targetPage.toString(),
        limit: "25",
        status: statusFilter,
        search: searchTerm,
      });

      const res = await fetch(`/api/admin/payments?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setTransactions(data.transactions || []);
        setInvoices(data.invoices || []);
        setWebhooks(data.webhooks || []);
        if (data.stats) {
          setStats(data.stats);
        }
        setTotalPages(data.pagination?.totalPages || 1);
        setPage(data.pagination?.page || 1);
      } else {
        showFeedback("error", data.error || "Failed to load payment records");
      }
    } catch (err: any) {
      showFeedback("error", err.message || "Failed to load payment records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments(1, activeTab);
  }, [activeTab, statusFilter]);

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setStatusFilter("all");
    setSearchTerm("");
    setPage(1);
  };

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
        showFeedback("success", data.message || `Transaction ${txRef} reprocessed successfully!`);
        await fetchPayments(page, activeTab);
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
        showFeedback("success", data.message || `Transaction ${manualTxRef} reprocessed successfully!`);
        setManualTxRef("");
        await fetchPayments(1, activeTab);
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
            Real-time transaction logs, SaaS subscription invoices, Chapa gateway webhooks & settlement replayer
          </div>
        </div>

        <button onClick={() => fetchPayments(page, activeTab)} className="btn btn-secondary btn-sm" disabled={loading}>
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

        {/* Financial Overview Stats Grid */}
        <div className="stats-grid mb-6">
          <div className="stat-card">
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(168, 85, 247, 0.12)", color: "var(--purple)" }}>
                <Banknote size={20} />
              </div>
              <span className="stat-badge purple">Volume</span>
            </div>
            <div>
              <div className="stat-value">ETB {stats.totalVolume.toLocaleString()}</div>
              <div className="stat-label">Total Invoiced & Settled Volume</div>
            </div>
          </div>

          <div
            className="stat-card"
            style={{ cursor: "pointer" }}
            onClick={() => handleTabChange("transactions")}
          >
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(59, 130, 246, 0.12)", color: "var(--accent)" }}>
                <CreditCard size={20} />
              </div>
              <span className="stat-badge blue">
                {stats.successfulTransactions} Settled
              </span>
            </div>
            <div>
              <div className="stat-value">{stats.totalTransactions}</div>
              <div className="stat-label">Online Chapa Transactions</div>
            </div>
          </div>

          <div
            className="stat-card"
            style={{ cursor: "pointer" }}
            onClick={() => handleTabChange("invoices")}
          >
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(34, 197, 94, 0.12)", color: "var(--success)" }}>
                <Receipt size={20} />
              </div>
              <span className="stat-badge green">Paid</span>
            </div>
            <div>
              <div className="stat-value">{stats.paidInvoices}</div>
              <div className="stat-label">Subscription Invoices Issued</div>
            </div>
          </div>

          <div
            className="stat-card"
            style={{ cursor: "pointer" }}
            onClick={() => handleTabChange("webhooks")}
          >
            <div className="stat-header">
              <div className="stat-icon" style={{ background: "rgba(245, 158, 11, 0.12)", color: "var(--warning)" }}>
                <Activity size={20} />
              </div>
              <span className="stat-badge yellow">
                {stats.totalWebhooks > 0 ? `${stats.processedWebhooks} Processed` : "0 Events"}
              </span>
            </div>
            <div>
              <div className="stat-value">{stats.totalWebhooks}</div>
              <div className="stat-label">Webhook Deliveries</div>
            </div>
          </div>
        </div>

        {/* Manual Webhook & Transaction Replayer Box */}
        <div className="card mb-6" style={{ background: "var(--bg-elevated)", border: "1px dashed var(--border)" }}>
          <div className="card-body" style={{ padding: "16px 20px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>Manual Transaction Replayer:</strong>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                  Verify and reprocess any transaction directly against Chapa's official gateway (e.g., missed webhooks or dropped bank callbacks).
                </div>
              </div>

              <form onSubmit={handleManualReplay} style={{ display: "flex", gap: 8, minWidth: 340 }}>
                <input
                  type="text"
                  placeholder="e.g. SIGNUP-... or SUB-..."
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
                  Replay & Settle
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div style={{ display: "flex", gap: 8, borderBottom: "1px solid var(--border)", marginBottom: 20 }}>
          <button
            className={`btn btn-sm ${activeTab === "transactions" ? "btn-primary" : "btn-ghost"}`}
            style={{ borderRadius: "6px 6px 0 0", padding: "8px 16px" }}
            onClick={() => handleTabChange("transactions")}
          >
            <CreditCard size={15} style={{ marginRight: 6 }} />
            All Transactions ({stats.totalTransactions})
          </button>
          <button
            className={`btn btn-sm ${activeTab === "invoices" ? "btn-primary" : "btn-ghost"}`}
            style={{ borderRadius: "6px 6px 0 0", padding: "8px 16px" }}
            onClick={() => handleTabChange("invoices")}
          >
            <Receipt size={15} style={{ marginRight: 6 }} />
            Invoices ({stats.totalInvoices})
          </button>
          <button
            className={`btn btn-sm ${activeTab === "webhooks" ? "btn-primary" : "btn-ghost"}`}
            style={{ borderRadius: "6px 6px 0 0", padding: "8px 16px" }}
            onClick={() => handleTabChange("webhooks")}
          >
            <Activity size={15} style={{ marginRight: 6 }} />
            Raw Webhooks ({stats.totalWebhooks})
          </button>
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
              placeholder={
                activeTab === "invoices"
                  ? "Search by invoice #, email, plan..."
                  : "Search by txRef, email, org..."
              }
              className="form-input"
              style={{ paddingLeft: 38 }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchPayments(1, activeTab)}
            />
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {activeTab === "transactions" &&
              [
                { id: "all", label: "All Statuses" },
                { id: "SUCCESS", label: "Success / Settled" },
                { id: "INITIATED", label: "Initiated / Pending" },
                { id: "FAILED", label: "Failed" },
              ].map((s) => (
                <button
                  key={s.id}
                  className={`btn btn-sm ${statusFilter === s.id ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setStatusFilter(s.id)}
                >
                  {s.label}
                </button>
              ))}

            {activeTab === "invoices" &&
              [
                { id: "all", label: "All Invoices" },
                { id: "paid", label: "Paid" },
                { id: "pending", label: "Pending" },
              ].map((s) => (
                <button
                  key={s.id}
                  className={`btn btn-sm ${statusFilter === s.id ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setStatusFilter(s.id)}
                >
                  {s.label}
                </button>
              ))}

            {activeTab === "webhooks" &&
              [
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

        {/* Content Table Card */}
        <div className="card">
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ padding: 60, textAlign: "center" }}>
                <div className="spinner" style={{ width: 32, height: 32, margin: "0 auto 12px" }} />
                <div style={{ color: "var(--text-muted)", fontSize: 14 }}>
                  Loading {activeTab} records...
                </div>
              </div>
            ) : activeTab === "transactions" ? (
              /* TAB 1: ALL TRANSACTIONS */
              transactions.length === 0 ? (
                <div style={{ padding: 60, textAlign: "center", color: "var(--text-muted)" }}>
                  <CreditCard size={36} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                  <div style={{ fontWeight: 600, fontSize: 16 }}>No transactions found</div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    Transactions initiated via Chapa will automatically appear here.
                  </div>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Date & Time</th>
                        <th>Transaction Ref</th>
                        <th>Customer / Payer</th>
                        <th>Type / Plan</th>
                        <th>Amount</th>
                        <th>Gateway Status</th>
                        <th style={{ textAlign: "right", minWidth: 160 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map((t) => {
                        const isReplaying = replayingId === t.txRef;

                        return (
                          <tr key={t.id}>
                            <td style={{ fontSize: 13, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                              {new Date(t.createdAt).toLocaleString()}
                            </td>

                            <td>
                              <div style={{ display: "flex", flexDirection: "column" }}>
                                <code style={{ fontFamily: "monospace", fontSize: 12, color: "var(--text-primary)" }}>
                                  {t.txRef}
                                </code>
                                {t.paymentMethod && (
                                  <span style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 2 }}>
                                    via {t.paymentMethod.toUpperCase()}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td>
                              <div style={{ fontSize: 13 }}>
                                <div style={{ fontWeight: 500, color: "var(--text-primary)" }}>
                                  {t.customerName || "Customer"}
                                </div>
                                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                                  {t.email}
                                </div>
                              </div>
                            </td>

                            <td>
                              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                                <span className="badge badge-blue" style={{ fontSize: 11, width: "fit-content" }}>
                                  {t.eventType}
                                </span>
                                {t.plan && (
                                  <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                                    {t.plan} ({t.billingCycle || "monthly"})
                                  </span>
                                )}
                              </div>
                            </td>

                            <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                              {t.currency} {t.amount.toLocaleString()}
                            </td>

                            <td>
                              {t.status === "SUCCESS" ? (
                                <span className="badge badge-green" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                  <CheckCircle2 size={12} /> Settled
                                </span>
                              ) : t.status === "FAILED" ? (
                                <span className="badge badge-red" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                  <XCircle size={12} /> Failed
                                </span>
                              ) : (
                                <span className="badge badge-yellow" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                  <Clock size={12} /> Initiated
                                </span>
                              )}
                            </td>

                            <td style={{ textAlign: "right" }}>
                              <div style={{ display: "inline-flex", gap: 6, alignItems: "center", justifyContent: "flex-end" }}>
                                <button
                                  className="btn btn-sm btn-ghost"
                                  onClick={() => setSelectedItem({ type: "transactions", data: t })}
                                  title="Inspect transaction details"
                                >
                                  <Eye size={13} /> Details
                                </button>

                                <button
                                  className="btn btn-sm btn-secondary"
                                  style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                                  disabled={isReplaying}
                                  onClick={() => handleReplay(t.txRef)}
                                  title="Re-verify status with Chapa and re-settle"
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
              )
            ) : activeTab === "invoices" ? (
              /* TAB 2: INVOICES */
              invoices.length === 0 ? (
                <div style={{ padding: 60, textAlign: "center", color: "var(--text-muted)" }}>
                  <Receipt size={36} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                  <div style={{ fontWeight: 600, fontSize: 16 }}>No invoices found</div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    SaaS subscription invoices issued to tenants will appear here.
                  </div>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Invoice #</th>
                        <th>Customer Email</th>
                        <th>Plan & Cycle</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th style={{ textAlign: "right", minWidth: 120 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td style={{ fontSize: 13, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                            {new Date(inv.createdAt).toLocaleDateString()}
                          </td>

                          <td>
                            <code style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 600 }}>
                              {inv.invoiceNumber}
                            </code>
                            {inv.txRef && (
                              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{inv.txRef}</div>
                            )}
                          </td>

                          <td style={{ fontSize: 13, color: "var(--text-primary)" }}>
                            {inv.userEmail}
                          </td>

                          <td>
                            <span className="badge badge-purple" style={{ fontSize: 11 }}>
                              {inv.plan.toUpperCase()} • {inv.billingCycle}
                            </span>
                          </td>

                          <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                            {inv.currency} {inv.amount.toLocaleString()}
                          </td>

                          <td>
                            <span className="badge badge-green" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <CheckCircle2 size={12} /> {inv.status.toUpperCase()}
                            </span>
                          </td>

                          <td style={{ textAlign: "right" }}>
                            <button
                              className="btn btn-sm btn-ghost"
                              onClick={() => setSelectedItem({ type: "invoices", data: inv })}
                              title="Inspect invoice details"
                            >
                              <Eye size={13} /> View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              /* TAB 3: RAW WEBHOOKS */
              webhooks.length === 0 ? (
                <div style={{ padding: 60, textAlign: "center", color: "var(--text-muted)" }}>
                  <Activity size={36} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                  <div style={{ fontWeight: 600, fontSize: 16 }}>No raw webhook deliveries received</div>
                  <div style={{ fontSize: 13, marginTop: 4, maxWidth: 500, margin: "6px auto 0" }}>
                    HTTP POST webhook requests dispatched from Chapa's servers to your endpoint (<code>/api/payments/chapa/webhook</code>) will be recorded here in real time.
                  </div>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Timestamp</th>
                        <th>Transaction Ref</th>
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
                              <code style={{ fontFamily: "monospace", fontSize: 12 }}>
                                {w.txRef}
                              </code>
                            </td>

                            <td>
                              <span className="badge badge-blue" style={{ fontSize: 11 }}>
                                {w.eventType}
                              </span>
                            </td>

                            <td style={{ fontWeight: 600 }}>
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
                                  onClick={() => setSelectedItem({ type: "webhooks", data: w })}
                                  title="Inspect webhook payload"
                                >
                                  <Eye size={13} /> Inspect
                                </button>

                                <button
                                  className="btn btn-sm btn-secondary"
                                  style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                                  disabled={isReplaying}
                                  onClick={() => handleReplay(w.txRef, w.id)}
                                  title="Replay webhook"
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
              )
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
                  Page <strong>{page}</strong> of <strong>{totalPages}</strong>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page <= 1 || loading}
                    onClick={() => fetchPayments(page - 1, activeTab)}
                  >
                    Previous
                  </button>
                  <button
                    className="btn btn-sm btn-secondary"
                    disabled={page >= totalPages || loading}
                    onClick={() => fetchPayments(page + 1, activeTab)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Detailed Inspector Modal */}
        {selectedItem && (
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
            onClick={() => setSelectedItem(null)}
          >
            <div
              className="card"
              style={{ maxWidth: 680, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div className="card-title">
                    {selectedItem.type === "transactions"
                      ? "Chapa Transaction Record"
                      : selectedItem.type === "invoices"
                      ? "SaaS Invoice Details"
                      : "Chapa Webhook Raw Payload"}
                  </div>
                  <div className="card-description">
                    Reference: {selectedItem.data.txRef || selectedItem.data.invoiceNumber || selectedItem.data.id}
                  </div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedItem(null)}>
                  ✕
                </button>
              </div>

              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, fontSize: 13 }}>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Status:</span>
                    <div>
                      <span className={`badge ${
                        selectedItem.data.status === "SUCCESS" || selectedItem.data.status === "paid" || selectedItem.data.status === "PROCESSED"
                          ? "badge-green"
                          : selectedItem.data.status === "FAILED"
                          ? "badge-red"
                          : "badge-yellow"
                      }`}>
                        {selectedItem.data.status}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span style={{ color: "var(--text-muted)" }}>Amount:</span>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>
                      {selectedItem.data.currency || "ETB"} {selectedItem.data.amount?.toLocaleString()}
                    </div>
                  </div>
                </div>

                {selectedItem.type === "transactions" && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, fontSize: 13, background: "var(--bg-elevated)", padding: 12, borderRadius: "var(--radius-md)" }}>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Payer:</span>
                      <div>{selectedItem.data.customerName || "Customer"}</div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{selectedItem.data.email}</div>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Plan & Cycle:</span>
                      <div>{selectedItem.data.plan || "—"} ({selectedItem.data.billingCycle || "—"})</div>
                    </div>
                    {selectedItem.data.organizationId && (
                      <div style={{ gridColumn: "1 / -1" }}>
                        <span style={{ color: "var(--text-muted)" }}>Target Workspace ID:</span>
                        <div><code>{selectedItem.data.organizationId}</code></div>
                      </div>
                    )}
                    {selectedItem.data.checkoutUrl && (
                      <div style={{ gridColumn: "1 / -1" }}>
                        <span style={{ color: "var(--text-muted)" }}>Chapa Hosted Checkout URL:</span>
                        <div>
                          <a
                            href={selectedItem.data.checkoutUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: "var(--accent)", fontSize: 12, wordBreak: "break-all", display: "inline-flex", alignItems: "center", gap: 4 }}
                          >
                            {selectedItem.data.checkoutUrl} <ExternalLink size={12} />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selectedItem.data.error && (
                  <div className="alert alert-error" style={{ fontSize: 12, padding: "8px 12px" }}>
                    <strong>Error:</strong> {selectedItem.data.error}
                  </div>
                )}

                <div>
                  <span style={{ fontSize: 12, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                    Raw Data / Verification Payload:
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
                    {JSON.stringify(selectedItem.data.payload || selectedItem.data, null, 2)}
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
