"use client";

import { useState, useEffect } from "react";
import { useBranding } from "@/components/branding-provider";
import {
  Sparkles,
  Check,
  Clock,
  Palette,
  Coffee,
  BedDouble,
  Building2,
  Store,
  UtensilsCrossed,
  Shield,
  Globe,
  Crown,
  Zap,
} from "lucide-react";
import { formatOperatingTimeInEthiopian } from "@/lib/time";

// ── Ethiopian Time Picker ──────────────────────────────────────────────────────
type EthPeriod = "ጠዋት" | "ቀን" | "ምሽት" | "ሌሊት";

/** Convert an Ethiopian hour+period to Western 24-hour HH:MM string */
function ethToWestern(hour: number, period: EthPeriod, minute: number): string {
  const isNight = period === "ምሽት" || period === "ሌሊት";
  const baseOffset = isNight ? 18 : 6;
  const ethNorm = hour === 12 ? 0 : hour;
  const western = (baseOffset + ethNorm) % 24;
  const hh = String(western).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** Convert Western HH:MM string to Ethiopian hour+period */
function westernToEth(timeStr: string): { hour: number; period: EthPeriod; minute: number } {
  const parts = (timeStr || "07:00").split(":").map(Number);
  const wHour = isNaN(parts[0]) ? 7 : parts[0];
  const minute = isNaN(parts[1]) ? 0 : parts[1];
  let ethHour = (wHour - 6 + 24) % 12;
  if (ethHour === 0) ethHour = 12;
  let period: EthPeriod;
  if (wHour >= 6 && wHour < 12) period = "ጠዋት";
  else if (wHour >= 12 && wHour < 18) period = "ቀን";
  else if (wHour >= 18 && wHour <= 23) period = "ምሽት";
  else period = "ሌሊት";
  return { hour: ethHour, period, minute };
}

interface EthTimePickerProps {
  label: string;
  value: string; // HH:MM 24h
  onChange: (v: string) => void;
  inputId: string;
}

function EthiopianTimePicker({ label, value, onChange, inputId }: EthTimePickerProps) {
  const { hour, period, minute } = westernToEth(value);
  const PERIODS: EthPeriod[] = ["ጠዋት", "ቀን", "ምሽት", "ሌሊት"];
  const PERIOD_LABELS: Record<EthPeriod, string> = {
    "ጠዋት": "ጠዋት (Morning)",
    "ቀን":  "ቀን (Day)",
    "ምሽት": "ምሽት (Night)",
    "ሌሊት": "ሌሊት (Midnight)",
  };

  const handleHourChange = (newHour: number) => {
    let newPeriod = period;
    const isNight = period === "ምሽት" || period === "ሌሊት";
    if (!isNight) {
      newPeriod = (newHour < 6 || newHour === 12) ? "ጠዋት" : "ቀን";
    } else {
      newPeriod = (newHour < 6 || newHour === 12) ? "ምሽት" : "ሌሊት";
    }
    onChange(ethToWestern(newHour, newPeriod, minute));
  };

  const handlePeriodChange = (newPeriod: EthPeriod) => {
    let targetHour = hour;
    if (newPeriod === "ቀን" || newPeriod === "ሌሊት") {
      // Afternoon / Late Night hours in Ethiopian time are 6 to 11
      if (targetHour < 6) {
        targetHour = targetHour + 6;
      } else if (targetHour === 12) {
        targetHour = 6;
      }
    } else {
      // Morning (ጠዋት) / Evening (ምሽት) hours in Ethiopian time are 1 to 5, 12
      if (targetHour >= 6 && targetHour <= 11) {
        targetHour = targetHour - 6;
        if (targetHour === 0) targetHour = 12;
      }
    }
    onChange(ethToWestern(targetHour, newPeriod, minute));
  };

  const handleMinuteChange = (newMinute: number) => {
    onChange(ethToWestern(hour, period, newMinute));
  };

  // Allow every minute (00 to 59)
  const MINUTES = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div
      style={{
        background: "var(--bg-elevated)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        padding: "12px 14px",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <label
          htmlFor={inputId}
          style={{
            fontSize: 12.5,
            fontWeight: 700,
            color: "var(--text-primary)",
            margin: 0,
            cursor: "pointer",
          }}
        >
          {label}
        </label>
        <span
          style={{
            fontSize: 11,
            color: "var(--text-muted)",
            background: "var(--bg-card)",
            padding: "2px 7px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--border-subtle)",
            fontFamily: "monospace",
          }}
        >
          24h: {value}
        </span>
      </div>

      {/* Unified Time Controls Bar with guaranteed nowrap */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-md)",
          padding: "3px 8px",
          gap: 4,
          flexWrap: "nowrap",
          whiteSpace: "nowrap",
          minHeight: 38,
          boxSizing: "border-box",
        }}
      >
        {/* Hour selector 1–12 */}
        <select
          id={inputId}
          value={hour}
          onChange={(e) => handleHourChange(Number(e.target.value))}
          style={{
            padding: "6px 2px",
            background: "transparent",
            border: "none",
            color: "var(--text-primary)",
            fontSize: 15,
            fontWeight: 700,
            textAlign: "center",
            cursor: "pointer",
            outline: "none",
            flexShrink: 0,
            minWidth: 44,
          }}
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
            <option key={h} value={h} style={{ background: "var(--bg-surface)", color: "var(--text-primary)" }}>
              {h}
            </option>
          ))}
        </select>

        <span
          style={{
            color: "var(--text-muted)",
            fontWeight: 800,
            fontSize: 15,
            flexShrink: 0,
            userSelect: "none",
            lineHeight: 1,
            padding: "0 2px",
          }}
        >
          :
        </span>

        {/* Minute selector */}
        <select
          value={minute}
          onChange={(e) => handleMinuteChange(Number(e.target.value))}
          style={{
            padding: "6px 2px",
            background: "transparent",
            border: "none",
            color: "var(--text-primary)",
            fontSize: 15,
            fontWeight: 700,
            textAlign: "center",
            cursor: "pointer",
            outline: "none",
            flexShrink: 0,
            minWidth: 46,
          }}
        >
          {MINUTES.map((m) => (
            <option key={m} value={m} style={{ background: "var(--bg-surface)", color: "var(--text-primary)" }}>
              {String(m).padStart(2, "0")}
            </option>
          ))}
        </select>

        <div style={{ width: 1, height: 18, background: "var(--border)", margin: "0 4px", flexShrink: 0 }} />

        {/* Period selector */}
        <select
          value={period}
          onChange={(e) => handlePeriodChange(e.target.value as EthPeriod)}
          style={{
            flex: 1,
            minWidth: 105,
            padding: "6px 4px",
            background: "transparent",
            border: "none",
            color: "var(--accent)",
            fontSize: 12.5,
            fontWeight: 700,
            cursor: "pointer",
            outline: "none",
          }}
        >
          {PERIODS.map((p) => (
            <option key={p} value={p} style={{ background: "var(--bg-surface)", color: "var(--text-primary)" }}>
              {PERIOD_LABELS[p]}
            </option>
          ))}
        </select>
      </div>

      {/* Formatted live preview */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 12,
          color: "var(--text-secondary)",
          fontWeight: 600,
          paddingTop: 2,
        }}
      >
        <Clock size={12} style={{ color: "var(--accent)", flexShrink: 0 }} />
        <span>{formatOperatingTimeInEthiopian(value, "am")}</span>
      </div>
    </div>
  );
}

// ── Dual-color preset themes ──────────────────────────────────────────────────
const DUAL_THEMES = [
  { name: "Vibrant Green & Emerald", primary: "#36c819", secondary: "#10b981" },
  { name: "Green & Indigo",          primary: "#36c819", secondary: "#4f6ef7" },
  { name: "Indigo & Purple",         primary: "#4f6ef7", secondary: "#8b5cf6" },
  { name: "Amber & White",           primary: "#f59e0b", secondary: "#f0f4ff" },
  { name: "Teal & Indigo",           primary: "#14b8a6", secondary: "#4f6ef7" },
  { name: "Rose & Amber",            primary: "#f43f5e", secondary: "#f59e0b" },
  { name: "Emerald & Teal",          primary: "#10b981", secondary: "#14b8a6" },
  { name: "Cyan & Purple",           primary: "#06b6d4", secondary: "#8b5cf6" },
  { name: "Slate & Indigo",          primary: "#64748b", secondary: "#4f6ef7" },
  { name: "Amber & Rose",            primary: "#f59e0b", secondary: "#f43f5e" },
];

const LOGO_PRESETS = [
  { id: "building", label: "Building", Icon: Building2 },
  { id: "store", label: "Store", Icon: Store },
  { id: "coffee", label: "Coffee", Icon: Coffee },
  { id: "dining", label: "Dining", Icon: UtensilsCrossed },
  { id: "hotel", label: "Hotel", Icon: BedDouble },
  { id: "sparkles", label: "Sparkles", Icon: Sparkles },
  { id: "shield", label: "Shield", Icon: Shield },
  { id: "globe", label: "Globe", Icon: Globe },
  { id: "crown", label: "Crown", Icon: Crown },
  { id: "zap", label: "Energy", Icon: Zap },
];

interface BrandingSettingsProps {
  currentOrg: {
    id: string;
    name?: string;
    metadata?: Record<string, any>;
    branding?: Record<string, any>;
  } | null;
}

export default function BrandingSettings({ currentOrg }: BrandingSettingsProps) {
  const { branding, refreshBranding, setBrandingLocally } = useBranding();

  // Resolves the true current opening/closing time from branding, currentOrg, or metadata
  const currentSavedOpening =
    branding?.openingTime ||
    (currentOrg as any)?.branding?.openingTime ||
    (currentOrg as any)?.metadata?.openingTime ||
    "07:00";

  const currentSavedClosing =
    branding?.closingTime ||
    (currentOrg as any)?.branding?.closingTime ||
    (currentOrg as any)?.metadata?.closingTime ||
    "23:00";

  const [name, setName] = useState(branding?.name || currentOrg?.name || "");
  const [logo, setLogo] = useState(branding?.logo || "");
  const [themeColor, setThemeColor] = useState(branding?.themeColor || "#36c819");
  const [secondaryColor, setSecondaryColor] = useState(
    branding?.secondaryColor || (currentOrg as any)?.metadata?.secondaryColor || "#8b5cf6"
  );
  const [tagline, setTagline] = useState(branding?.tagline || (currentOrg as any)?.metadata?.tagline || "");
  const [managerPin, setManagerPin] = useState(
    branding?.managerPin || (currentOrg as any)?.metadata?.managerPin || ""
  );
  const [openingTime, setOpeningTime] = useState(currentSavedOpening);
  const [closingTime, setClosingTime] = useState(currentSavedClosing);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  // Fetch freshest organization settings on mount to ensure saved operating hours hydrate immediately
  useEffect(() => {
    const targetOrgId = currentOrg?.id || branding?.id;
    if (!targetOrgId) return;

    fetch(`/api/organization/customization?organizationId=${encodeURIComponent(targetOrgId)}`, {
      headers: { "x-organization-id": targetOrgId },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.organization) {
          const org = data.organization;
          if (org.openingTime) setOpeningTime(org.openingTime);
          if (org.closingTime) setClosingTime(org.closingTime);
          if (org.name) setName(org.name);
          if (org.logo !== undefined) setLogo(org.logo);
          if (org.themeColor) setThemeColor(org.themeColor);
          if (org.secondaryColor) setSecondaryColor(org.secondaryColor);
          if (org.tagline !== undefined) setTagline(org.tagline);
          if (org.managerPin !== undefined) setManagerPin(org.managerPin);
        }
      })
      .catch((err) => console.error("Failed to load organization hours:", err));
  }, [currentOrg?.id, branding?.id]);

  useEffect(() => {
    if (branding) {
      if (branding.name) setName(branding.name);
      if (branding.logo !== undefined) setLogo(branding.logo);
      if (branding.themeColor) setThemeColor(branding.themeColor);
      if (branding.secondaryColor) setSecondaryColor(branding.secondaryColor);
      if (branding.tagline !== undefined) setTagline(branding.tagline);
      if (branding.managerPin !== undefined) setManagerPin(branding.managerPin);
      if (branding.openingTime) setOpeningTime(branding.openingTime);
      if (branding.closingTime) setClosingTime(branding.closingTime);
    } else if (currentOrg) {
      if (currentOrg.name) setName(currentOrg.name);
      const meta = (currentOrg as any)?.metadata;
      if (meta?.openingTime) setOpeningTime(meta.openingTime);
      if (meta?.closingTime) setClosingTime(meta.closingTime);
    }
  }, [branding, currentOrg]);

  /** Apply a dual preset immediately for live preview */
  const applyPreset = (preset: { primary: string; secondary: string }) => {
    setThemeColor(preset.primary);
    setSecondaryColor(preset.secondary);
  };

  const isPresetActive = (p: { primary: string; secondary: string }) =>
    themeColor.toLowerCase() === p.primary.toLowerCase() &&
    secondaryColor.toLowerCase() === p.secondary.toLowerCase();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrgId = currentOrg?.id || branding?.id;
    if (!targetOrgId) return;
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch("/api/organization/customization", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": targetOrgId,
        },
        body: JSON.stringify({
          organizationId: targetOrgId,
          name,
          logo,
          themeColor,
          secondaryColor,
          tagline,
          managerPin: managerPin.trim() || undefined,
          openingTime: openingTime.trim() || undefined,
          closingTime: closingTime.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save organization branding");

      setSuccess("Theme saved and applied live!");
      if (data.organization) setBrandingLocally(data.organization);
      await refreshBranding();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err: any) {
      setError(err.message || "Failed to update branding.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 24, alignItems: "start" }}>
      {/* ── Form ─────────────────────────────────────────────────── */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Organization Customization</div>
            <div className="card-description">
              Personalize your workspace logo, dual-color theme, and company identity
            </div>
          </div>
        </div>

        <form onSubmit={handleSave}>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {success && <div className="alert alert-success">{success}</div>}
            {error && <div className="alert alert-error">{error}</div>}

            {/* Company name */}
            <div className="form-group">
              <label className="form-label" htmlFor="company-name">Company / Organization Name</label>
              <input
                id="company-name"
                type="text"
                className="form-input"
                placeholder="My Organization"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            {/* Tagline */}
            <div className="form-group">
              <label className="form-label" htmlFor="company-tagline">Company Tagline (Optional)</label>
              <input
                id="company-tagline"
                type="text"
                className="form-input"
                placeholder="e.g. Modern Technology Solutions"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </div>

            {/* Logo */}
            <div className="form-group">
              <label className="form-label" htmlFor="logo-url">Organization Logo</label>
              <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
                <input
                  id="logo-url"
                  type="text"
                  className="form-input"
                  placeholder="Image URL or choose emoji below"
                  value={logo}
                  onChange={(e) => setLogo(e.target.value)}
                />
                {logo && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLogo("")}>
                    Clear
                  </button>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", marginRight: 4 }}>Quick Presets:</span>
                {LOGO_PRESETS.map((preset) => {
                  const IconComponent = preset.Icon;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setLogo(preset.id)}
                      title={preset.label}
                      style={{
                        width: 34, height: 34,
                        borderRadius: "var(--radius-md)",
                        border: logo === preset.id ? "2px solid var(--accent)" : "1px solid var(--border)",
                        background: logo === preset.id ? "var(--accent-subtle)" : "var(--bg-elevated)",
                        color: logo === preset.id ? "var(--accent)" : "var(--text-secondary)",
                        cursor: "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        transition: "var(--transition)",
                      }}
                    >
                      <IconComponent size={16} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── Dual-Color Theme Presets ──────────────────────────── */}
            <div className="form-group">
              <label className="form-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Palette size={14} style={{ color: "var(--accent)" }} />
                Dual-Color Theme
              </label>

              {/* Preset swatches */}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                {DUAL_THEMES.map((preset) => {
                  const active = isPresetActive(preset);
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      title={preset.name}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 7,
                        padding: "5px 11px",
                        borderRadius: "var(--radius-full)",
                        border: active ? "2px solid var(--accent)" : "1px solid var(--border)",
                        background: active ? "var(--accent-subtle)" : "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        fontSize: 12,
                        fontWeight: active ? 700 : 500,
                        cursor: "pointer",
                        transition: "var(--transition)",
                      }}
                    >
                      {/* Two color dots */}
                      <span style={{ display: "flex", gap: 3 }}>
                        <span style={{ width: 10, height: 10, borderRadius: "50%", background: preset.primary, display: "inline-block", boxShadow: `0 0 4px ${preset.primary}88` }} />
                        <span style={{ width: 10, height: 10, borderRadius: "50%", background: preset.secondary, display: "inline-block", boxShadow: `0 0 4px ${preset.secondary}88` }} />
                      </span>
                      {preset.name}
                      {active && <Check size={11} style={{ color: "var(--accent)" }} />}
                    </button>
                  );
                })}
              </div>

              {/* Manual pickers */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                {/* Primary */}
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 6, fontWeight: 500 }}>
                    Primary Color <span style={{ color: "var(--accent)", fontWeight: 700 }}>●</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input
                      type="color"
                      value={themeColor.startsWith("#") && themeColor.length === 7 ? themeColor : "#36c819"}
                      onChange={(e) => setThemeColor(e.target.value)}
                      style={{ width: 38, height: 36, borderRadius: "var(--radius-md)", border: "1px solid var(--border)", background: "transparent", cursor: "pointer", padding: 2 }}
                    />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="#36c819"
                      value={themeColor}
                      onChange={(e) => setThemeColor(e.target.value)}
                      style={{ fontFamily: "monospace", fontSize: 13 }}
                    />
                  </div>
                </div>

                {/* Secondary */}
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 6, fontWeight: 500 }}>
                    Secondary Color <span style={{ color: "var(--purple)", fontWeight: 700 }}>●</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input
                      type="color"
                      value={secondaryColor.startsWith("#") && secondaryColor.length === 7 ? secondaryColor : "#8b5cf6"}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      style={{ width: 38, height: 36, borderRadius: "var(--radius-md)", border: "1px solid var(--border)", background: "transparent", cursor: "pointer", padding: 2 }}
                    />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="#8b5cf6"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      style={{ fontFamily: "monospace", fontSize: 13 }}
                    />
                  </div>
                </div>
              </div>
              <span style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 6, display: "block" }}>
                Primary = accent buttons &amp; highlights · Secondary = room revenue, badges &amp; secondary elements
              </span>
            </div>

            {/* Manager PIN */}
            <div className="form-group" style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
              <label className="form-label" htmlFor="manager-security-pin" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span>Floor Manager Security PIN</span>
                <span style={{ fontSize: 11, color: "var(--accent)", fontWeight: 600 }}>Anti-Theft</span>
              </label>
              <input
                id="manager-security-pin"
                type="password"
                maxLength={6}
                className="form-input"
                placeholder="4–6 digit numeric PIN"
                value={managerPin}
                onChange={(e) => setManagerPin(e.target.value.replace(/\D/g, ""))}
                style={{ maxWidth: 220, letterSpacing: "2px", fontWeight: 700 }}
              />
              <span style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4, display: "block" }}>
                Required on the POS register to authorize voids and line cancellations.
              </span>
            </div>

            <div className="form-group" style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
              <label className="form-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Clock size={15} style={{ color: "var(--accent)" }} />
                <span>Business &amp; Operating Hours</span>
                <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400, marginLeft: 4 }}>
                  (Ethiopian time)
                </span>
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginTop: 10 }}>
                <EthiopianTimePicker
                  label="Opening Time"
                  inputId="org-opening-time"
                  value={openingTime}
                  onChange={setOpeningTime}
                />
                <EthiopianTimePicker
                  label="Closing Time"
                  inputId="org-closing-time"
                  value={closingTime}
                  onChange={setClosingTime}
                />
              </div>
            </div>
          </div>

          <div className="card-footer">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving}
              style={{ background: themeColor, borderColor: themeColor, boxShadow: `0 4px 16px ${themeColor}44` }}
            >
              {saving ? <span className="spinner" /> : <Sparkles size={15} />}
              {saving ? "Applying Theme…" : "Save Customization"}
            </button>
          </div>
        </form>
      </div>

      {/* ── Live Preview ─────────────────────────────────────────── */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Live Preview</div>
            <div className="card-description">Your dual-color theme in real time</div>
          </div>
        </div>
        <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Preview swatch block */}
          <div
            style={{
              padding: 20,
              borderRadius: "var(--radius-lg)",
              background: "var(--bg-elevated)",
              border: `1.5px solid ${themeColor}55`,
              boxShadow: `0 8px 24px ${themeColor}15`,
            }}
          >
            {/* Logo + name */}
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
              {logo && (logo.startsWith("http") || logo.startsWith("/")) ? (
                <img src={logo} alt="Logo" style={{ width: 44, height: 44, borderRadius: "var(--radius-md)", objectFit: "cover" }} />
              ) : (
                <div
                  style={{
                    width: 44, height: 44, borderRadius: "var(--radius-md)",
                    background: themeColor,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: logo && logo.length <= 4 ? 22 : 18,
                    fontWeight: 800, color: "var(--text-inverse)",
                    boxShadow: `0 0 16px ${themeColor}66`,
                  }}
                >
                  {logo && logo.length <= 4 ? logo : (name[0]?.toUpperCase() || "O")}
                </div>
              )}
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>{name || "Your Company"}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{tagline || "Workspace Theme Preview"}</div>
              </div>
            </div>

            {/* Color pair showcase */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: themeColor, color: "var(--text-inverse)", border: "none", fontWeight: 600, padding: "6px 14px" }}
              >
                Primary Action
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: secondaryColor, color: "var(--text-inverse)", border: "none", fontWeight: 600, padding: "6px 14px" }}
              >
                Secondary Action
              </button>
            </div>

            {/* Badge pair */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span style={{
                fontSize: 11, fontWeight: 600, padding: "3px 10px",
                borderRadius: "var(--radius-full)",
                background: `${themeColor}25`, color: themeColor,
                border: `1px solid ${themeColor}44`,
                display: "inline-flex", alignItems: "center", gap: 5,
              }}>
                <Coffee size={12} />
                <span>Cafe</span>
              </span>
              <span style={{
                fontSize: 11, fontWeight: 600, padding: "3px 10px",
                borderRadius: "var(--radius-full)",
                background: `${secondaryColor}25`, color: secondaryColor,
                border: `1px solid ${secondaryColor}44`,
                display: "inline-flex", alignItems: "center", gap: 5,
              }}>
                <BedDouble size={12} />
                <span>Rooms</span>
              </span>
            </div>
          </div>

          {/* Color pair readout */}
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 1, padding: "10px 12px", borderRadius: "var(--radius-md)", background: "var(--bg-card)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Primary</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 16, height: 16, borderRadius: "50%", background: themeColor, display: "inline-block", flexShrink: 0 }} />
                <code style={{ fontSize: 12, color: "var(--text-primary)", fontFamily: "monospace" }}>{themeColor}</code>
              </div>
            </div>
            <div style={{ flex: 1, padding: "10px 12px", borderRadius: "var(--radius-md)", background: "var(--bg-card)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Secondary</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 16, height: 16, borderRadius: "50%", background: secondaryColor, display: "inline-block", flexShrink: 0 }} />
                <code style={{ fontSize: 12, color: "var(--text-primary)", fontFamily: "monospace" }}>{secondaryColor}</code>
              </div>
            </div>
          </div>

          <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5, display: "flex", alignItems: "center", gap: 6 }}>
            <Check size={13} style={{ color: "var(--success)" }} />
            <span>Both colors propagate live to sidebar, revenue cards, badges, and action buttons.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
