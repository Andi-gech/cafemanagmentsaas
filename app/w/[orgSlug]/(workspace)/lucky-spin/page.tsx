"use client";

import { useState, useEffect, useRef } from "react";
import { useTenant } from "@/components/tenant-provider";
import {
  Gift,
  Sparkles,
  Trophy,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sliders,
  DollarSign,
  Calendar,
  Check,
  Search,
  Tag,
  Clock,
  ArrowUpRight,
  HelpCircle,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import {
  LuckyPrize,
  LuckySpinConfig,
  LuckySpinCode,
  PrizeClaim,
  DEFAULT_LUCKY_PRIZES,
} from "@/lib/features/lucky-spin-types";

export default function ScopedLuckySpinManagerPage() {
  const tenant = useTenant();
  const { locale, t } = useLanguage();
  const org = tenant?.org;
  const orgSlug = org?.slug || "";
  const orgId = org?.id || "";

  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<LuckySpinConfig | null>(null);
  const [audit, setAudit] = useState<{
    totalCodesIssued: number;
    totalCodesSpun: number;
    totalPrizesClaimed: number;
    recentCodes: LuckySpinCode[];
    recentClaims: PrizeClaim[];
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Edit Prize Modal State
  const [editingPrize, setEditingPrize] = useState<LuckyPrize | null>(null);
  const [showPrizeModal, setShowPrizeModal] = useState(false);
  const [prizeFormTitle, setPrizeFormTitle] = useState("");
  const [prizeFormTitleAm, setPrizeFormTitleAm] = useState("");
  const [prizeFormType, setPrizeFormType] = useState<LuckyPrize["type"]>("FREE_DRINK");
  const [prizeFormWeight, setPrizeFormWeight] = useState(20);
  const [prizeFormColor, setPrizeFormColor] = useState("#f59e0b");
  const [prizeFormInstructionsEn, setPrizeFormInstructionsEn] = useState("");
  const [prizeFormInstructionsAm, setPrizeFormInstructionsAm] = useState("");

  // Redemption Desk State
  const [redeemCodeInput, setRedeemCodeInput] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemResult, setRedeemResult] = useState<{ success: boolean; message: string } | null>(null);

  // Canvas Live Wheel Preview
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const fetchData = async () => {
    if (!orgId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/organization/lucky-spin?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      const data = await res.json();
      if (res.ok) {
        setConfig(data.config);
        setAudit(data.audit);
      } else {
        setErrorMessage(data.error || "Failed to load Lucky Spin data.");
      }
    } catch (err: any) {
      setErrorMessage("Network error loading Lucky Spin configuration.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [orgId]);

  // Draw preview wheel whenever config changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !config || !config.prizes || config.prizes.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const activePrizes = config.prizes.filter((p) => p.active);
    if (activePrizes.length === 0) return;

    const size = canvas.width;
    const center = size / 2;
    const radius = center - 8;
    const numSegments = activePrizes.length;
    const arc = (2 * Math.PI) / numSegments;

    ctx.clearRect(0, 0, size, size);

    // Ring
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, 2 * Math.PI);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fbbf24";
    ctx.stroke();

    for (let i = 0; i < numSegments; i++) {
      const prize = activePrizes[i];
      const startAngle = i * arc;
      const endAngle = startAngle + arc;

      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = prize.color || (i % 2 === 0 ? "#f59e0b" : "#d97706");
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.stroke();

      // Label
      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(startAngle + arc / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10.5px sans-serif";
      const lbl = prize.title.length > 15 ? prize.title.slice(0, 13) + "…" : prize.title;
      ctx.fillText(lbl, radius - 14, 3.5);
      ctx.restore();
    }

    // Center jewel
    ctx.beginPath();
    ctx.arc(center, center, 14, 0, 2 * Math.PI);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fbbf24";
    ctx.stroke();
  }, [config]);

  // Save General Config (threshold, enabled)
  const handleSaveConfig = async (updates: Partial<LuckySpinConfig>) => {
    if (!orgId || !config) return;
    try {
      setSaving(true);
      setSaveSuccess(false);
      setErrorMessage("");

      const res = await fetch("/api/organization/lucky-spin", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          organizationId: orgId,
          ...updates,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");

      setConfig(data.config);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  // Open Create Prize Modal
  const openCreatePrize = () => {
    setEditingPrize(null);
    setPrizeFormTitle("");
    setPrizeFormTitleAm("");
    setPrizeFormType("FREE_DRINK");
    setPrizeFormWeight(20);
    setPrizeFormColor("#f59e0b");
    setPrizeFormInstructionsEn("Show this voucher to claim your prize.");
    setPrizeFormInstructionsAm("ይህንን ቫውቸር ለአስተናጋጁ ያሳዩ።");
    setShowPrizeModal(true);
  };

  // Open Edit Prize Modal
  const openEditPrize = (p: LuckyPrize) => {
    setEditingPrize(p);
    setPrizeFormTitle(p.title);
    setPrizeFormTitleAm(p.titleAm || "");
    setPrizeFormType(p.type);
    setPrizeFormWeight(p.weight);
    setPrizeFormColor(p.color);
    setPrizeFormInstructionsEn(p.instructionsEn || "");
    setPrizeFormInstructionsAm(p.instructionsAm || "");
    setShowPrizeModal(true);
  };

  // Save Prize (Create or Update)
  const handleSavePrize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config || !orgId) return;

    const updatedPrizes = [...(config.prizes || [])];
    if (editingPrize) {
      const idx = updatedPrizes.findIndex((p) => p.id === editingPrize.id);
      if (idx >= 0) {
        updatedPrizes[idx] = {
          ...updatedPrizes[idx],
          title: prizeFormTitle.trim(),
          titleAm: prizeFormTitleAm.trim() || undefined,
          type: prizeFormType,
          weight: Math.max(1, Number(prizeFormWeight)),
          color: prizeFormColor,
          instructionsEn: prizeFormInstructionsEn.trim(),
          instructionsAm: prizeFormInstructionsAm.trim() || undefined,
        };
      }
    } else {
      const newPrize: LuckyPrize = {
        id: `prize-${Date.now()}`,
        title: prizeFormTitle.trim(),
        titleAm: prizeFormTitleAm.trim() || undefined,
        type: prizeFormType,
        weight: Math.max(1, Number(prizeFormWeight)),
        color: prizeFormColor,
        icon: "sparkles",
        active: true,
        instructionsEn: prizeFormInstructionsEn.trim(),
        instructionsAm: prizeFormInstructionsAm.trim() || undefined,
      };
      updatedPrizes.push(newPrize);
    }

    await handleSaveConfig({ prizes: updatedPrizes });
    setShowPrizeModal(false);
  };

  // Toggle Prize Active State
  const handleTogglePrize = async (prizeId: string) => {
    if (!config) return;
    const updated = config.prizes.map((p) => (p.id === prizeId ? { ...p, active: !p.active } : p));
    await handleSaveConfig({ prizes: updated });
  };

  // Delete Prize
  const handleDeletePrize = async (prizeId: string) => {
    if (!config) return;
    if (!confirm("Are you sure you want to remove this prize from the wheel?")) return;
    const updated = config.prizes.filter((p) => p.id !== prizeId);
    await handleSaveConfig({ prizes: updated });
  };

  // Redeem Prize Voucher
  const handleRedeemVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = redeemCodeInput.trim().toUpperCase();
    if (!cleanCode || !orgId) return;

    try {
      setRedeeming(true);
      setRedeemResult(null);

      const res = await fetch("/api/organization/lucky-spin/codes", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          organizationId: orgId,
          claimCode: cleanCode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to redeem prize.");
      }

      setRedeemResult({
        success: true,
        message: `Successfully redeemed "${data.claim.prizeTitle}"! Mark as served.`,
      });
      setRedeemCodeInput("");
      fetchData(); // refresh audit
    } catch (err: any) {
      setRedeemResult({
        success: false,
        message: err.message || "Failed to redeem prize.",
      });
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div style={{ padding: "24px", maxWidth: 1200, margin: "0 auto" }}>
      {/* Header Banner */}
      <div
        style={{
          background: "linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)",
          border: "1px solid rgba(251, 191, 36, 0.25)",
          borderRadius: "20px",
          padding: "24px 28px",
          marginBottom: 24,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          boxShadow: "0 10px 30px rgba(0, 0, 0, 0.3)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "linear-gradient(135deg, #f59e0b 0%, #b45309 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 4px 16px rgba(245, 158, 11, 0.4)",
            }}
          >
            <Gift size={28} style={{ color: "#ffffff" }} />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "#ffffff" }}>
                {locale === "am" ? "የዕድል ስፒን እና የሽልማት ስቱዲዮ" : "Lucky Spin & Rewards Studio"}
              </h1>
              <Sparkles size={16} style={{ color: "#fbbf24" }} />
            </div>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: "#94a3b8" }}>
              {locale === "am"
                ? `ከ ${config?.minSpendETB || 1500} ብር በላይ ለከፈሉ ደንበኞች አስተናጋጆች ስፒን ኮድ ይሰጣሉ፤ ደንበኞች በQR ሜኑ ይሽከረከራሉ።`
                : `Reward dining tables spending ≥ ${config?.minSpendETB || 1500} ETB with single-use spin codes for free drinks, desserts & perks.`}
            </p>
          </div>
        </div>

        {/* Quick Stats Chips */}
        {audit && (
          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ background: "rgba(255, 255, 255, 0.05)", padding: "8px 16px", borderRadius: 12, textAlign: "center" }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#fbbf24" }}>{audit.totalCodesIssued}</div>
              <div style={{ fontSize: 11, color: "#94a3b8" }}>Codes Issued</div>
            </div>
            <div style={{ background: "rgba(255, 255, 255, 0.05)", padding: "8px 16px", borderRadius: 12, textAlign: "center" }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#38bdf8" }}>{audit.totalCodesSpun}</div>
              <div style={{ fontSize: 11, color: "#94a3b8" }}>Spun by Diners</div>
            </div>
            <div style={{ background: "rgba(255, 255, 255, 0.05)", padding: "8px 16px", borderRadius: 12, textAlign: "center" }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#34d399" }}>{audit.totalPrizesClaimed}</div>
              <div style={{ fontSize: 11, color: "#94a3b8" }}>Prizes Claimed</div>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div style={{ padding: "60px 0", textAlign: "center", color: "#94a3b8" }}>
          <RefreshCw size={24} className="spin-animation" style={{ margin: "0 auto 12px" }} />
          <div>Loading configuration and prize statistics...</div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 24 }}>
          {/* Main Column: Config & Prize Roster */}
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            {/* Qualifying Spend & Promotion Settings Card */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.02)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: 18,
                padding: "20px 24px",
              }}
            >
              <h2 style={{ fontSize: 16, fontWeight: 800, color: "#ffffff", margin: "0 0 16px", display: "flex", alignItems: "center", gap: 8 }}>
                <Sliders size={18} style={{ color: "#fbbf24" }} />
                <span>Promotion Rules & Minimum Spend Threshold</span>
              </h2>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#94a3b8", marginBottom: 6 }}>
                    Qualifying Bill Spend (ETB)
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="number"
                      value={config?.minSpendETB || 1500}
                      onChange={(e) => setConfig((prev) => (prev ? { ...prev, minSpendETB: Number(e.target.value) } : prev))}
                      min={100}
                      step={50}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        paddingRight: "60px",
                        borderRadius: 10,
                        background: "rgba(0, 0, 0, 0.4)",
                        border: "1px solid rgba(255, 255, 255, 0.15)",
                        color: "#ffffff",
                        fontSize: 15,
                        fontWeight: 800,
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                    <span style={{ position: "absolute", right: 12, top: 11, fontSize: 12, fontWeight: 700, color: "#fbbf24" }}>
                      ETB
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: "#64748b", marginTop: 4, display: "block" }}>
                    POS will trigger a Lucky Spin code for waiters when orders meet or exceed this bill amount.
                  </span>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#94a3b8", marginBottom: 6 }}>
                    Voucher Expiry (Days)
                  </label>
                  <input
                    type="number"
                    value={config?.voucherExpiryDays || 7}
                    onChange={(e) => setConfig((prev) => (prev ? { ...prev, voucherExpiryDays: Number(e.target.value) } : prev))}
                    min={1}
                    max={90}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "rgba(0, 0, 0, 0.4)",
                      border: "1px solid rgba(255, 255, 255, 0.15)",
                      color: "#ffffff",
                      fontSize: 15,
                      fontWeight: 800,
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                  <span style={{ fontSize: 11, color: "#64748b", marginTop: 4, display: "block" }}>
                    Number of days won prize claim codes remain valid for redemption.
                  </span>
                </div>
              </div>

              <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end", gap: 10 }}>
                {saveSuccess && (
                  <span style={{ color: "#34d399", fontSize: 13, display: "flex", alignItems: "center", gap: 4 }}>
                    <Check size={14} /> Saved successfully!
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleSaveConfig({
                      minSpendETB: config?.minSpendETB || 1500,
                      voucherExpiryDays: config?.voucherExpiryDays || 7,
                    })
                  }
                  disabled={saving}
                  style={{
                    padding: "9px 18px",
                    borderRadius: 10,
                    background: "#f59e0b",
                    border: "none",
                    color: "#ffffff",
                    fontSize: 13,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {saving ? "Saving..." : "Save Promotion Rules"}
                </button>
              </div>
            </div>

            {/* Prizes Wheel Segments Editor */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.02)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: 18,
                padding: "20px 24px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <div>
                  <h2 style={{ fontSize: 16, fontWeight: 800, color: "#ffffff", margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                    <Trophy size={18} style={{ color: "#fbbf24" }} />
                    <span>Wheel of Fortune Prize Segments</span>
                  </h2>
                  <p style={{ margin: "4px 0 0", fontSize: 12, color: "#94a3b8" }}>
                    Configure the gifts diners can win. Probabilities are determined by relative weights.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openCreatePrize}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 10,
                    background: "rgba(245, 158, 11, 0.15)",
                    border: "1px solid rgba(245, 158, 11, 0.4)",
                    color: "#fbbf24",
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Plus size={14} />
                  <span>+ Add New Prize</span>
                </button>
              </div>

              {/* Prize List Cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {config?.prizes.map((prize, idx) => {
                  const totalWeight = config.prizes
                    .filter((p) => p.active)
                    .reduce((sum, p) => sum + p.weight, 0);
                  const oddsPercent = prize.active && totalWeight > 0
                    ? Math.round((prize.weight / totalWeight) * 100)
                    : 0;

                  return (
                    <div
                      key={prize.id}
                      style={{
                        background: prize.active ? "rgba(255, 255, 255, 0.04)" : "rgba(255, 255, 255, 0.01)",
                        border: "1px solid rgba(255, 255, 255, 0.07)",
                        borderRadius: 12,
                        padding: "12px 16px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        opacity: prize.active ? 1 : 0.5,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: "50%",
                            background: prize.color,
                            boxShadow: `0 0 10px ${prize.color}66`,
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: "#ffffff", display: "flex", alignItems: "center", gap: 8 }}>
                            <span>{prize.title}</span>
                            {prize.titleAm && (
                              <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 500 }}>
                                ({prize.titleAm})
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11.5, color: "#64748b" }}>
                            {prize.instructionsEn}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                        {/* Odds Badge */}
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: 6,
                            background: "rgba(251, 191, 36, 0.1)",
                            color: "#fbbf24",
                            fontSize: 11.5,
                            fontWeight: 700,
                          }}
                        >
                          {oddsPercent}% Chance (Weight: {prize.weight})
                        </span>

                        {/* Toggle Active */}
                        <button
                          type="button"
                          onClick={() => handleTogglePrize(prize.id)}
                          style={{
                            padding: "4px 10px",
                            borderRadius: 8,
                            background: prize.active ? "rgba(16, 185, 129, 0.15)" : "rgba(255, 255, 255, 0.05)",
                            border: `1px solid ${prize.active ? "rgba(16, 185, 129, 0.4)" : "rgba(255, 255, 255, 0.1)"}`,
                            color: prize.active ? "#34d399" : "#94a3b8",
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {prize.active ? "Active" : "Paused"}
                        </button>

                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => openEditPrize(prize)}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#94a3b8",
                            cursor: "pointer",
                            padding: 4,
                          }}
                          title="Edit Prize"
                        >
                          <Edit2 size={15} />
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleDeletePrize(prize.id)}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#f87171",
                            cursor: "pointer",
                            padding: 4,
                          }}
                          title="Remove Prize"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Live Wheel Preview & Waiter Redemption Desk */}
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            {/* Live Wheel Preview */}
            <div
              style={{
                background: "linear-gradient(180deg, #1e1b4b 0%, #0f172a 100%)",
                border: "1px solid rgba(251, 191, 36, 0.25)",
                borderRadius: 18,
                padding: "20px",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, color: "#fbbf24", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>
                Live Wheel Preview (Diner View)
              </div>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
                <canvas ref={canvasRef} width={220} height={220} style={{ filter: "drop-shadow(0 6px 18px rgba(0,0,0,0.5))" }} />
              </div>
              <div style={{ fontSize: 11, color: "#94a3b8" }}>
                Active wedges: {config?.prizes.filter((p) => p.active).length || 0} segments
              </div>
            </div>

            {/* Waiter Redemption Desk */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.02)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: 18,
                padding: "20px",
              }}
            >
              <h3 style={{ fontSize: 15, fontWeight: 800, color: "#ffffff", margin: "0 0 10px", display: "flex", alignItems: "center", gap: 6 }}>
                <CheckCircle2 size={16} style={{ color: "#34d399" }} />
                <span>Voucher Redemption Desk</span>
              </h3>
              <p style={{ margin: "0 0 14px", fontSize: 12, color: "#94a3b8", lineHeight: 1.4 }}>
                When a customer shows their winning prize code, enter it below to mark it as served.
              </p>

              <form onSubmit={handleRedeemVoucher} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input
                  type="text"
                  value={redeemCodeInput}
                  onChange={(e) => setRedeemCodeInput(e.target.value.toUpperCase())}
                  placeholder="PRIZE-XXXXX"
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: "rgba(0, 0, 0, 0.4)",
                    border: "1px solid rgba(52, 211, 153, 0.4)",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 800,
                    letterSpacing: "0.05em",
                    textAlign: "center",
                    textTransform: "uppercase",
                    boxSizing: "border-box",
                    outline: "none",
                  }}
                />

                {redeemResult && (
                  <div
                    style={{
                      padding: "8px 10px",
                      borderRadius: 8,
                      background: redeemResult.success ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
                      border: `1px solid ${redeemResult.success ? "rgba(16, 185, 129, 0.3)" : "rgba(239, 68, 68, 0.3)"}`,
                      color: redeemResult.success ? "#34d399" : "#fca5a5",
                      fontSize: 11.5,
                    }}
                  >
                    {redeemResult.message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={redeeming || !redeemCodeInput.trim()}
                  style={{
                    padding: "10px",
                    borderRadius: 10,
                    background: redeemCodeInput.trim() ? "linear-gradient(135deg, #10b981 0%, #059669 100%)" : "rgba(255, 255, 255, 0.1)",
                    border: "none",
                    color: redeemCodeInput.trim() ? "#ffffff" : "#64748b",
                    fontSize: 13,
                    fontWeight: 800,
                    cursor: redeemCodeInput.trim() ? "pointer" : "not-allowed",
                  }}
                >
                  {redeeming ? "Verifying..." : "Verify & Redeem Prize"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit / Create Prize Modal */}
      {showPrizeModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0, 0, 0, 0.75)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 460,
              background: "#1e293b",
              border: "1px solid rgba(255, 255, 255, 0.15)",
              borderRadius: 20,
              padding: "24px",
              color: "#ffffff",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
            }}
          >
            <h3 style={{ fontSize: 17, fontWeight: 800, margin: "0 0 16px" }}>
              {editingPrize ? "Edit Prize Segment" : "Add New Wheel Prize"}
            </h3>

            <form onSubmit={handleSavePrize} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#94a3b8", marginBottom: 4 }}>
                  Prize Title (English) *
                </label>
                <input
                  type="text"
                  required
                  value={prizeFormTitle}
                  onChange={(e) => setPrizeFormTitle(e.target.value)}
                  placeholder="e.g. Free Traditional Buna ☕"
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: 8,
                    background: "rgba(0, 0, 0, 0.3)",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    color: "#ffffff",
                    fontSize: 13,
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#94a3b8", marginBottom: 4 }}>
                  Prize Title (Amharic)
                </label>
                <input
                  type="text"
                  value={prizeFormTitleAm}
                  onChange={(e) => setPrizeFormTitleAm(e.target.value)}
                  placeholder="ምሳሌ፡ ነጻ ባህላዊ ቡና ☕"
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: 8,
                    background: "rgba(0, 0, 0, 0.3)",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    color: "#ffffff",
                    fontSize: 13,
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#94a3b8", marginBottom: 4 }}>
                    Segment Color
                  </label>
                  <input
                    type="color"
                    value={prizeFormColor}
                    onChange={(e) => setPrizeFormColor(e.target.value)}
                    style={{
                      width: "100%",
                      height: 38,
                      borderRadius: 8,
                      background: "rgba(0,0,0,0.3)",
                      border: "1px solid rgba(255,255,255,0.15)",
                      cursor: "pointer",
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#94a3b8", marginBottom: 4 }}>
                    Probability Weight (1-100)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={prizeFormWeight}
                    onChange={(e) => setPrizeFormWeight(Number(e.target.value))}
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: 8,
                      background: "rgba(0, 0, 0, 0.3)",
                      border: "1px solid rgba(255, 255, 255, 0.15)",
                      color: "#ffffff",
                      fontSize: 13,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#94a3b8", marginBottom: 4 }}>
                  Redemption Instructions (English)
                </label>
                <textarea
                  rows={2}
                  value={prizeFormInstructionsEn}
                  onChange={(e) => setPrizeFormInstructionsEn(e.target.value)}
                  placeholder="Show this voucher to claim your free item."
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: 8,
                    background: "rgba(0, 0, 0, 0.3)",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    color: "#ffffff",
                    fontSize: 12,
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowPrizeModal(false)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 8,
                    background: "rgba(255, 255, 255, 0.08)",
                    border: "none",
                    color: "#94a3b8",
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!prizeFormTitle.trim()}
                  style={{
                    padding: "8px 18px",
                    borderRadius: 8,
                    background: "#f59e0b",
                    border: "none",
                    color: "#ffffff",
                    fontSize: 13,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  Save Prize
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
