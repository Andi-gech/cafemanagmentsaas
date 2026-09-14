"use client";

import { useState, useEffect, useMemo } from "react";
import { useTenant } from "@/components/tenant-provider";
import { useLanguage } from "@/lib/i18n";
import Header from "@/components/header";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  Clock,
  Scale,
  CreditCard,
  Smartphone,
  Banknote,
  DoorClosed,
  UtensilsCrossed,
  RefreshCw,
  Sparkles,
  ArrowUpRight,
  PieChart,
  ShoppingBag,
  ShieldCheck,
  AlertTriangle,
  BedDouble,
  Coffee,
  Download,
  Printer,
} from "lucide-react";
import Link from "next/link";
import { MetricCardSkeleton } from "@/components/skeletons";
import {
  OwnerAnalyticsReport,
  AnalyticsTimeframe,
  RevenueTrendPoint,
  HourlyDistributionPoint,
} from "@/lib/features/analytics";
import { formatEthiopianTime } from "@/lib/time";

export default function OwnerAnalyticsPage() {
  const { t, locale } = useLanguage();
  const tenant = useTenant();
  const org = tenant?.org;
  const orgId = org?.id || "";
  const orgSlug = org?.slug || "";
  const hasRooms = tenant?.planCapabilities?.hasRooms === true;

  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>("7d");
  const [data, setData] = useState<OwnerAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeHoverPoint, setActiveHoverPoint] = useState<RevenueTrendPoint | null>(null);
  const [activeHoverHour, setActiveHoverHour] = useState<HourlyDistributionPoint | null>(null);
  const [revenueViewType, setRevenueViewType] = useState<"ALL" | "CAFE" | "ROOMS">("ALL");

  const fetchAnalytics = async () => {
    if (!orgId) return;
    try {
      setLoading(true);
      const res = await fetch(
        `/api/analytics?organizationId=${encodeURIComponent(orgId)}&timeframe=${timeframe}`,
        { headers: { "x-organization-id": orgId } }
      );
      if (res.ok) {
        const json = await res.json();
        setData(json.analytics || null);
      }
    } catch (err) {
      console.error("Failed to load analytics", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [orgId, timeframe]);

  const handleExportCsv = () => {
    if (!data?.revenueTrend || data.revenueTrend.length === 0) return;
    const headers = "Date,Revenue ETB,Cafe Dine-In ETB,Room Service ETB,Orders Count\n";
    const rows = data.revenueTrend
      .map(
        (r) =>
          `${r.dateStr},${r.revenueETB},${r.cafeETB ?? r.dineInETB ?? 0},${r.roomETB ?? r.roomServiceETB ?? 0},${r.ordersCount ?? 0}`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `cafeos-revenue-${timeframe}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Compute SVG Coordinates for Smooth Revenue Area Spline
  const chartData = useMemo(() => {
    if (!data || !data.revenueTrend || data.revenueTrend.length === 0) return null;

    const points = data.revenueTrend;
    const values = points.map((p) => {
      if (revenueViewType === "ROOMS") return p.roomETB !== undefined ? p.roomETB : (p.roomServiceETB + (p.roomAccommodationETB || 0));
      if (revenueViewType === "CAFE") return p.cafeETB !== undefined ? p.cafeETB : p.dineInETB;
      return p.revenueETB;
    });

    const maxVal = Math.max(...values, 100);
    const minVal = 0;
    const range = maxVal - minVal;

    const width = 800;
    const height = 240;
    const padX = 40;
    const padY = 30;
    const chartW = width - padX * 2;
    const chartH = height - padY * 2;

    const stepX = chartW / Math.max(points.length - 1, 1);

    const coords = points.map((p, idx) => {
      const val =
        revenueViewType === "ROOMS"
          ? (p.roomETB !== undefined ? p.roomETB : (p.roomServiceETB + (p.roomAccommodationETB || 0)))
          : revenueViewType === "CAFE"
          ? (p.cafeETB !== undefined ? p.cafeETB : p.dineInETB)
          : p.revenueETB;
      const x = padX + idx * stepX;
      const y = height - padY - (val / range) * chartH;
      return { x, y, point: p, val };
    });

    // Build SVG Path (Area and Line)
    let linePath = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const cx1 = (prev.x + curr.x) / 2;
      const cy1 = prev.y;
      const cx2 = (prev.x + curr.x) / 2;
      const cy2 = curr.y;
      linePath += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${curr.x} ${curr.y}`;
    }

    const first = coords[0];
    const last = coords[coords.length - 1];
    const areaPath = `${linePath} L ${last.x} ${height - padY} L ${first.x} ${height - padY} Z`;

    return {
      width,
      height,
      coords,
      linePath,
      areaPath,
      maxVal,
      padX,
      padY,
    };
  }, [data, revenueViewType]);

  // Compute Max for Hourly Histogram
  const maxHourRevenue = useMemo(() => {
    if (!data?.hourlyDistribution) return 100;
    return Math.max(...data.hourlyDistribution.map((h) => h.revenueETB), 100);
  }, [data]);

  // Compute Max for Meat Double Bar Chart
  const maxMeatIntake = useMemo(() => {
    if (!data?.meatYieldHistory) return 10;
    return Math.max(...data.meatYieldHistory.map((m) => Math.max(m.intakeKg, m.soldKg + m.remainingKg)), 10);
  }, [data]);

  const kpis = data?.kpis;

  return (
    <>
      <Header
        title={locale === "am" ? "የስራ አስኪያጅ ትንታኔ እና ሪፖርቶች" : "Visual Business Analytics"}
        subtitle={
          locale === "am"
            ? "የገቢ አዝማሚያዎች፣ የካፌና የሆቴል ገቢ ስርጭት፣ ተወዳጅ ምግቦች እና የስራ መጣበቂያ ሰዓታት።"
            : "Executive performance charts, revenue trajectory, peak hours, and multi-stream audits"
        }
      />

      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "16px 24px 60px" }}>
        {/* Top Control Bar: Timeframe pills and sync */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 20,
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 6, background: "var(--bg-elevated)", padding: 4, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)" }}>
            <button
              type="button"
              onClick={() => setTimeframe("today")}
              style={{
                padding: "6px 14px",
                borderRadius: "var(--radius-sm)",
                border: "none",
                background: timeframe === "today" ? "var(--accent)" : "transparent",
                color: timeframe === "today" ? "#fff" : "var(--text-secondary)",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                transition: "var(--transition)",
              }}
            >
              {t("timeframeToday")}
            </button>
            <button
              type="button"
              onClick={() => setTimeframe("7d")}
              style={{
                padding: "6px 14px",
                borderRadius: "var(--radius-sm)",
                border: "none",
                background: timeframe === "7d" ? "var(--accent)" : "transparent",
                color: timeframe === "7d" ? "#fff" : "var(--text-secondary)",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                transition: "var(--transition)",
              }}
            >
              {t("timeframe7d")}
            </button>
            <button
              type="button"
              onClick={() => setTimeframe("30d")}
              style={{
                padding: "6px 14px",
                borderRadius: "var(--radius-sm)",
                border: "none",
                background: timeframe === "30d" ? "var(--accent)" : "transparent",
                color: timeframe === "30d" ? "#fff" : "var(--text-secondary)",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                transition: "var(--transition)",
              }}
            >
              {t("timeframe30d")}
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportCsv}
              title="Export CSV Report"
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
            >
              <Download size={13} />
              <span>{locale === "am" ? "CSV ላክ" : "Export CSV"}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                if (typeof window !== "undefined") window.print();
              }}
              title="Print Summary"
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
            >
              <Printer size={13} />
              <span>{locale === "am" ? "አትም" : "Print"}</span>
            </button>
            <span style={{ fontSize: 12, color: "var(--text-muted)", marginLeft: 4 }}>
              {locale === "am" ? "የተዘመነው፣ " : "Updated "}{data ? formatEthiopianTime(data.generatedAt, locale) : (locale === "am" ? "አሁን" : "Just now")}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={fetchAnalytics}
              title="Refresh Analytics"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Executive Metric Cards with Distinct Revenue Streams */}
        {loading && !kpis ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 16,
              marginBottom: 20,
            }}
          >
            <MetricCardSkeleton borderLeft="var(--accent)" />
            <MetricCardSkeleton borderLeft="#10b981" />
            <MetricCardSkeleton borderLeft="#8b5cf6" />
            <MetricCardSkeleton borderLeft="#06b6d4" />
          </div>
        ) : kpis ? (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: 16,
                marginBottom: 20,
              }}
            >
              {/* KPI 1: Gross Revenue */}
              <div
                className="card"
                style={{
                  padding: "20px",
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
                    {locale === "am" ? "ጠቅላላ አጠቃላይ ገቢ" : "Total Gross Revenue"}
                  </span>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 3,
                      fontSize: 11.5,
                      fontWeight: 700,
                      padding: "2px 7px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--success-subtle)",
                      color: "var(--success)",
                    }}
                  >
                    <TrendingUp size={12} />
                    <span>+{kpis.growthRatePercent}%</span>
                  </span>
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--text-primary)", letterSpacing: "-0.02em" }}>
                  {kpis.grossRevenueETB.toLocaleString()} <span style={{ fontSize: 16, fontWeight: 600, color: "var(--accent)" }}>ETB</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 6, display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Coffee size={12} style={{ color: "var(--accent)" }} />
                    {locale === "am" ? "ካፌ" : "Cafe"}: {kpis.cafeRevenueETB.toLocaleString()} ETB
                  </span>
                  {hasRooms && (
                    <>
                      <span>•</span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <BedDouble size={12} style={{ color: "var(--purple)" }} />
                        {locale === "am" ? "ክፍሎች" : "Rooms"}: {kpis.roomRevenueETB.toLocaleString()} ETB
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* KPI 2: Cafe Sales Stream */}
              <div
                className="card"
                style={{
                  padding: "20px",
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                    <Coffee size={15} style={{ color: "var(--accent)" }} />
                    <span>{locale === "am" ? "ካፌ እና ሬስቶራንት" : "Café & Restaurant"}</span>
                  </span>
                  <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: "var(--radius-sm)", background: "var(--accent-subtle)", color: "var(--accent)", fontWeight: 700 }}>
                    {kpis.cafeSharePercent}% {locale === "am" ? "ድርሻ" : "Share"}
                  </span>
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--accent)", letterSpacing: "-0.02em" }}>
                  {kpis.cafeRevenueETB.toLocaleString()} <span style={{ fontSize: 16, fontWeight: 600, color: "var(--text-muted)" }}>ETB</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 6 }}>
                  {kpis.cafeOrdersCount} {locale === "am" ? "የትዕዛዞች ብዛት • አማካኝ፡" : "dining & counter orders • Avg:"} {kpis.cafeOrdersCount > 0 ? Math.round(kpis.cafeRevenueETB / kpis.cafeOrdersCount) : 0} ETB
                </div>
              </div>

              {/* KPI 3: Hotel Rooms Stream OR Dining Order Ticket */}
              {hasRooms ? (
                <div
                  className="card"
                  style={{
                    padding: "20px",
                    background: "var(--bg-card)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-md)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                      <BedDouble size={15} style={{ color: "var(--purple)" }} />
                      <span>{locale === "am" ? "የሆቴል ክፍሎች እና አዳር" : "Hotel Rooms & Lodging"}</span>
                    </span>
                    <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: "var(--radius-sm)", background: "var(--purple-subtle)", color: "var(--purple)", fontWeight: 700 }}>
                      {kpis.roomSharePercent}% {locale === "am" ? "ድርሻ" : "Share"}
                    </span>
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "var(--purple)", letterSpacing: "-0.02em" }}>
                    {kpis.roomRevenueETB.toLocaleString()} <span style={{ fontSize: 16, fontWeight: 600, color: "var(--text-muted)" }}>ETB</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 6 }}>
                    {locale === "am" ? "አዳር፡" : "Stays:"} {kpis.roomAccommodationRevenueETB.toLocaleString()} ETB • {locale === "am" ? "ክፍል ሰርቪስ፡" : "Room Service:"} {kpis.roomServiceRevenueETB.toLocaleString()} ETB
                  </div>
                </div>
              ) : (
                <div
                  className="card"
                  style={{
                    padding: "20px",
                    background: "var(--bg-card)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-md)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                      <ShoppingBag size={15} style={{ color: "var(--accent)" }} />
                      <span>{locale === "am" ? "አማካኝ የትዕዛዝ ዋጋ" : "Average Ticket Size"}</span>
                    </span>
                    <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: "var(--radius-sm)", background: "var(--accent-subtle)", color: "var(--accent)", fontWeight: 700 }}>
                      {locale === "am" ? "ካፌ" : "Café"}
                    </span>
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "var(--accent)", letterSpacing: "-0.02em" }}>
                    {kpis.cafeOrdersCount > 0 ? Math.round(kpis.cafeRevenueETB / kpis.cafeOrdersCount).toLocaleString() : 0} <span style={{ fontSize: 16, fontWeight: 600, color: "var(--text-muted)" }}>ETB</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 6 }}>
                    {locale === "am" ? "በአጠቃላይ " : "Total "} {kpis.cafeOrdersCount} {locale === "am" ? "የተስተናገዱ ትዕዛዞች" : "completed dining orders"}
                  </div>
                </div>
              )}

              {/* KPI 4: Digital Audited vs Cash */}
              <div
                className="card"
                style={{
                  padding: "20px",
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
                    {locale === "am" ? "የዲጂታል ክፍያ ድርሻ" : "Audited Digital Share"}
                  </span>
                  <Smartphone size={16} style={{ color: "var(--teal)" }} />
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--teal)", letterSpacing: "-0.02em" }}>
                  {kpis.digitalPaymentSharePercent}% <span style={{ fontSize: 14, fontWeight: 500, color: "var(--text-muted)" }}>{locale === "am" ? "ዲጂታል" : "Digital"}</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 6 }}>
                  {locale === "am" ? "ቴሌብር፣ ንግድ ባንክ እና ፎሊዮ • ጥሬ ገንዘብ፡" : "Telebirr, CBE & Room Folios • Physical Cash:"} {kpis.cashSharePercent}%
                </div>
              </div>
            </div>
          </>
        ) : null}

        {/* Row 1: Primary Revenue Trend Spline Graph */}
        <div className="card" style={{ padding: 22, marginBottom: 24, border: "1px solid var(--border)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                {locale === "am" ? "የገቢ እድገት እና አፈፃፀም ሂደት" : "Revenue Performance & Growth Trajectory"}
              </h3>
            </div>

            {/* Segment Toggle */}
            <div style={{ display: "flex", gap: 6, background: "var(--bg-elevated)", padding: 3, borderRadius: "var(--radius-sm)" }}>
              <button
                type="button"
                onClick={() => setRevenueViewType("ALL")}
                style={{
                  padding: "4px 10px",
                  borderRadius: "var(--radius-sm)",
                  border: "none",
                  background: revenueViewType === "ALL" ? "var(--accent)" : "transparent",
                  color: revenueViewType === "ALL" ? "#fff" : "var(--text-secondary)",
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {locale === "am" ? "ጠቅላላ ገቢ" : "Total Gross"}
              </button>
              <button
                type="button"
                onClick={() => setRevenueViewType("CAFE")}
                style={{
                  padding: "4px 10px",
                  borderRadius: "var(--radius-sm)",
                  border: "none",
                  background: revenueViewType === "CAFE" ? "var(--accent)" : "transparent",
                  color: revenueViewType === "CAFE" ? "#fff" : "var(--text-secondary)",
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <Coffee size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 5 }} />
                <span>{locale === "am" ? "የካፌ ብቻ" : "Cafe Dining Only"}</span>
              </button>
              {hasRooms && (
                <button
                  type="button"
                  onClick={() => setRevenueViewType("ROOMS")}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "var(--radius-sm)",
                    border: "none",
                    background: revenueViewType === "ROOMS" ? "var(--accent)" : "transparent",
                    color: revenueViewType === "ROOMS" ? "#fff" : "var(--text-secondary)",
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <BedDouble size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 5 }} />
                  <span>{locale === "am" ? "የሆቴል ክፍሎች ብቻ" : "Hotel Lodging & Rooms"}</span>
                </button>
              )}
            </div>
          </div>

          {/* SVG Line / Area Graph */}
          {chartData ? (
            <div style={{ position: "relative", width: "100%", overflowX: "auto" }}>
              <svg
                viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                style={{ width: "100%", minWidth: 600, height: 260, display: "block" }}
              >
                <defs>
                  <linearGradient id="revenueGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal Guide Lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                  const y = chartData.height - chartData.padY - ratio * (chartData.height - chartData.padY * 2);
                  const amount = Math.round(chartData.maxVal * ratio);
                  return (
                    <g key={i}>
                      <line
                        x1={chartData.padX}
                        y1={y}
                        x2={chartData.width - chartData.padX}
                        y2={y}
                        stroke="var(--border-subtle)"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={chartData.padX - 8}
                        y={y + 4}
                        fill="var(--text-muted)"
                        fontSize="10"
                        textAnchor="end"
                      >
                        {amount >= 1000 ? `${(amount / 1000).toFixed(1)}k` : amount}
                      </text>
                    </g>
                  );
                })}

                {/* Shaded Area */}
                <path d={chartData.areaPath} fill="url(#revenueGrad)" />

                {/* Main Stroke Line */}
                <path
                  d={chartData.linePath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Points and Hover Triggers */}
                {chartData.coords.map((c, idx) => {
                  const isHovered = activeHoverPoint?.dateStr === c.point.dateStr;
                  return (
                    <g
                      key={idx}
                      onMouseEnter={() => setActiveHoverPoint(c.point)}
                      onMouseLeave={() => setActiveHoverPoint(null)}
                      onTouchStart={() => setActiveHoverPoint(c.point)}
                      style={{ cursor: "pointer" }}
                    >
                      {/* Active indicator ring */}
                      {isHovered && (
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r="10"
                          fill="var(--accent)"
                          fillOpacity="0.25"
                        />
                      )}
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={isHovered ? "6" : "4.5"}
                        fill="var(--bg-card)"
                        stroke="var(--accent)"
                        strokeWidth="2.5"
                        style={{ transition: "all 0.15s ease" }}
                      />
                      {/* X-Axis date label */}
                      <text
                        x={c.x}
                        y={chartData.height - 8}
                        fill={isHovered ? "var(--accent)" : "var(--text-muted)"}
                        fontSize="10.5"
                        fontWeight={isHovered ? 700 : 500}
                        textAnchor="middle"
                      >
                        {c.point.label.split(",")[0]}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Tooltip Overlay */}
              {activeHoverPoint && (
                <div
                  style={{
                    position: "absolute",
                    top: 10,
                    right: 20,
                    background: "var(--bg-card)",
                    border: "1px solid var(--accent)",
                    padding: "10px 14px",
                    borderRadius: "var(--radius-md)",
                    boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
                    pointerEvents: "none",
                  }}
                >
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 4 }}>
                    {activeHoverPoint.label}
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "var(--accent)" }}>
                    {activeHoverPoint.revenueETB.toLocaleString()} ETB
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 4 }}>
                    {activeHoverPoint.ordersCount} {locale === "am" ? "ትዕዛዞች" : "tickets"} • {locale === "am" ? "ካፌ" : "Cafe"}: {((activeHoverPoint as any).cafeETB ?? activeHoverPoint.dineInETB).toLocaleString()} ETB • {locale === "am" ? "ክፍሎች" : "Rooms"}: {((activeHoverPoint as any).roomETB ?? activeHoverPoint.roomServiceETB).toLocaleString()} ETB
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "60px 0", color: "var(--text-muted)" }}>
              {locale === "am" ? "የገቢ ገበታ በመጫን ላይ..." : "Loading revenue chart..."}
            </div>
          )}
        </div>

        {/* Row 2: 2-Column Grid (Peak Operating Hours & Tender Distribution) */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
          {/* Peak Operating Hours Histogram */}
          <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {locale === "am" ? "የከፍተኛ ስራ (ረሽ) ሰዓታት" : "Peak Operating Rush Hours"}
                </h3>
              </div>
              <Clock size={18} style={{ color: "var(--accent)" }} />
            </div>

            {/* 24-Hour Column Chart */}
            <div style={{ display: "flex", alignItems: "flex-end", height: 180, gap: 6, paddingTop: 20 }}>
              {data?.hourlyDistribution.map((h) => {
                const heightPercent = h.revenueETB > 0 ? Math.max(8, Math.round((h.revenueETB / maxHourRevenue) * 100)) : 0;
                const isRush = maxHourRevenue > 0 && h.revenueETB > 0 && h.revenueETB >= maxHourRevenue * 0.7;
                const isHovered = activeHoverHour?.hour === h.hour;

                return (
                  <div
                    key={h.hour}
                    style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end" }}
                    onMouseEnter={() => setActiveHoverHour(h)}
                    onMouseLeave={() => setActiveHoverHour(null)}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: heightPercent > 0 ? `${heightPercent}%` : "2px",
                        borderRadius: heightPercent > 0 ? "4px 4px 0 0" : "1px",
                        background: isHovered
                          ? "#ffffff"
                          : isRush
                          ? "var(--accent)"
                          : heightPercent > 0
                          ? "rgba(99, 102, 241, 0.35)"
                          : "var(--border)",
                        transition: "all 0.15s ease",
                        cursor: "pointer",
                      }}
                    />
                    <span style={{ fontSize: 9.5, color: isHovered ? "var(--accent)" : "var(--text-muted)", marginTop: 6 }}>
                      {h.hour % 3 === 0 ? `${h.hour}h` : ""}
                    </span>
                  </div>
                );
              })}
            </div>

            {activeHoverHour && (
              <div style={{ marginTop: 12, padding: "8px 12px", background: "var(--bg-elevated)", borderRadius: "var(--radius-sm)", fontSize: 12, display: "flex", justifyContent: "space-between" }}>
                <span>{locale === "am" ? `ሰዓት ${activeHoverHour.label}፡` : `Hour ${activeHoverHour.label}:`}</span>
                <strong style={{ color: "var(--accent)" }}>
                  {activeHoverHour.revenueETB.toLocaleString()} ETB ({activeHoverHour.ordersCount} {locale === "am" ? "ትዕዛዞች" : "tickets"})
                </strong>
              </div>
            )}
          </div>

          {/* Payment Method / Tender Share Donut */}
          <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {locale === "am" ? "የክፍያ ዘዴዎች እና ስርጭት" : "Payment Method & Tender Mix"}
                </h3>
              </div>
              <PieChart size={18} style={{ color: "var(--teal)" }} />
            </div>

            {/* Segmented Distribution Bars & Legend */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {!data?.paymentMethods || data.paymentMethods.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)", fontSize: 13 }}>
                  {locale === "am" ? "በዚህ ጊዜ ውስጥ ምንም የክፍያ መረጃ አልተገኘም።" : "No payment records found for this timeframe."}
                </div>
              ) : (
                data.paymentMethods.map((pm) => {
                  const getPaymentLabel = (item: { method: string; label: string }) => {
                    if (locale !== "am") return item.label;
                    switch (item.method) {
                      case "CASH":
                        return "ጥሬ ገንዘብ (Cash)";
                      case "TELEBIRR":
                        return "ቴሌብር (Telebirr)";
                      case "CBE_BIRR":
                        return "ሲቢኢ ብር (CBE Birr)";
                      case "BOLE_POS":
                        return "ባንክ ፖስ ካርድ (POS)";
                      case "ROOM_FOLIO":
                        return "የክፍል ፎሊዮ (Room Folio)";
                      case "CHAPA":
                        return "ቻፓ (Chapa)";
                      default:
                        return item.label;
                    }
                  };

                  return (
                    <div key={pm.method}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div style={{ width: 10, height: 10, borderRadius: "50%", background: pm.color }} />
                          <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{getPaymentLabel(pm)}</span>
                        </div>
                        <div style={{ display: "flex", gap: 10 }}>
                          <span style={{ color: "var(--text-muted)" }}>{pm.percent}%</span>
                          <strong style={{ color: "var(--text-primary)" }}>{pm.amountETB.toLocaleString()} ETB</strong>
                        </div>
                      </div>
                      {/* Progress bar */}
                      <div style={{ width: "100%", height: 7, borderRadius: 4, background: "var(--bg-elevated)", overflow: "hidden" }}>
                        <div
                          style={{
                            width: `${pm.percent}%`,
                            height: "100%",
                            background: pm.color,
                            borderRadius: 4,
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Row 3: 2-Column Grid (Raw Meat Yield & Top Dishes) */}
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 20 }}>
          {/* Executive Inventory Spoilage, Damage & Loss Audit */}
          <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {locale === "am" ? "የዕቃዎች ብልሽት፣ ጉዳትና ኪሳራ ኦዲት" : "Inventory Spoilage & Damaged Stock Audit"}
                </h3>
              </div>
              <Scale size={18} style={{ color: "var(--danger)" }} />
            </div>

            {/* Top metrics pill */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
              <div style={{ padding: "10px 14px", borderRadius: "var(--radius-sm)", background: "var(--bg-elevated)", border: "1px solid var(--border)" }}>
                <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase" }}>
                  {locale === "am" ? "የተመዘገበ የብልሽት ወጪ" : "Declared Damaged Cost"}
                </div>
                <strong style={{ fontSize: 16, color: "var(--text-primary)" }}>
                  {(data?.inventorySummary?.totalDamagedCostETB || 0).toLocaleString()} ETB
                </strong>
              </div>
              <div style={{ padding: "10px 14px", borderRadius: "var(--radius-sm)", background: "var(--bg-elevated)", border: "1px solid var(--border)" }}>
                <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase" }}>
                  {locale === "am" ? "የተዘጉ የፈረቃ ቀናት" : "Closing Days Signed Off"}
                </div>
                <strong style={{ fontSize: 16, color: "var(--text-primary)" }}>
                  {data?.inventorySummary?.closingsCount || 0} {locale === "am" ? "ፈረቃዎች ተረጋግጠዋል" : "shifts verified"}
                </strong>
              </div>
            </div>

            {/* Waste Reason Breakdown */}
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", marginBottom: 8, textTransform: "uppercase" }}>
                {locale === "am" ? "ዋና ዋና ምክንያቶችና ክፍፍል" : "Root Causes & Reason Breakdown"}
              </div>

              {!data?.inventorySummary?.reasonBreakdown || data.inventorySummary.reasonBreakdown.filter(r => r.costETB > 0).length === 0 ? (
                <div style={{ textAlign: "center", padding: "18px 0", color: "var(--text-muted)", fontSize: 12.5 }}>
                  {locale === "am" ? "በዚህ ጊዜ ውስጥ የተመዘገበ ብልሽት ወይም ጉዳት የለም።" : "Zero declared damage or spoilage incidents in this timeframe."}
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {data.inventorySummary.reasonBreakdown.filter(r => r.costETB > 0).map((rb) => {
                    const getReasonLabel = (reason: string) => {
                      if (locale !== "am") {
                        const labelMap: Record<string, string> = {
                          EXPIRED_SPOILED: "Expired / Spoiled",
                          POWER_OUTAGE: "Cold Storage Power Outage",
                          COOKING_ERROR: "Kitchen Burn / Prep Error",
                          DROPPED_BROKEN: "Spilled / Dropped by Staff",
                          SUPPLIER_DEFECT: "Defective on Delivery",
                          OTHER: "Other Incidents",
                        };
                        return labelMap[reason] || reason;
                      }
                      const labelMapAm: Record<string, string> = {
                        EXPIRED_SPOILED: "ጊዜው ያለፈበት / የተበላሸ",
                        POWER_OUTAGE: "የፍሪጅ መብራት መቆራረጥ",
                        COOKING_ERROR: "የማብሰል ስህተት / ያረረ",
                        DROPPED_BROKEN: "የተሰበረ / የተደፋ በሰራተኛ",
                        SUPPLIER_DEFECT: "ሲረከብ ጉድለት የነበረው",
                        OTHER: "ሌሎች ምክንያቶች",
                      };
                      return labelMapAm[reason] || reason;
                    };

                    return (
                      <div key={rb.reason}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 2 }}>
                          <span style={{ color: "var(--text-primary)", fontWeight: 500 }}>{getReasonLabel(rb.reason)}</span>
                          <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                            {rb.costETB.toLocaleString()} ETB ({rb.percent}%)
                          </span>
                        </div>
                        <div style={{ width: "100%", height: 5, borderRadius: 3, background: "var(--bg-elevated)", overflow: "hidden" }}>
                          <div style={{ width: `${rb.percent}%`, height: "100%", background: "var(--text-secondary)", borderRadius: 3 }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Incidents Log */}
            {data?.inventorySummary?.recentDamages && data.inventorySummary.recentDamages.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", marginBottom: 6, textTransform: "uppercase" }}>
                  {locale === "am" ? "የቅርብ ጊዜ የብልሽት ሪፖርቶች" : "Recent Incident Reports"}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {data.inventorySummary.recentDamages.slice(0, 3).map((rd: any) => (
                    <div
                      key={rd.id}
                      style={{
                        padding: "8px 10px",
                        background: "var(--bg-elevated)",
                        borderRadius: "var(--radius-sm)",
                        fontSize: 12,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div>
                        <strong style={{ color: "var(--text-primary)" }}>{rd.itemName}</strong>
                        <span style={{ color: "var(--text-muted)", marginLeft: 6 }}>
                          ({rd.quantity} {rd.unit}) • {rd.reason}
                        </span>
                        {rd.notes && (
                          <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                            &ldquo;{rd.notes}&rdquo;
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>{rd.costETB} ETB</span>
                        <div style={{ fontSize: 10, color: "var(--text-muted)" }}>{rd.date}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Top Selling Dishes Ranking */}
          <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {locale === "am" ? "ከፍተኛ ገቢ ያስገኙ ምግቦች" : "Top Revenue Dishes"}
                </h3>
              </div>
              <UtensilsCrossed size={18} style={{ color: "var(--text-secondary)" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {!data?.topSellingDishes || data.topSellingDishes.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)", fontSize: 13 }}>
                  {locale === "am" ? "በዚህ ጊዜ ውስጥ ምንም የምግብ ሽያጭ አልተመዘገበም።" : "No dish sales recorded for this timeframe."}
                </div>
              ) : (
                data.topSellingDishes.map((dish, idx) => (
                <div key={dish.nameEn} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      background: "var(--bg-elevated)",
                      color: "var(--text-secondary)",
                      fontSize: 12,
                      fontWeight: 700,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "1px solid var(--border)",
                    }}
                  >
                    #{idx + 1}
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 2 }}>
                      <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                        {locale === "am" && dish.nameAm ? dish.nameAm : dish.nameEn}
                      </span>
                      <strong style={{ color: "var(--text-primary)" }}>{dish.revenueETB.toLocaleString()} ETB</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-muted)" }}>
                      <span>{locale === "am" && dish.nameAm ? dish.nameEn : (dish.nameAm || dish.category)}</span>
                      <span>{dish.quantitySold} {locale === "am" ? "ፖርሽን ተሽጧል" : "portions sold"}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          </div>
        </div>
      </div>
    </>
  );
}
