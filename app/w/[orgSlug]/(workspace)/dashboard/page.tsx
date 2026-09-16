"use client";

import { useState, useEffect, useMemo } from "react";
import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";
import {
  UtensilsCrossed,
  LayoutGrid,
  QrCode,
  CreditCard,
  ArrowRight,
  Banknote,
  ShieldAlert,
  Calendar,
  BarChart3,
  BedDouble,
  Coffee,
  Receipt,
  Star,
} from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import { MetricCardSkeleton } from "@/components/skeletons";
import { getInternationalTodayDateStr, getInternationalYesterdayDateStr, formatEATDate } from "@/lib/time";

export default function ScopedCafeDashboardPage() {
  const tenant = useTenant();
  const { locale, t } = useLanguage();

  const user = tenant?.user;
  const org = tenant?.org;
  const sub = tenant?.subscription;
  const orgSlug = org?.slug || "";
  const orgId = org?.id || "";

  const [stats, setStats] = useState({
    menuCount: 0,
    tableCount: 0,
    activeTables: 0,
    activeOrders: 0,
  });
  const [loading, setLoading] = useState(true);
  const [reviewStats, setReviewStats] = useState<{ averageRating: number; totalReviews: number } | null>(null);

  // Today Date Helper (East Africa Time YYYY-MM-DD)
  const todayDateStr = useMemo(() => getInternationalTodayDateStr(), []);

  const [selectedDate, setSelectedDate] = useState<string>(todayDateStr);

  const [activeRole, setActiveRole] = useState<string>("owner");
  useEffect(() => {
    const saved = localStorage.getItem("cafe_mgmt_active_role");
    if (saved) setActiveRole(saved);
  }, []);

  const isOwner = activeRole === "owner";

  // Unified Inventory & Closing Summary State
  const [inventorySummary, setInventorySummary] = useState<{
    itemsCount: number;
    damagedTodayETB: number;
    isClosed: boolean;
    totalLossETB: number;
  }>({
    itemsCount: 0,
    damagedTodayETB: 0,
    isClosed: false,
    totalLossETB: 0,
  });
  const [loadingInv, setLoadingInv] = useState(true);

  // Cash & Till Summary State
  const [cashSummary, setCashSummary] = useState<any>(null);
  const [loadingCash, setLoadingCash] = useState(true);

  // High-performance single aggregation endpoint (sub-15ms)
  async function fetchCafeStats() {
    if (!orgId) return;
    try {
      const res = await fetch(`/api/dashboard/stats?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.stats) {
          setStats(data.stats);
        }
      }
    } catch (err) {
      console.error("Failed to load dashboard metrics", err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchInventoryData(targetDate?: string) {
    if (!orgId) return;
    try {
      setLoadingInv(true);
      const d = targetDate || selectedDate;
      const res = await fetch(
        `/api/inventory/summary?organizationId=${encodeURIComponent(orgId)}&startDate=${encodeURIComponent(d)}&endDate=${encodeURIComponent(d)}`,
        { headers: { "x-organization-id": orgId } }
      );
      if (res.ok) {
        const data = await res.json();
        const items = data.items || [];
        const damages = data.damages || [];
        const closings = data.closings || [];
        const isClosed = closings.some((c: any) => c.date === d && c.status === "CLOSED");
        const damagedTodayETB = damages.reduce((acc: number, cur: any) => acc + (cur.estimatedCostETB || 0), 0);
        const lossFromClosingETB = closings.reduce((acc: number, cur: any) => acc + (cur.varianceCostETB || 0), 0);
        setInventorySummary({
          itemsCount: items.length,
          damagedTodayETB,
          isClosed,
          totalLossETB: damagedTodayETB + (lossFromClosingETB > 0 ? lossFromClosingETB : 0),
        });
      }
    } catch (err) {
      console.error("Failed to load inventory summary", err);
    } finally {
      setLoadingInv(false);
    }
  }

  async function fetchCashSummary(targetDate?: string) {
    if (!orgId) return;
    try {
      setLoadingCash(true);
      const d = targetDate || selectedDate;
      const res = await fetch(
        `/api/cash/z-report?organizationId=${encodeURIComponent(orgId)}&date=${encodeURIComponent(d)}`,
        { headers: { "x-organization-id": orgId } }
      );
      if (res.ok) {
        const data = await res.json();
        setCashSummary(data.summary || null);
      }
    } catch (err) {
      console.error("Failed to load cash summary", err);
    } finally {
      setLoadingCash(false);
    }
  }

  useEffect(() => {
    if (!orgId) return;
    fetchCafeStats();
  }, [orgId]);

  useEffect(() => {
    if (!orgId) return;
    fetchInventoryData(selectedDate);
    fetchCashSummary(selectedDate);
  }, [orgId, selectedDate]);

  useEffect(() => {
    if (!orgSlug) return;
    async function loadReviews() {
      try {
        const res = await fetch(`/api/public/${orgSlug}/reviews?limit=1`);
        if (res.ok) {
          const data = await res.json();
          if (data.stats) {
            setReviewStats({
              averageRating: data.stats.averageRating,
              totalReviews: data.stats.totalReviews,
            });
          }
        }
      } catch {}
    }
    loadReviews();
  }, [orgSlug]);

  const cafeName = org?.name || "Café Workspace";
  const publicQrMenuUrl = typeof window !== "undefined" && orgSlug
    ? `${window.location.origin}/menu/${orgSlug}`
    : `/menu/${orgSlug}`;

  const isToday = selectedDate === todayDateStr;

  function setYesterday() {
    setSelectedDate(getInternationalYesterdayDateStr());
  }

  return (
    <>
      <Header
        title={t("cafeOperations")}
        subtitle={cafeName}
      />
      <div className="page-content" style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 20px" }}>
        {/* Unified Top Control Bar */}
        <div
          className="card"
          style={{
            padding: "12px 18px",
            marginBottom: 20,
            border: "1px solid var(--border)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            background: "var(--bg-elevated)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Calendar size={18} style={{ color: "var(--accent)" }} />
              <span style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>
                {isToday ? `${t("today")} · ${formatEATDate(new Date(), locale)}` : selectedDate}
              </span>
              {isToday && (
                <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 8, background: "rgba(79,110,247,0.13)", color: "var(--accent)", fontWeight: 700 }}>
                  {t("live")}
                </span>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                onClick={() => setSelectedDate(todayDateStr)}
                className={`btn btn-sm ${isToday ? "btn-primary" : "btn-secondary"}`}
                style={{ fontSize: 12, padding: "4px 10px" }}
              >
                {t("today")}
              </button>
              <button
                type="button"
                onClick={setYesterday}
                className={`btn btn-sm ${!isToday ? "btn-primary" : "btn-secondary"}`}
                style={{ fontSize: 12, padding: "4px 10px" }}
              >
                {t("yesterday")}
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-sm)",
                  color: "var(--text-primary)",
                  padding: "4px 8px",
                  fontSize: 12,
                }}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <Link
              href={`/w/${orgSlug}/analytics`}
              className="btn btn-secondary btn-sm"
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <BarChart3 size={15} />
              <span>{t("visualAnalyticsGraphs")}</span>
            </Link>
            <a
              href={publicQrMenuUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <QrCode size={15} />
              <span>{t("previewQrMenu")}</span>
            </a>
          </div>
        </div>

        {/* Live Metrics Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 14,
            marginBottom: 20,
          }}
        >
          {loadingCash ? (
            <>
              <MetricCardSkeleton />
              <MetricCardSkeleton />
              <MetricCardSkeleton />
              <MetricCardSkeleton />
            </>
          ) : (
            <>
              {/* Total Combined Revenue */}
              <div className="card" style={{ padding: "18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
                    {isToday ? t("totalRevenue") : `${selectedDate} ${t("dateRevenue")}`}
                  </span>
                  <CreditCard size={18} style={{ color: "var(--accent)" }} />
                </div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                  {cashSummary?.totalSalesETB ? `${cashSummary.totalSalesETB.toLocaleString()} ETB` : "0 ETB"}
                </div>
              </div>

              {/* Cafe Sales */}
              <div className="card" style={{ padding: "18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                    <Coffee size={15} style={{ color: "var(--accent)" }} />
                    <span>{t("cafeSales")}</span>
                  </span>
                  <span style={{ fontSize: 11, padding: "2px 6px", borderRadius: 8, background: "var(--accent-subtle)", color: "var(--accent)", fontWeight: 700 }}>
                    {cashSummary?.cafeSharePercent || 0}%
                  </span>
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
                  {cashSummary?.cafeSalesETB ? `${cashSummary.cafeSalesETB.toLocaleString()} ETB` : "0 ETB"}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 4 }}>
                  {cashSummary?.cafeOrdersCount || 0} {locale === "am" ? "ትዕዛዞች" : "orders"}
                </div>
              </div>

              {/* Room Revenue */}
              <div className="card" style={{ padding: "18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                    <BedDouble size={15} style={{ color: "var(--purple)" }} />
                    <span>{t("roomRevenue")}</span>
                  </span>
                  <span style={{ fontSize: 11, padding: "2px 6px", borderRadius: 8, background: "var(--purple-subtle)", color: "var(--purple)", fontWeight: 700 }}>
                    {cashSummary?.roomSharePercent || 0}%
                  </span>
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "var(--purple)", fontVariantNumeric: "tabular-nums" }}>
                  {cashSummary?.roomSalesETB ? `${cashSummary.roomSalesETB.toLocaleString()} ETB` : "0 ETB"}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 4 }}>
                  {cashSummary?.roomStaysCount || 0} {locale === "am" ? "እንግዶች" : "stays"}
                </div>
              </div>

              {/* Till Cash Balance */}
              <div className="card" style={{ padding: "18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>{t("cashDrawer")}</span>
                  <Banknote size={18} style={{ color: "var(--success)" }} />
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "var(--success)", fontVariantNumeric: "tabular-nums" }}>
                  {cashSummary?.expectedCashInDrawerETB ? `${cashSummary.expectedCashInDrawerETB.toLocaleString()} ETB` : "0 ETB"}
                </div>
              </div>
            </>
          )}

          {loading ? (
            <>
              <MetricCardSkeleton />
              <MetricCardSkeleton />
            </>
          ) : (
            <>
              {/* Tables Occupancy */}
              <div className="card" style={{ padding: "18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 500 }}>{t("tablesSections")}</span>
                  <LayoutGrid size={18} style={{ color: "var(--accent)" }} />
                </div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "var(--text-primary)" }}>
                  {stats.activeTables} <span style={{ fontSize: 14, color: "var(--text-muted)", fontWeight: 500 }}>/ {stats.tableCount}</span>
                </div>
              </div>

              {/* Menu Items */}
              <div className="card" style={{ padding: "18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 500 }}>{t("menuItems")}</span>
                  <UtensilsCrossed size={18} style={{ color: "var(--accent)" }} />
                </div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "var(--text-primary)" }}>
                  {stats.menuCount}
                </div>
              </div>

              {/* Customer Rating & Reviews */}
              <a
                href={`/menu/${orgSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="card"
                style={{
                  padding: "18px",
                  textDecoration: "none",
                  border: "1px solid rgba(245, 158, 11, 0.25)",
                  background: "linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, rgba(217, 119, 6, 0.03) 100%)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600, display: "flex", alignItems: "center", gap: 5 }}>
                    <Star size={15} style={{ fill: "#fbbf24", color: "#fbbf24" }} />
                    <span>{locale === "am" ? "የደንበኞች ደረጃ" : "Customer Rating"}</span>
                  </span>
                  <span style={{ fontSize: 11, padding: "2px 6px", borderRadius: 8, background: "rgba(245, 158, 11, 0.15)", color: "#fbbf24", fontWeight: 700 }}>
                    {reviewStats?.totalReviews || 0} {locale === "am" ? "አስተያየቶች" : "reviews"}
                  </span>
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "#fbbf24", display: "flex", alignItems: "baseline", gap: 6 }}>
                  <span>{reviewStats?.averageRating || 5.0}</span>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 500 }}>/ 5.0</span>
                </div>
                <div style={{ fontSize: 11.5, color: "var(--accent)", marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
                  <span>{locale === "am" ? "በዲጂታል ሜኑ ይመልከቱ" : "View on QR Menu"}</span>
                  <ArrowRight size={12} />
                </div>
              </a>
            </>
          )}
        </div>

        {/* Cash Control & Shift Status Strip */}
        <div
          className="card"
          style={{
            padding: "16px 20px",
            border: "1px solid var(--border)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            background: "var(--bg-elevated)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: "var(--radius-md)",
                background: "rgba(255, 255, 255, 0.05)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--text-secondary)",
              }}
            >
              <ShieldAlert size={18} />
            </div>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-primary)" }}>
                {t("cashControl")}
              </div>
              {loadingCash ? (
                <div style={{ display: "flex", gap: 14, marginTop: 4 }}>
                  <div className="skeleton skeleton-text" style={{ width: 110, height: 12 }} />
                  <div className="skeleton skeleton-text" style={{ width: 90, height: 12 }} />
                  <div className="skeleton skeleton-text" style={{ width: 120, height: 12 }} />
                </div>
              ) : (
                <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2, display: "flex", flexWrap: "wrap", gap: 14 }}>
                  <span>{t("cashDrawer")}: <strong style={{ color: "var(--text-primary)" }}>{cashSummary?.expectedCashInDrawerETB ?? 0} ETB</strong></span>
                  <span>{t("pettyCash")}: <strong style={{ color: "var(--text-primary)" }}>{cashSummary?.pettyCashOutflowsETB ?? cashSummary?.pettyCashOutflowETB ?? 0} ETB</strong></span>
                  <span>{t("voids")}: <strong style={{ color: "var(--text-primary)" }}>{cashSummary?.voidedTicketsCount || 0} {t("tickets")} ({cashSummary?.voidedAmountETB || 0} ETB)</strong></span>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Link
              href={`/w/${orgSlug}/z-reports`}
              className="btn btn-primary btn-sm"
              style={{ display: "flex", alignItems: "center", gap: 6 }}
              id="dashboard-btn-z-reports"
            >
              <Receipt size={14} />
              <span>{t("shiftZReports")}</span>
            </Link>
            <Link
              href={`/w/${orgSlug}/pos`}
              className="btn btn-secondary btn-sm"
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <span>{t("closeShiftReport")}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

