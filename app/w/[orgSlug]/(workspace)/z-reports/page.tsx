"use client";

import { useState, useEffect, useMemo } from "react";
import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";
import { useLanguage } from "@/lib/i18n";
import {
  Receipt,
  Calendar,
  Clock,
  User,
  Banknote,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle2,
  Printer,
  Coffee,
  BedDouble,
  CreditCard,
  Smartphone,
  Building2,
  ShieldAlert,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Layers,
  FileSpreadsheet,
  X,
  Lock,
  Unlock,
} from "lucide-react";
import Link from "next/link";
import { MetricCardSkeleton } from "@/components/skeletons";
import { formatEthiopianTime, getInternationalTodayDateStr } from "@/lib/time";
import InfoTooltip from "@/components/info-tooltip";
import ManagerPinModal from "@/components/manager-pin-modal";

interface ShiftZReportItem {
  id: string;
  organizationId: string;
  shiftNumber: number;
  cashierName: string;
  cashierRole?: string;
  openedAt: string;
  closedAt: string;
  durationMinutes?: number;
  openingFloatETB: number;
  cashSalesETB: number;
  telebirrSalesETB: number;
  chapaSalesETB: number;
  cbeBirrSalesETB?: number;
  roomChargeSalesETB?: number;
  totalSalesETB: number;
  cafeSalesETB?: number;
  roomSalesETB?: number;
  pettyCashOutflowsETB: number;
  expectedCashETB: number;
  actualCashCountedETB: number;
  varianceETB: number;
  cogsETB?: number;
  totalCostETB?: number;
  grossProfitETB?: number;
  netProfitETB?: number;
  profitMarginPercent?: number;
  ordersCount?: number;
  cashDenominations?: {
    n200?: number;
    n100?: number;
    n50?: number;
    n10?: number;
    n5?: number;
    coins?: number;
  };
  retainedFloatETB?: number;
  safeDropETB?: number;
  isAutoClosed?: boolean;
  notes?: string;
  createdAt: string;
}

interface ShiftSummary {
  cashSalesETB: number;
  telebirrSalesETB: number;
  chapaSalesETB: number;
  cbeBirrSalesETB?: number;
  roomChargeSalesETB?: number;
  totalSalesETB: number;
  cafeSalesETB: number;
  cafeOrdersCount: number;
  cafeSharePercent: number;
  roomSalesETB: number;
  roomStaysCount: number;
  roomSharePercent: number;
  roomAccommodationSalesETB: number;
  roomServiceSalesETB: number;
  roomServiceOrdersCount: number;
  pettyCashOutflowsETB: number;
  expectedCashInDrawerETB: number;
  shiftOpenedAt: string;
  shiftNumber: number;
  dateStr: string;
  isClosedForDay: boolean;
  voidedTicketsCount: number;
  voidedAmountETB: number;
  cogsETB?: number;
  totalCostETB?: number;
  grossProfitETB?: number;
  netProfitETB?: number;
  profitMarginPercent?: number;
  totalOrdersCount?: number;
  avgTicketETB?: number;
  durationMinutes?: number;
  openingTime?: string;
  closingTime?: string;
  autoCloseDeadline?: string;
  isOutsideOperatingHours?: boolean;
  tenderBreakdown?: {
    cash: number;
    telebirr: number;
    chapa: number;
    cbeBirr: number;
    roomCharge: number;
  };
}

interface DayConsolidated {
  shiftsCount: number;
  totalSalesETB: number;
  cogsETB: number;
  pettyCashOutflowsETB: number;
  totalCostETB: number;
  grossProfitETB: number;
  netProfitETB: number;
  profitMarginPercent: number;
  cashSalesETB: number;
  digitalSalesETB: number;
  varianceETB: number;
  ordersCount: number;
}

export default function OwnerZReportsPage() {
  const tenant = useTenant();
  const { locale, t } = useLanguage();
  const orgId = tenant?.org?.id;
  const orgSlug = tenant?.org?.slug || "";
  const orgName = tenant?.org?.name || "Café & Hotel Workspace";

  // Always compute today's date in EAT (UTC+3) — same as the server — to avoid timezone mismatch
  const todayStr = useMemo(() => getInternationalTodayDateStr(), []);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [loading, setLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [activeShift, setActiveShift] = useState<any>(null);
  const [showOpenShiftModal, setShowOpenShiftModal] = useState(false);
  const [openCashierName, setOpenCashierName] = useState(tenant?.user?.name || "Cashier");
  const [openFloat, setOpenFloat] = useState("500");
  const [openNotes, setOpenNotes] = useState("");
  const [openShiftLoading, setOpenShiftLoading] = useState(false);
  const [history, setHistory] = useState<ShiftZReportItem[]>([]);
  const [serverTime, setServerTime] = useState<string | null>(null);
  const [dayConsolidated, setDayConsolidated] = useState<DayConsolidated | null>(null);
  const [selectedShiftTab, setSelectedShiftTab] = useState<string>("ALL"); // "ALL" | "ACTIVE" | shiftId
  const [printModalReport, setPrintModalReport] = useState<any | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [showPinModal, setShowPinModal] = useState<boolean>(false);

  const isToday = selectedDate === todayStr;

  async function fetchZReportData(date: string) {
    if (!orgId) return;
    try {
      setLoading(true);
      setDbError(null);
      const res = await fetch(
        `/api/cash/z-report?organizationId=${encodeURIComponent(orgId)}&date=${encodeURIComponent(date)}&limit=30`,
        { headers: { "x-organization-id": orgId } }
      );
      if (res.status === 503) {
        const errData = await res.json().catch(() => ({}));
        setDbError(errData.message || (locale === "am" ? "የዳታቤዝ ግንኙነት ተቋርጧል። እባክዎ በኋላ ይሞክሩ።" : "Database connection lost. Please check your connection and try again."));
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data.serverTime) setServerTime(data.serverTime);
        setSummary(data.summary || null);
        setActiveShift(data.activeShift || null);
        setHistory(data.history || []);
        setDayConsolidated(data.dayConsolidated || null);
      }
    } catch (err) {
      console.error("Failed to load Z-Report audit data:", err);
      setDbError(locale === "am" ? "የዳታቤዝ ግንኙነት ተቋርጧል። እባክዎ ኔትወርክዎን ያረጋግጡ።" : "Could not reach the database. Please check your network or VPN.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!orgId) return;
    fetchZReportData(selectedDate);
  }, [orgId, selectedDate]);

  function formatTime(isoStr?: string | Date) {
    if (!isoStr) return "--:--";
    return formatEthiopianTime(isoStr, locale);
  }

  function formatDuration(minutes?: number) {
    if (!minutes || minutes <= 0) return `< 1 ${t("minutes")}`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m} ${t("minutes")}`;
    return `${h} ${t("hours")} ${m} ${t("minutes")}`;
  }

  // Shifts do NOT auto-open. A shift is active only if explicitly opened by staff
  const hasActiveShift = Boolean(isToday && activeShift);

  // If active shift is closed or not open, reset selected tab to ALL
  useEffect(() => {
    if (!hasActiveShift && selectedShiftTab === "ACTIVE") {
      setSelectedShiftTab("ALL");
    }
  }, [hasActiveShift, selectedShiftTab]);

  // Selected report depending on tab
  const activeReportView = useMemo(() => {
    if (selectedShiftTab === "ACTIVE" && summary && activeShift) {
      return {
        id: "active",
        shiftNumber: activeShift.shiftNumber || summary.shiftNumber,
        cashierName: activeShift.cashierName || "Current Staff / Live Till",
        cashierRole: activeShift.cashierRole || "Active Till",
        openedAt: activeShift.openedAt || summary.shiftOpenedAt,
        closedAt: serverTime || new Date().toISOString(),
        durationMinutes: summary.durationMinutes || 60,
        openingFloatETB: activeShift.openingFloatETB || 0,
        cashSalesETB: summary.cashSalesETB,
        telebirrSalesETB: summary.telebirrSalesETB,
        chapaSalesETB: summary.chapaSalesETB,
        cbeBirrSalesETB: summary.cbeBirrSalesETB || 0,
        roomChargeSalesETB: summary.roomChargeSalesETB || 0,
        totalSalesETB: summary.totalSalesETB,
        cafeSalesETB: summary.cafeSalesETB,
        roomSalesETB: summary.roomSalesETB,
        pettyCashOutflowsETB: summary.pettyCashOutflowsETB,
        expectedCashETB: (activeShift.openingFloatETB || 0) + summary.cashSalesETB - summary.pettyCashOutflowsETB,
        actualCashCountedETB: (activeShift.openingFloatETB || 0) + summary.cashSalesETB - summary.pettyCashOutflowsETB,
        varianceETB: 0,
        cogsETB: summary.cogsETB || 0,
        totalCostETB: summary.totalCostETB || 0,
        grossProfitETB: summary.grossProfitETB || 0,
        netProfitETB: summary.netProfitETB || 0,
        profitMarginPercent: summary.profitMarginPercent || 0,
        ordersCount: summary.totalOrdersCount || 0,
        isLive: true,
        isAutoClosed: false,
        notes: activeShift.notes || "Ongoing live shift in progress.",
      };
    }
    if (selectedShiftTab !== "ALL") {
      const found = history.find((h) => h.id === selectedShiftTab);
      if (found) return { ...found, isLive: false };
    }
    return null;
  }, [selectedShiftTab, summary, history, activeShift]);

  // Overall consolidated day stats
  const consolidated = useMemo(() => {
    if (!dayConsolidated && !summary) {
      return {
        totalSales: 0,
        cogs: 0,
        pettyCash: 0,
        totalCost: 0,
        grossProfit: 0,
        netProfit: 0,
        margin: 0,
        cashSales: 0,
        digitalSales: 0,
        variance: 0,
        shiftsCount: 0,
        ordersCount: 0,
      };
    }

    let totalSales = dayConsolidated?.totalSalesETB || 0;
    let cogs = dayConsolidated?.cogsETB || 0;
    let pettyCash = dayConsolidated?.pettyCashOutflowsETB || 0;
    let grossProfit = dayConsolidated?.grossProfitETB || 0;
    let netProfit = dayConsolidated?.netProfitETB || 0;
    let cashSales = dayConsolidated?.cashSalesETB || 0;
    let digitalSales = dayConsolidated?.digitalSalesETB || 0;
    let variance = dayConsolidated?.varianceETB || 0;
    let shiftsCount = dayConsolidated?.shiftsCount || history.length;
    let ordersCount = dayConsolidated?.ordersCount || 0;

    // If viewing today, incorporate active live shift into consolidated day overview
    if (isToday && summary && hasActiveShift) {
      totalSales += summary.totalSalesETB;
      cogs += summary.cogsETB || 0;
      pettyCash += summary.pettyCashOutflowsETB || 0;
      grossProfit += summary.grossProfitETB || 0;
      netProfit += summary.netProfitETB || 0;
      cashSales += summary.cashSalesETB;
      digitalSales += (summary.telebirrSalesETB + summary.chapaSalesETB + (summary.cbeBirrSalesETB || 0) + (summary.roomChargeSalesETB || 0));
      ordersCount += summary.totalOrdersCount || 0;
      shiftsCount += 1;
    }

    const totalCost = cogs + pettyCash;
    const margin = totalSales > 0 ? Math.round((netProfit / totalSales) * 1000) / 10 : 0;

    return {
      totalSales,
      cogs,
      pettyCash,
      totalCost,
      grossProfit,
      netProfit,
      margin,
      cashSales,
      digitalSales,
      variance,
      shiftsCount,
      ordersCount,
    };
  }, [dayConsolidated, summary, history, isToday, hasActiveShift]);

  return (
    <>
      <Header
        title={t("shiftZReports")}
        subtitle={t("zReportsSubtitle")}
      />

      <div style={{ padding: "24px 28px", display: "flex", flexDirection: "column", gap: 24 }}>
        {/* Database connection error banner */}
        {dbError && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "14px 18px",
              background: "var(--warning-subtle)",
              border: "1px solid var(--warning)",
              borderRadius: "var(--radius-md)",
              color: "var(--warning)",
            }}
          >
            <AlertCircle size={20} style={{ flexShrink: 0, color: "var(--warning)" }} />
            <div style={{ flex: 1 }}>
              <strong style={{ fontSize: 13.5, display: "block", marginBottom: 2 }}>
                {locale === "am" ? "የዳታቤዝ ግንኙነት ተቋርጧል" : "Database Unavailable"}
              </strong>
              <span style={{ fontSize: 12.5 }}>{dbError}</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: "#f59e0b", border: "1px solid rgba(245,158,11,0.4)", whiteSpace: "nowrap" }}
              onClick={() => fetchZReportData(selectedDate)}
            >
              <RefreshCw size={13} />
              &nbsp;{locale === "am" ? "እንደገና ሞክር" : "Retry"}
            </button>
          </div>
        )}

        {/* Top Control Bar: Date Selector & Refresh */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Calendar size={18} style={{ color: "var(--accent)" }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>
              {t("filterByDate")}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {/* Quick Date Selectors */}
            <div
              style={{
                display: "flex",
                background: "var(--bg-elevated)",
                borderRadius: "var(--radius-md)",
                padding: "3px",
                border: "1px solid var(--border)",
              }}
            >
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                style={{
                  padding: "5px 12px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: 12,
                  fontWeight: 600,
                  border: "none",
                  cursor: "pointer",
                  background: isToday ? "var(--accent)" : "transparent",
                  color: isToday ? "var(--text-inverse)" : "var(--text-secondary)",
                  transition: "var(--transition)",
                }}
              >
                {t("todayShifts")}
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                style={{
                  padding: "4px 8px",
                  background: "transparent",
                  border: "none",
                  color: "var(--text-primary)",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  outline: "none",
                }}
              />
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setIsLocked(true)}
              title="Lock financial records with PIN"
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <Lock size={14} style={{ color: "var(--warning)" }} />
              <span>{locale === "am" ? "ቆልፍ" : "Lock Screen"}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fetchZReportData(selectedDate)}
              title="Refresh"
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <RefreshCw size={14} className={loading ? "spin" : ""} />
            </button>
          </div>
        </div>

        {/* Active Shift Status Bar (if active shift is open) */}
        {hasActiveShift && activeShift && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
              padding: "12px 18px",
              background: "var(--bg-elevated)",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--accent)",
              fontSize: 12.5,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "var(--accent)",
                  display: "inline-block",
                }}
              />
              <strong style={{ color: "var(--accent)" }}>
                {locale === "am" ? `ፈረቃ #${activeShift.shiftNumber}` : `Shift #${activeShift.shiftNumber}`}
              </strong>
              <span style={{ color: "var(--text-secondary)" }}>
                {formatEthiopianTime(activeShift.openedAt, locale)}
              </span>
              <span style={{ color: "var(--border)" }}>•</span>
              <span style={{ color: "var(--text-secondary)" }}>
                {t("cashier") || "Cashier"}: <strong>{activeShift.cashierName}</strong>
              </span>
              <span style={{ color: "var(--border)" }}>•</span>
              <span style={{ color: "var(--text-secondary)" }}>
                {t("openingFloat") || "Float"}: <strong>{activeShift.openingFloatETB} ETB</strong>
              </span>
            </div>

            <Link
              href={`/w/${orgSlug}/pos`}
              className="btn btn-secondary btn-sm"
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
            >
              <Receipt size={14} />
              <span>{t("closeCurrentShiftBtn")}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        )}

        {/* No Active Shift Info Bar (shifts do not auto-open) */}
        {isToday && !hasActiveShift && !loading && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
              padding: "12px 18px",
              background: "var(--bg-elevated)",
              borderRadius: "var(--radius-md)",
              border: "1px dashed var(--border)",
              fontSize: 12.5,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Clock size={16} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
              <span style={{ color: "var(--text-secondary)" }}>
                {t("noActiveShiftOpen")}
              </span>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowOpenShiftModal(true)}
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
            >
              <Unlock size={14} />
              <span>{t("openShiftBtn")}</span>
            </button>
          </div>
        )}

        {isLocked ? (
          <div
            className="card"
            style={{
              padding: "60px 24px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              maxWidth: 480,
              margin: "40px auto",
              border: "1.5px dashed var(--accent)",
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                background: "var(--accent-subtle)",
                color: "var(--accent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 16,
              }}
            >
              <Lock size={26} />
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 8px", color: "var(--text-primary)" }}>
              {locale === "am" ? "የፋይናንስ መረጃዎች በይለፍ ቃል ተቆልፈዋል" : "Financial Records Locked"}
            </h3>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 20px" }}>
              {locale === "am"
                ? "የዛሬውን ገቢና ትርፍ ለማየት የሱፐርቫይዘር PIN ያስገቡ።"
                : "Counter protection active. Enter supervisor PIN to inspect revenue, shift balances, and margins."}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowPinModal(true)}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 20px", fontWeight: 700 }}
            >
              <Unlock size={16} />
              <span>{locale === "am" ? "በPIN ይክፈቱ" : "Unlock with PIN"}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Consolidated Day Financial Intelligence Strip */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 16,
              }}
            >
          {loading ? (
            <>
              <MetricCardSkeleton />
              <MetricCardSkeleton />
              <MetricCardSkeleton />
              <MetricCardSkeleton />
            </>
          ) : (
            <>
              {/* Total Revenue */}
              <div className="card" style={{ padding: "18px", border: "1px solid var(--border)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 12.5, color: "var(--text-muted)", fontWeight: 600 }}>
                    {isToday ? `${t("todayShifts")} ${t("totalEtbRevenue")}` : `${selectedDate} ${t("totalEtbRevenue")}`}
                  </span>
                  <Banknote size={18} style={{ color: "var(--accent)" }} />
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text-primary)" }}>
                  {consolidated.totalSales.toLocaleString()} ETB
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 4 }}>
                  {consolidated.ordersCount} {locale === "am" ? "ትዕዛዞች" : "transactions"} · {consolidated.shiftsCount} {locale === "am" ? "ፈረቃዎች" : "shifts"}
                </div>
              </div>

              {/* Total Costs (COGS + Petty Cash) */}
              <div className="card" style={{ padding: "18px", border: "1px solid var(--border)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 12.5, color: "var(--text-muted)", fontWeight: 600 }}>
                      {t("totalCostsLabel")} (COGS + Outflows)
                    </span>
                    <InfoTooltip
                      title="COGS & Operating Outflows"
                      titleAm="የዕቃዎች ወጪ እና አነስተኛ ወጪዎች"
                      description="CaféOS automatically calculates real Cost of Goods Sold (ingredient depletion per recipe) plus registered petty cash disbursements from the till."
                      descriptionAm="CaféOS የምግብና መጠጥ ግብዓት ወጪን (ከዝርዝር ማዘዣዎች) እና ከካዝና የወጡ አነስተኛ ወጪዎችን በራስ-ሰር ያጠቃልላል።"
                      tip="Separates ingredient burn from cash outflows for accurate financial auditing."
                      tipAm="ትክክለኛ የፋይናንስ ኦዲት ለማድረግ ጥሬ ዕቃ ወጪን ከካዝና ወጪ ይለያል።"
                      side="top"
                    />
                  </div>
                  <TrendingDown size={18} style={{ color: "var(--danger)" }} />
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "var(--danger)" }}>
                  {consolidated.totalCost.toLocaleString()} ETB
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 4, display: "flex", gap: 8 }}>
                  <span>COGS: {consolidated.cogs.toLocaleString()}</span>
                  <span>·</span>
                  <span>Petty: {consolidated.pettyCash.toLocaleString()}</span>
                </div>
              </div>

              {/* Net Profit & Margin */}
              <div className="card" style={{ padding: "18px", border: "1px solid var(--border)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 12.5, color: "var(--text-muted)", fontWeight: 600 }}>
                      {t("netProfitLabel")}
                    </span>
                    <InfoTooltip
                      title="True Operating Net Margin"
                      titleAm="የተጣራ የትርፍ ህዳግ"
                      description="Real take-home profit: Gross Revenue minus Recipe COGS minus Petty Cash Outflows minus Drawer Shortages."
                      descriptionAm="ትክክለኛ የተጣራ ትርፍ፡ ከጠቅላላ ሽያጭ ላይ የግብዓት ወጪን፣ አነስተኛ ወጪዎችን እና የካሳ ጉድለቶችን በመቀነስ ይሰላል።"
                      tip="F&B establishments in Addis Ababa typically target 25% to 35% net profit margin."
                      tipAm="በአዲስ አበባ የምግብና መጠጥ ተቋማት በአማካይ ከ25% እስከ 35% የተጣራ ትርፍ ማግኘት አለባቸው።"
                      side="top"
                    />
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      padding: "2px 6px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--success-subtle)",
                      color: "var(--success)",
                      fontWeight: 700,
                    }}
                  >
                    {consolidated.margin}%
                  </span>
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "var(--success)" }}>
                  {consolidated.netProfit.toLocaleString()} ETB
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 4 }}>
                  {t("grossProfitLabel")}: {consolidated.grossProfit.toLocaleString()} ETB
                </div>
              </div>

              {/* Cash Variance / Discrepancy */}
              <div
                className="card"
                style={{
                  padding: "18px",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 12.5, color: "var(--text-muted)", fontWeight: 600 }}>
                      {t("cashVarianceLabel")}
                    </span>
                    <InfoTooltip
                      title="Cash Drawer Variance Audit"
                      titleAm="የካዝና ጥሬ ገንዘብ ልዩነት ቁጥጥር"
                      description="Difference between physical cash counted by the cashier and the system expected drawer balance (Opening Float + Cash Sales - Outflows)."
                      descriptionAm="በሰራተኛው የተቆጠረ ጥሬ ገንዘብ እና በሲስተሙ የሚጠበቀው ሂሳብ መካከል ያለ ልዩነት (መነሻ + ጥሬ ገንዘብ ሽያጭ - ወጪዎች)።"
                      tip="Negative variance signals cash shortage or unrecorded payouts. Positive variance indicates missed ticket entries."
                      tipAm="አሉታዊ ልዩነት የካሳ ጉድለትን ያሳያል፤ አዎንታዊ ልዩነት ደግሞ ያልተቆረጠ ደረሰኝን ያመለክታል።"
                      side="top"
                    />
                  </div>
                  {consolidated.variance === 0 ? (
                    <CheckCircle2 size={18} style={{ color: "var(--success)" }} />
                  ) : (
                    <AlertCircle
                      size={18}
                      style={{ color: consolidated.variance < 0 ? "var(--danger)" : "var(--warning)" }}
                    />
                  )}
                </div>
                <div
                  style={{
                    fontSize: 24,
                    fontWeight: 800,
                    color:
                      consolidated.variance === 0
                        ? "var(--success)"
                        : consolidated.variance < 0
                        ? "var(--danger)"
                        : "var(--warning)",
                  }}
                >
                  {consolidated.variance > 0 ? `+${consolidated.variance} ETB` : `${consolidated.variance} ETB`}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 4 }}>
                  {consolidated.variance === 0
                    ? t("balancedDrawer")
                    : consolidated.variance < 0
                    ? `${t("cashShortage")}`
                    : `${t("cashOverage")}`}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Shift Tabs & Selector Strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            borderBottom: "1px solid var(--border)",
            paddingBottom: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
              {t("shiftNumberLabel")}:
            </span>

            {/* All Shifts Consolidated Tab */}
            <button
              type="button"
              onClick={() => setSelectedShiftTab("ALL")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 14px",
                borderRadius: "var(--radius-md)",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                border: "1px solid",
                borderColor: selectedShiftTab === "ALL" ? "var(--accent)" : "var(--border)",
                background: selectedShiftTab === "ALL" ? "var(--accent-subtle)" : "var(--bg-elevated)",
                color: selectedShiftTab === "ALL" ? "var(--accent)" : "var(--text-secondary)",
                transition: "var(--transition)",
              }}
            >
              <Layers size={14} />
              <span>{t("allDayCloseout")} ({history.length + (hasActiveShift ? 1 : 0)})</span>
            </button>

            {/* Active Running Shift Tab (If Today) */}
            {hasActiveShift && summary && (
              <button
                type="button"
                onClick={() => setSelectedShiftTab("ACTIVE")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 14px",
                  borderRadius: "var(--radius-md)",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  border: "1px solid",
                  borderColor: selectedShiftTab === "ACTIVE" ? "var(--accent)" : "var(--border)",
                  background: selectedShiftTab === "ACTIVE" ? "var(--accent-subtle)" : "var(--bg-elevated)",
                  color: selectedShiftTab === "ACTIVE" ? "var(--accent)" : "var(--text-secondary)",
                  transition: "var(--transition)",
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: "var(--accent)",
                    display: "inline-block",
                  }}
                />
                <span>{t("activeShiftLive")} #{summary.shiftNumber}</span>
              </button>
            )}

            {/* Individual Historical Shifts */}
            {history.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setSelectedShiftTab(h.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 14px",
                  borderRadius: "var(--radius-md)",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  border: "1px solid",
                  borderColor: selectedShiftTab === h.id ? "var(--accent)" : "var(--border)",
                  background: selectedShiftTab === h.id ? "var(--accent-subtle)" : "var(--bg-elevated)",
                  color: selectedShiftTab === h.id ? "var(--accent)" : "var(--text-secondary)",
                  transition: "var(--transition)",
                }}
              >
                <Receipt size={14} />
                <span>{t("shiftNumberLabel")} {h.shiftNumber} ({h.cashierName})</span>
              </button>
            ))}
          </div>

          {/* Action button: Open shift if today and no active shift */}
          {isToday && !hasActiveShift && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowOpenShiftModal(true)}
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <Unlock size={14} />
              <span>{t("openShiftBtn")}</span>
            </button>
          )}

          {/* Action button: Close shift if today and active shift exists */}
          {isToday && hasActiveShift && (
            <Link
              href={`/w/${orgSlug}/pos`}
              className="btn btn-secondary btn-sm"
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <Receipt size={14} />
              <span>{t("closeCurrentShiftBtn")}</span>
              <ArrowRight size={14} />
            </Link>
          )}
        </div>

        {/* VIEW 1: Consolidated Day View (If Tab === "ALL") */}
        {selectedShiftTab === "ALL" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Shifts Overview Table */}
            <div className="card" style={{ padding: "20px", overflowX: "auto" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                    {t("shiftSummaryForDay")} ({selectedDate})
                  </h3>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "4px 0 0" }}>
                    {history.length + (hasActiveShift ? 1 : 0)} {locale === "am" ? "የተመዘገቡ ፈረቃዎች" : "recorded shifts for this calendar day"}
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setPrintModalReport({
                      ...consolidated,
                      isConsolidatedDay: true,
                      dateStr: selectedDate,
                      shifts: history,
                    })
                  }
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Printer size={14} />
                  <span>{t("printSlip")}</span>
                </button>
              </div>

              {history.length === 0 && !hasActiveShift ? (
                <div style={{ padding: "40px 20px", textAlign: "center", color: "var(--text-muted)" }}>
                  <Receipt size={36} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                  <p style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>{t("noZReportsFound")}</p>
                </div>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, textAlign: "left" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)" }}>
                      <th style={{ padding: "10px 12px", fontWeight: 700 }}>{t("shiftNumberLabel")}</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700 }}>{t("createdByStaff")}</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700 }}>{t("shiftTimeWindow")}</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700 }}>{t("shiftDuration")}</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, textAlign: "right" }}>{t("totalEtbRevenue")}</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, textAlign: "right" }}>{t("cogsCost")}</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, textAlign: "right" }}>{t("netProfitLabel")}</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, textAlign: "center" }}>{t("cashVarianceLabel")}</th>
                      <th style={{ padding: "10px 12px", fontWeight: 700, textAlign: "right" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Live active shift row (if today) */}
                    {hasActiveShift && summary && (
                      <tr
                        style={{
                          borderBottom: "1px solid var(--border-subtle)",
                          background: "rgba(59, 130, 246, 0.05)",
                        }}
                      >
                        <td style={{ padding: "12px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "3px 8px",
                              borderRadius: "var(--radius-sm)",
                              background: "var(--accent-subtle)",
                              color: "var(--accent)",
                              fontWeight: 700,
                              fontSize: 11.5,
                            }}
                          >
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent)" }} />
                            Shift #{summary.shiftNumber} (Live)
                          </span>
                        </td>
                        <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                          Active Staff
                        </td>
                        <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                          {formatTime(summary.shiftOpenedAt)} <ArrowRight size={11} style={{ display: "inline", verticalAlign: "middle", margin: "0 4px" }} /> Now
                        </td>
                        <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                          {formatDuration(summary.durationMinutes)}
                        </td>
                        <td style={{ padding: "12px", fontWeight: 800, textAlign: "right", color: "var(--text-primary)" }}>
                          {summary.totalSalesETB.toLocaleString()} ETB
                        </td>
                        <td style={{ padding: "12px", textAlign: "right", color: "var(--danger)" }}>
                          {(summary.cogsETB || 0).toLocaleString()} ETB
                        </td>
                        <td style={{ padding: "12px", fontWeight: 800, textAlign: "right", color: "var(--success)" }}>
                          {(summary.netProfitETB || 0).toLocaleString()} ETB
                        </td>
                        <td style={{ padding: "12px", textAlign: "center" }}>
                          <span className="badge badge-blue">Live in Till</span>
                        </td>
                        <td style={{ padding: "12px", textAlign: "right" }}>
                          <button
                            type="button"
                            onClick={() => setSelectedShiftTab("ACTIVE")}
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: 11, padding: "4px 8px" }}
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    )}

                    {/* Historical shifts for this date */}
                    {history.map((h) => (
                      <tr
                        key={h.id}
                        style={{
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                      >
                        <td style={{ padding: "12px", fontWeight: 700, color: "var(--text-primary)" }}>
                          Shift #{h.shiftNumber}
                        </td>
                        <td style={{ padding: "12px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{h.cashierName}</span>
                            {(h.isAutoClosed || h.cashierRole === "Automated System") && (
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: "2px 6px",
                                  borderRadius: 4,
                                  background: "var(--warning-subtle)",
                                  color: "var(--warning)",
                                  border: "1px solid var(--warning)",
                                }}
                              >
                                {t("autoClosedBadge")}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{h.cashierRole || "Cashier"}</div>
                        </td>
                        <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                          {formatTime(h.openedAt)} <ArrowRight size={11} style={{ display: "inline", verticalAlign: "middle", margin: "0 4px" }} /> {formatTime(h.closedAt)}
                        </td>
                        <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                          {formatDuration(h.durationMinutes)}
                        </td>
                        <td style={{ padding: "12px", fontWeight: 800, textAlign: "right", color: "var(--text-primary)" }}>
                          {h.totalSalesETB.toLocaleString()} ETB
                        </td>
                        <td style={{ padding: "12px", textAlign: "right", color: "var(--danger)" }}>
                          {(h.cogsETB || 0).toLocaleString()} ETB
                        </td>
                        <td style={{ padding: "12px", fontWeight: 800, textAlign: "right", color: "var(--success)" }}>
                          {(h.netProfitETB || 0).toLocaleString()} ETB
                        </td>
                        <td style={{ padding: "12px", textAlign: "center" }}>
                          <span
                            className={`badge ${
                              h.varianceETB === 0
                                ? "badge-green"
                                : h.varianceETB < 0
                                ? "badge-red"
                                : "badge-amber"
                            }`}
                          >
                            {h.varianceETB === 0 ? "0 ETB" : `${h.varianceETB} ETB`}
                          </span>
                        </td>
                        <td style={{ padding: "12px", textAlign: "right" }}>
                          <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                            <button
                              type="button"
                              onClick={() => setSelectedShiftTab(h.id)}
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: 11, padding: "4px 8px" }}
                            >
                              Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintModalReport(h)}
                              className="btn btn-secondary btn-sm"
                              title="Print Slip"
                              style={{ padding: "4px 8px" }}
                            >
                              <Printer size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* EXECUTIVE VOID & SHRINKAGE THEFT AUDIT */}
            <div className="card" style={{ padding: "20px", border: "1px solid var(--border)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: "var(--radius-md)",
                      background: summary && summary.voidedTicketsCount > 0 ? "var(--warning-subtle)" : "var(--success-subtle)",
                      color: summary && summary.voidedTicketsCount > 0 ? "var(--warning)" : "var(--success)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ShieldAlert size={18} />
                  </div>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                        {locale === "am" ? "የሰረዛ እና የብክነት ኦዲት (Anti-Theft Void Feed)" : "Executive Void & Shrinkage Audit"}
                      </h3>
                      <span
                        className={`badge ${summary && summary.voidedTicketsCount > 0 ? "badge-amber" : "badge-green"}`}
                        style={{ fontSize: 11 }}
                      >
                        {summary && summary.voidedTicketsCount > 0 ? `${summary.voidedTicketsCount} Voided Tickets` : "Zero Ticket Voids"}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      {locale === "am"
                        ? "በካሳ ላይ የተሰረዙ ትዕዛዞችንና የሱፐርቫይዘር ፍቃዶችን ይቆጣጠሩ።"
                        : "Tracks all cashier ticket voids requiring supervisor PIN authorization."}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>
                    Voided Shrinkage Total:
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: summary && summary.voidedAmountETB > 0 ? "var(--danger)" : "var(--success)" }}>
                    {(summary?.voidedAmountETB || 0).toLocaleString()} ETB
                  </div>
                </div>
              </div>

              {summary && summary.voidedTicketsCount > 0 ? (
                <div style={{ padding: "12px", background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontSize: 12.5, color: "var(--text-secondary)", display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <AlertTriangle size={15} style={{ color: "var(--warning)", flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>Audit Alert:</strong> {summary.voidedTicketsCount} orders totaling {(summary.voidedAmountETB || 0).toLocaleString()} ETB were cancelled after kitchen firing. Verify against kitchen waste sheets and manager authorization logs.
                  </div>
                </div>
              ) : (
                <div style={{ padding: "12px", background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", fontSize: 12.5, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 8 }}>
                  <CheckCircle2 size={16} style={{ color: "var(--success)" }} />
                  <span>No ticket voids recorded for current shift. Floor cash and kitchen queue are fully in sync.</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: Detailed Single Shift Inspection (If Tab === "ACTIVE" or shiftId) */}
        {selectedShiftTab !== "ALL" && activeReportView && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Shift Attribution & Identity Banner */}
            <div
              className="card"
              style={{
                padding: "20px 24px",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "var(--radius-md)",
                    background: "var(--accent-subtle)",
                    color: "var(--accent)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Receipt size={22} />
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "var(--text-primary)" }}>
                      {t("shiftNumberLabel")} {activeReportView.shiftNumber}
                    </h2>
                    <span
                      style={{
                        fontSize: 11,
                        padding: "2px 8px",
                        borderRadius: "var(--radius-sm)",
                        fontWeight: 700,
                        background: activeReportView.isLive
                          ? "var(--accent-subtle)"
                          : "var(--success-subtle)",
                        color: activeReportView.isLive ? "var(--accent)" : "var(--success)",
                      }}
                    >
                      {activeReportView.isLive ? t("shiftStatusActive") : t("shiftStatusClosed")}
                    </span>
                    {(activeReportView.isAutoClosed || activeReportView.cashierRole === "Automated System") && (
                      <span
                        style={{
                          fontSize: 11,
                          padding: "2px 8px",
                          borderRadius: "var(--radius-sm)",
                          fontWeight: 700,
                          background: "var(--warning-subtle)",
                          color: "var(--warning)",
                          border: "1px solid var(--warning)",
                        }}
                      >
                        {t("autoClosedBadge")}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 4, display: "flex", flexWrap: "wrap", gap: 14 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <User size={14} style={{ color: "var(--accent)" }} />
                      <span>{t("createdByStaff")}: <strong>{activeReportView.cashierName}</strong> ({activeReportView.cashierRole || "Cashier"})</span>
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <Clock size={14} style={{ color: "var(--accent)" }} />
                      <span>
                        {t("shiftTimeWindow")}: <strong>{formatTime(activeReportView.openedAt)}</strong> <ArrowRight size={11} style={{ display: "inline", verticalAlign: "middle", margin: "0 4px" }} /> <strong>{activeReportView.isLive ? "Now" : formatTime(activeReportView.closedAt)}</strong>
                      </span>
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <Calendar size={14} style={{ color: "var(--accent)" }} />
                      <span>{t("shiftDuration")}: <strong>{formatDuration(activeReportView.durationMinutes)}</strong></span>
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setPrintModalReport(activeReportView)}
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Printer size={14} />
                  <span>{t("printSlip")}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelectedShiftTab("ALL")}
                >
                  Back to Day Overview
                </button>
              </div>
            </div>

            {/* Financial Grid: 3-Columns (Revenue Breakdown, Cost & Profit, Drawer Audit) */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20 }}>
              {/* COLUMN 1: Tender & Stream Breakdown */}
              <div className="card" style={{ padding: "20px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  <CreditCard size={18} style={{ color: "var(--accent)" }} />
                  <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                    {t("totalEtbRevenue")} ({t("tenderBreakdown")})
                  </h3>
                </div>

                <div style={{ fontSize: 26, fontWeight: 800, color: "var(--text-primary)", marginBottom: 16 }}>
                  {activeReportView.totalSalesETB.toLocaleString()} ETB
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--text-secondary)" }}>
                      <Banknote size={15} style={{ color: "var(--success)" }} />
                      <span>{t("cashSales")}</span>
                    </span>
                    <strong style={{ color: "var(--text-primary)" }}>{activeReportView.cashSalesETB.toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--text-secondary)" }}>
                      <Smartphone size={15} style={{ color: "var(--accent)" }} />
                      <span>{t("telebirr")}</span>
                    </span>
                    <strong style={{ color: "var(--text-primary)" }}>{activeReportView.telebirrSalesETB.toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--text-secondary)" }}>
                      <Building2 size={15} style={{ color: "var(--purple)" }} />
                      <span>{t("cbeBirr")}</span>
                    </span>
                    <strong style={{ color: "var(--text-primary)" }}>{(activeReportView.cbeBirrSalesETB || 0).toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--text-secondary)" }}>
                      <CreditCard size={15} style={{ color: "var(--teal)" }} />
                      <span>{t("cardChapa")}</span>
                    </span>
                    <strong style={{ color: "var(--text-primary)" }}>{activeReportView.chapaSalesETB.toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--text-secondary)" }}>
                      <BedDouble size={15} style={{ color: "var(--warning)" }} />
                      <span>{t("roomFolio")}</span>
                    </span>
                    <strong style={{ color: "var(--text-primary)" }}>{(activeReportView.roomChargeSalesETB || 0).toLocaleString()} ETB</strong>
                  </div>
                </div>

                {/* Stream Share */}
                <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Coffee size={14} style={{ color: "var(--accent)" }} />
                    <span>Cafe: {(activeReportView.cafeSalesETB || 0).toLocaleString()} ETB</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <BedDouble size={14} style={{ color: "var(--purple)" }} />
                    <span>Rooms: {(activeReportView.roomSalesETB || 0).toLocaleString()} ETB</span>
                  </span>
                </div>
              </div>

              {/* COLUMN 2: Cost of Goods & Profit Intelligence */}
              <div className="card" style={{ padding: "20px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  <TrendingUp size={18} style={{ color: "var(--success)" }} />
                  <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                    {t("netProfitLabel")} & Cost Audit
                  </h3>
                </div>

                <div style={{ fontSize: 26, fontWeight: 800, color: "var(--success)", marginBottom: 16 }}>
                  {(activeReportView.netProfitETB || 0).toLocaleString()} ETB
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)", marginLeft: 8 }}>
                    ({activeReportView.profitMarginPercent || 0}% margin)
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ color: "var(--text-secondary)" }}>{t("grossProfitLabel")}</span>
                    <strong style={{ color: "var(--text-primary)" }}>{(activeReportView.grossProfitETB || 0).toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ color: "var(--text-secondary)" }}>- {t("cogsCost")}</span>
                    <strong style={{ color: "var(--danger)" }}>{(activeReportView.cogsETB || 0).toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ color: "var(--text-secondary)" }}>- {t("operatingOutflows")} (Petty Cash)</span>
                    <strong style={{ color: "var(--danger)" }}>{activeReportView.pettyCashOutflowsETB.toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ color: "var(--text-secondary)" }}>= {t("totalCostsLabel")}</span>
                    <strong style={{ color: "var(--danger)" }}>{(activeReportView.totalCostETB || 0).toLocaleString()} ETB</strong>
                  </div>

                  {activeReportView.varianceETB < 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, color: "var(--danger)" }}>
                      <span>- Cash Shortage Deduction</span>
                      <strong>{Math.abs(activeReportView.varianceETB)} ETB</strong>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--border)", fontSize: 12, color: "var(--text-muted)" }}>
                  <span>Transactions: <strong>{activeReportView.ordersCount || 0}</strong> tickets</span>
                </div>
              </div>

              {/* COLUMN 3: Cash Drawer Balancing & Audit */}
              <div className="card" style={{ padding: "20px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Banknote size={18} style={{ color: "var(--accent)" }} />
                    <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                      {t("cashCountAudit")}
                    </h3>
                  </div>
                  <InfoTooltip
                    title="Blind Closeout Audit"
                    titleAm="የካዝና ሂሳብ ማጠቃለያ ቀመር"
                    description="Formula: Opening Float + Cash Sales - Petty Cash Outflows = Expected Cash. Cashiers count physical cash without seeing this target to prevent ledger manipulation."
                    descriptionAm="ቀመር፡ መነሻ ካፒታል + የጥሬ ገንዘብ ሽያጭ - የወጡ አነስተኛ ወጪዎች = የሚጠበቅ ጥሬ ገንዘብ። ሰራተኞች ማጭበርበርን ለመከላከል ሳይመለከቱ ጥሬ ገንዘቡን ይቆጥራሉ።"
                    tip="Digital orders (Telebirr/CBE Birr) do not add to physical cash drawer."
                    tipAm="የዲጂታል ክፍያዎች (ቴሌብር/ሲቢኢ) በቀጥታ ባንክ እንጂ በካዝና ውስጥ አይገቡም።"
                    side="left"
                  />
                </div>

                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 800,
                    marginBottom: 16,
                    color:
                      activeReportView.varianceETB === 0
                        ? "var(--success)"
                        : activeReportView.varianceETB < 0
                        ? "var(--danger)"
                        : "var(--warning)",
                  }}
                >
                  {activeReportView.varianceETB === 0
                    ? t("balancedDrawer")
                    : activeReportView.varianceETB > 0
                    ? `+${activeReportView.varianceETB} ETB (${t("cashOverage")})`
                    : `${activeReportView.varianceETB} ETB (${t("cashShortage")})`}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ color: "var(--text-secondary)" }}>{t("openingFloatLabel")}</span>
                    <strong style={{ color: "var(--text-primary)" }}>{activeReportView.openingFloatETB.toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ color: "var(--text-secondary)" }}>+ {t("cashSales")}</span>
                    <strong style={{ color: "var(--text-primary)" }}>{activeReportView.cashSalesETB.toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ color: "var(--text-secondary)" }}>- {t("pettyCashOutflows")}</span>
                    <strong style={{ color: "var(--danger)" }}>{activeReportView.pettyCashOutflowsETB.toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 8 }}>
                    <span style={{ color: "var(--text-secondary)" }}>= {t("expectedCashLabel")}</span>
                    <strong style={{ color: "var(--text-primary)" }}>{activeReportView.expectedCashETB.toLocaleString()} ETB</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
                    <span style={{ color: "var(--text-secondary)" }}>{t("countedCashLabel")}</span>
                    <strong style={{ color: "var(--text-primary)" }}>{activeReportView.actualCashCountedETB.toLocaleString()} ETB</strong>
                  </div>
                </div>

                {activeReportView.notes && (
                  <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 4 }}>
                      Notes / Handover:
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--text-secondary)", fontStyle: "italic" }}>
                      "{activeReportView.notes}"
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {/* Printable 80mm Thermal Receipt Slip Modal */}
      {printModalReport && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.75)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            className="card"
            style={{
              width: "100%",
              maxWidth: 440,
              maxHeight: "90vh",
              overflowY: "auto",
              background: "var(--bg-card)",
              borderRadius: "var(--radius-lg)",
              padding: "24px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.5)",
              border: "1px solid var(--border)",
            }}
          >
            {/* Modal Header Controls */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                {t("printReceiptSlip")}
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn btn-primary btn-sm"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Printer size={14} />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintModalReport(null)}
                  className="btn btn-secondary btn-sm"
                  style={{ padding: "4px 8px" }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* 80mm Thermal Paper Preview Box */}
            <div
              id="printable-z-report-slip"
              style={{
                background: "#ffffff",
                color: "#000000",
                fontFamily: "monospace",
                padding: "24px 20px",
                borderRadius: 4,
                boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                fontSize: 12,
                lineHeight: 1.4,
              }}
            >
              <div style={{ textAlign: "center", marginBottom: 14 }}>
                <div style={{ fontSize: 16, fontWeight: 900, textTransform: "uppercase" }}>{orgName}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>================================</div>
                <div style={{ fontSize: 13, fontWeight: 800, margin: "4px 0" }}>
                  {printModalReport.isConsolidatedDay ? "DAILY CONSOLIDATED Z-REPORT" : `SHIFT Z-REPORT #${printModalReport.shiftNumber}`}
                </div>
                {(printModalReport.isAutoClosed || printModalReport.cashierRole === "Automated System") && (
                  <div style={{ fontSize: 10, fontWeight: 900, background: "#000", color: "#fff", padding: "2px 4px", margin: "4px 0" }}>
                    *** AUTO-CLOSED BY SYSTEM (+40M GRACE) ***
                  </div>
                )}
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>================================</div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span>DATE:</span>
                <strong>{printModalReport.dateStr || selectedDate}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span>ATTENDANT:</span>
                <strong>{printModalReport.cashierName || "Consolidated"}</strong>
              </div>
              {printModalReport.openedAt && (
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span>TIME WINDOW:</span>
                  <strong>{formatTime(printModalReport.openedAt)} - {formatTime(printModalReport.closedAt)}</strong>
                </div>
              )}
              {printModalReport.durationMinutes && (
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span>DURATION:</span>
                  <strong>{formatDuration(printModalReport.durationMinutes)}</strong>
                </div>
              )}

              <div style={{ borderTop: "1px dashed #000", margin: "10px 0" }} />

              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>SALES BY TENDER</div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>CASH SALES:</span>
                <strong>{(printModalReport.cashSalesETB || 0).toLocaleString()} ETB</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>TELEBIRR:</span>
                <strong>{(printModalReport.telebirrSalesETB || 0).toLocaleString()} ETB</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>CBE BIRR:</span>
                <strong>{(printModalReport.cbeBirrSalesETB || 0).toLocaleString()} ETB</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>CARD / CHAPA:</span>
                <strong>{(printModalReport.chapaSalesETB || 0).toLocaleString()} ETB</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>ROOM CHARGE:</span>
                <strong>{(printModalReport.roomChargeSalesETB || 0).toLocaleString()} ETB</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 900, marginTop: 4, borderTop: "1px solid #000", paddingTop: 4 }}>
                <span>GROSS REVENUE:</span>
                <span>{(printModalReport.totalSalesETB || printModalReport.totalSales || 0).toLocaleString()} ETB</span>
              </div>

              <div style={{ borderTop: "1px dashed #000", margin: "10px 0" }} />

              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>COST & PROFIT</div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>EST. COGS:</span>
                <span>{(printModalReport.cogsETB || printModalReport.cogs || 0).toLocaleString()} ETB</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>PETTY CASH OUTFLOW:</span>
                <span>{(printModalReport.pettyCashOutflowsETB || printModalReport.pettyCash || 0).toLocaleString()} ETB</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>TOTAL EXPENSES:</span>
                <span>{(printModalReport.totalCostETB || printModalReport.totalCost || 0).toLocaleString()} ETB</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 900, marginTop: 4, borderTop: "1px solid #000", paddingTop: 4 }}>
                <span>NET SHIFT PROFIT:</span>
                <span>{(printModalReport.netProfitETB || printModalReport.netProfit || 0).toLocaleString()} ETB</span>
              </div>

              <div style={{ borderTop: "1px dashed #000", margin: "10px 0" }} />

              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>DRAWER BALANCING</div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>OPENING FLOAT:</span>
                <span>{(printModalReport.openingFloatETB || 0).toLocaleString()} ETB</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>EXPECTED CASH:</span>
                <span>{(printModalReport.expectedCashETB || 0).toLocaleString()} ETB</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                <span>ACTUAL COUNTED:</span>
                <span>{(printModalReport.actualCashCountedETB || 0).toLocaleString()} ETB</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 900, marginTop: 4, borderTop: "1px solid #000", paddingTop: 4 }}>
                <span>VARIANCE (OVER/SHORT):</span>
                <span>
                  {printModalReport.varianceETB === 0
                    ? "0 ETB (EXACT)"
                    : printModalReport.varianceETB > 0
                    ? `+${printModalReport.varianceETB} ETB (OVER)`
                    : `${printModalReport.varianceETB} ETB (SHORT)`}
                </span>
              </div>
              {printModalReport.retainedFloatETB !== undefined && (
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                  <span>NEXT SHIFT FLOAT:</span>
                  <strong>{(printModalReport.retainedFloatETB || printModalReport.openingFloatETB || 0).toLocaleString()} ETB</strong>
                </div>
              )}
              {printModalReport.safeDropETB !== undefined && (
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 2 }}>
                  <span>SAFE DEPOSIT DROP:</span>
                  <strong>{(printModalReport.safeDropETB || 0).toLocaleString()} ETB</strong>
                </div>
              )}

              <div style={{ borderTop: "1px dashed #000", margin: "14px 0" }} />

              <div style={{ marginTop: 24, display: "flex", justifyContent: "space-between", fontSize: 10 }}>
                <div style={{ borderTop: "1px solid #000", width: "45%", textAlign: "center", paddingTop: 4 }}>
                  Cashier Sign
                </div>
                <div style={{ borderTop: "1px solid #000", width: "45%", textAlign: "center", paddingTop: 4 }}>
                  Manager Sign
                </div>
              </div>

              <div style={{ textAlign: "center", fontSize: 10, color: "var(--text-muted)", marginTop: 16 }}>
                *** END OF Z-REPORT AUDIT ***
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Open Shift Modal (Shifts do NOT auto-open!) */}
      {showOpenShiftModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: 440 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Unlock size={18} style={{ color: "var(--accent)" }} />
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
                  {t("openShiftModalTitle")}
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowOpenShiftModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 18, lineHeight: 1.5 }}>
              {t("openShiftDesc")}
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="form-group">
                <label className="form-label" style={{ fontSize: 12 }}>
                  {locale === "am" ? "የገንዘብ ተቀባይ ስም" : "Cashier Name"}
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={openCashierName}
                  onChange={(e) => setOpenCashierName(e.target.value)}
                  placeholder={locale === "am" ? "ስም ያስገቡ..." : "Enter cashier name..."}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontSize: 12 }}>
                  {t("startingFloatETB")}
                </label>
                <input
                  type="number"
                  className="form-input"
                  value={openFloat}
                  onChange={(e) => setOpenFloat(e.target.value)}
                  placeholder="500"
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontSize: 12 }}>
                  {locale === "am" ? "ማስታወሻ (አማራጭ)" : "Notes (Optional)"}
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={openNotes}
                  onChange={(e) => setOpenNotes(e.target.value)}
                  placeholder={locale === "am" ? "ማስታወሻ..." : "e.g. Morning opening till"}
                />
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowOpenShiftModal(false)}
                disabled={openShiftLoading}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={openShiftLoading || !openCashierName.trim()}
                onClick={async () => {
                  if (!orgId) return;
                  try {
                    setOpenShiftLoading(true);
                    const res = await fetch("/api/cash/z-report", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "OPEN",
                        organizationId: orgId,
                        cashierName: openCashierName.trim(),
                        openingFloatETB: parseFloat(openFloat) || 0,
                        notes: openNotes,
                      }),
                    });
                    if (!res.ok) throw new Error("Failed to open shift");
                    setShowOpenShiftModal(false);
                    await fetchZReportData(selectedDate);
                  } catch (err: any) {
                    alert(err.message || "Failed to open shift");
                  } finally {
                    setOpenShiftLoading(false);
                  }
                }}
              >
                {openShiftLoading ? (
                  <RefreshCw size={13} className="spin" />
                ) : (
                  <Unlock size={13} />
                )}
                &nbsp;{t("startShiftAction")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Supervisor Manager PIN Verification Modal */}
      <ManagerPinModal
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
        onSuccess={() => {
          setShowPinModal(false);
          setIsLocked(false);
        }}
        expectedPin={(tenant?.org?.branding as any)?.managerPin || "1234"}
      />
    </>
  );
}
