"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Sparkles,
  Gift,
  Trophy,
  Copy,
  Check,
  AlertCircle,
  QrCode,
  ArrowRight,
  RefreshCw,
} from "lucide-react";

interface LuckySpinModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgSlug: string;
  restaurantName?: string;
  language: "EN" | "AM";
}

interface PublicPrize {
  id: string;
  title: string;
  titleAm?: string;
  type: string;
  discountPercent?: number;
  color: string;
  textColor?: string;
  icon: string;
  instructionsEn?: string;
  instructionsAm?: string;
}

export default function LuckySpinModal({
  isOpen,
  onClose,
  orgSlug,
  restaurantName,
  language,
}: LuckySpinModalProps) {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [minSpendETB, setMinSpendETB] = useState(1500);
  const [prizes, setPrizes] = useState<PublicPrize[]>([]);
  const [spinCodeInput, setSpinCodeInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSpinning, setIsSpinning] = useState(false);
  const [wonPrize, setWonPrize] = useState<PublicPrize | null>(null);
  const [claimVoucher, setClaimVoucher] = useState<any | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotationAngleRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);

  // Synthesize realistic clicking sound via Web Audio API
  const playTickSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {
      // Audio context may be restricted by browser policy
    }
  };

  // Fetch prizes and config
  useEffect(() => {
    if (!isOpen || !orgSlug) return;
    const fetchConfig = async () => {
      try {
        setLoading(true);
        setErrorMessage("");
        const res = await fetch(`/api/public/${encodeURIComponent(orgSlug)}/lucky-spin`);
        const data = await res.json();
        if (res.ok && data.enabled) {
          setEnabled(true);
          setMinSpendETB(data.minSpendETB || 1500);
          setPrizes(data.prizes || []);
        } else {
          setEnabled(false);
          setErrorMessage(data.message || "Lucky Spin is currently paused.");
        }
      } catch (err) {
        setErrorMessage("Failed to load wheel prizes.");
      } finally {
        setLoading(false);
      }
    };
    fetchConfig();
  }, [isOpen, orgSlug]);

  // Draw the wheel onto HTML5 Canvas
  const drawWheel = (angle: number) => {
    const canvas = canvasRef.current;
    if (!canvas || prizes.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const center = size / 2;
    const radius = center - 14;
    const numSegments = prizes.length;
    const arc = (2 * Math.PI) / numSegments;

    ctx.clearRect(0, 0, size, size);

    // Outer glow & border ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radius + 8, 0, 2 * Math.PI);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#fbbf24";
    ctx.stroke();
    ctx.restore();

    // Wheel segments
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(angle);

    for (let i = 0; i < numSegments; i++) {
      const prize = prizes[i];
      const startAngle = i * arc;
      const endAngle = startAngle + arc;

      // Slice
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = prize.color || (i % 2 === 0 ? "#f59e0b" : "#d97706");
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.stroke();

      // Text label inside slice
      ctx.save();
      ctx.rotate(startAngle + arc / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = prize.textColor || "#ffffff";
      ctx.font = "bold 12px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
      ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
      ctx.shadowBlur = 4;

      const label = language === "AM" && prize.titleAm ? prize.titleAm : prize.title;
      // Truncate if long
      const displayLabel = label.length > 18 ? label.slice(0, 16) + "…" : label;
      ctx.fillText(displayLabel, radius - 20, 4);

      ctx.restore();
    }

    ctx.restore();

    // Center hub
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, 24, 0, 2 * Math.PI);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fbbf24";
    ctx.stroke();

    // Center jewel / sparkle
    ctx.beginPath();
    ctx.arc(center, center, 10, 0, 2 * Math.PI);
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
    ctx.restore();

    // Top Pointer Needle
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(center, 4);
    ctx.lineTo(center - 12, 28);
    ctx.lineTo(center + 12, 28);
    ctx.closePath();
    ctx.fillStyle = "#ef4444";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.restore();
  };

  // Redraw when prizes or modal open
  useEffect(() => {
    if (prizes.length > 0) {
      drawWheel(rotationAngleRef.current);
    }
  }, [prizes, language]);

  // Handle spin submission
  const handleSpin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = spinCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      setErrorMessage(
        language === "AM"
          ? "እባክዎ ከአስተናጋጁ የተሰጠውን የስፒን ኮድ ያስገቡ"
          : "Please enter the Lucky Spin code handed by your waiter."
      );
      return;
    }

    try {
      setIsSpinning(true);
      setErrorMessage("");

      const res = await fetch(`/api/public/${encodeURIComponent(orgSlug)}/lucky-spin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleanCode }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to spin wheel.");
      }

      const won = data.prize;
      const claim = data.claim;

      // Find index of winning prize
      const prizeIndex = prizes.findIndex((p) => p.id === won.id);
      const targetIndex = prizeIndex >= 0 ? prizeIndex : 0;

      // Calculate target angle so the winning segment aligns with top needle (which points down from top: angle = 3π/2)
      const numSegments = prizes.length;
      const arc = (2 * Math.PI) / numSegments;
      // Center of segment `targetIndex` in wheel local coordinates: targetIndex * arc + arc / 2
      // We want: rotationAngle + centerOfSegment = 3 * Math.PI / 2 (mod 2π)
      const targetSegmentAngle = targetIndex * arc + arc / 2;
      const targetPointerAngle = (3 * Math.PI) / 2;
      const baseTargetAngle = targetPointerAngle - targetSegmentAngle;

      // Spin 5 to 7 full rotations plus offset
      const extraRotations = 6 * 2 * Math.PI;
      const currentMod = rotationAngleRef.current % (2 * Math.PI);
      const diff = ((baseTargetAngle - currentMod) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      const totalRotation = rotationAngleRef.current + extraRotations + diff;

      // Animate rotation with smooth cubic ease-out
      const startAngle = rotationAngleRef.current;
      const duration = 4500; // 4.5 seconds
      const startTime = performance.now();
      let lastTickAngle = startAngle;

      const animate = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        // Cubic ease-out
        const ease = 1 - Math.pow(1 - progress, 3);
        const currentAngle = startAngle + (totalRotation - startAngle) * ease;
        rotationAngleRef.current = currentAngle;
        drawWheel(currentAngle);

        // Sound ticker
        if (Math.abs(currentAngle - lastTickAngle) >= arc / 2) {
          playTickSound();
          lastTickAngle = currentAngle;
        }

        if (progress < 1) {
          animationFrameRef.current = requestAnimationFrame(animate);
        } else {
          setIsSpinning(false);
          setWonPrize(won);
          setClaimVoucher(claim);
        }
      };

      animationFrameRef.current = requestAnimationFrame(animate);
    } catch (err: any) {
      setIsSpinning(false);
      setErrorMessage(err.message || "Unable to spin wheel. Please try again.");
    }
  };

  const copyClaimCode = () => {
    if (!claimVoucher?.claimCode) return;
    navigator.clipboard.writeText(claimVoucher.claimCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const resetWheel = () => {
    setWonPrize(null);
    setClaimVoucher(null);
    setSpinCodeInput("");
    setErrorMessage("");
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(0, 0, 0, 0.85)",
        backdropFilter: "blur(10px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 480,
          background: "linear-gradient(160deg, #1e1b4b 0%, #0f172a 100%)",
          border: "1px solid rgba(251, 191, 36, 0.3)",
          borderRadius: 24,
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px rgba(245, 158, 11, 0.2)",
          color: "#ffffff",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          maxHeight: "92vh",
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            padding: "18px 20px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "rgba(0, 0, 0, 0.25)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "linear-gradient(135deg, #f59e0b 0%, #b45309 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 2px 10px rgba(245, 158, 11, 0.4)",
              }}
            >
              <Gift size={20} style={{ color: "#ffffff" }} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: "#ffffff", display: "flex", alignItems: "center", gap: 6 }}>
                <span>{language === "AM" ? "የዕድል ስፒን እና ስጦታዎች" : "Lucky Spin & Win"}</span>
                <Sparkles size={14} style={{ color: "#fbbf24" }} />
              </div>
              <div style={{ fontSize: 11.5, color: "#94a3b8" }}>
                {restaurantName || "Café & Restaurant"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: "rgba(255, 255, 255, 0.08)",
              border: "none",
              color: "#94a3b8",
              width: 32,
              height: 32,
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: "20px", overflowY: "auto", flex: 1 }}>
          {loading ? (
            <div style={{ padding: "60px 0", textAlign: "center", color: "#94a3b8" }}>
              <RefreshCw size={28} className="spin-animation" style={{ margin: "0 auto 12px" }} />
              <div>Loading Lucky Wheel...</div>
            </div>
          ) : !enabled ? (
            <div style={{ textAlign: "center", padding: "40px 10px" }}>
              <AlertCircle size={40} style={{ color: "#f87171", margin: "0 auto 12px" }} />
              <h3 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 8px" }}>Lucky Spin Paused</h3>
              <p style={{ fontSize: 13, color: "#94a3b8", margin: 0 }}>
                {errorMessage || "The Lucky Spin promotion is currently paused at this location."}
              </p>
            </div>
          ) : wonPrize && claimVoucher ? (
            /* Victory / Prize Claim Screen */
            <div style={{ textAlign: "center", animation: "fadeIn 0.4s ease-out" }}>
              <div
                style={{
                  width: 70,
                  height: 70,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #10b981 0%, #047857 100%)",
                  margin: "0 auto 16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 0 30px rgba(16, 185, 129, 0.5)",
                }}
              >
                <Trophy size={36} style={{ color: "#ffffff" }} />
              </div>

              <div style={{ fontSize: 12, fontWeight: 800, color: "#34d399", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>
                {language === "AM" ? "እንኳን ደስ አለዎት! አሸንፈዋል!" : "Congratulations! You Won!"}
              </div>

              <h2 style={{ fontSize: 24, fontWeight: 900, color: "#ffffff", margin: "0 0 10px" }}>
                {language === "AM" && wonPrize.titleAm ? wonPrize.titleAm : wonPrize.title}
              </h2>

              <p style={{ fontSize: 13, color: "#cbd5e1", maxWidth: 360, margin: "0 auto 20px", lineHeight: 1.5 }}>
                {language === "AM" && wonPrize.instructionsAm ? wonPrize.instructionsAm : wonPrize.instructionsEn}
              </p>

              {/* Digital Voucher Card */}
              <div
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  border: "2px dashed #fbbf24",
                  borderRadius: 16,
                  padding: "18px",
                  marginBottom: 20,
                  position: "relative",
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, color: "#fbbf24", textTransform: "uppercase", marginBottom: 6 }}>
                  {language === "AM" ? "የስጦታ ማረጋገጫ ቫውቸር ኮድ" : "Prize Claim Voucher Code"}
                </div>

                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 900,
                    letterSpacing: "0.1em",
                    color: "#ffffff",
                    fontFamily: "monospace",
                    marginBottom: 12,
                    textShadow: "0 2px 10px rgba(251, 191, 36, 0.3)",
                  }}
                >
                  {claimVoucher.claimCode}
                </div>

                {/* Scannable Verification QR */}
                <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&margin=4&data=${encodeURIComponent(claimVoucher.claimCode)}`}
                    alt="Claim QR Code"
                    style={{
                      width: 130,
                      height: 130,
                      borderRadius: 12,
                      background: "#ffffff",
                      padding: 6,
                    }}
                  />
                </div>

                <div style={{ fontSize: 11.5, color: "#94a3b8" }}>
                  {language === "AM"
                    ? "ይህንን ኮድ ወይም QR ለአስተናጋጁ ወይም ካሸሩ ያሳዩ።"
                    : "Show this code or QR to your waiter or cashier to claim."}
                </div>

                <button
                  type="button"
                  onClick={copyClaimCode}
                  style={{
                    marginTop: 12,
                    padding: "8px 16px",
                    borderRadius: 8,
                    background: copiedCode ? "rgba(16, 185, 129, 0.2)" : "rgba(255, 255, 255, 0.08)",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    color: copiedCode ? "#34d399" : "#ffffff",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode ? (language === "AM" ? "ተቀድቷል" : "Copied!") : (language === "AM" ? "ኮዱን ቅዳ" : "Copy Voucher Code")}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={resetWheel}
                style={{
                  padding: "10px 18px",
                  borderRadius: 10,
                  background: "transparent",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  color: "#cbd5e1",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {language === "AM" ? "ሌላ ኮድ አስገባ" : "Enter Another Code"}
              </button>
            </div>
          ) : (
            /* Spin & Wheel Form */
            <div>
              {/* Qualifying Spend Callout */}
              <div
                style={{
                  background: "rgba(245, 158, 11, 0.12)",
                  border: "1px solid rgba(245, 158, 11, 0.3)",
                  borderRadius: 14,
                  padding: "12px 14px",
                  marginBottom: 16,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 12.5,
                  color: "#fef3c7",
                }}
              >
                <Sparkles size={18} style={{ color: "#fbbf24", flexShrink: 0 }} />
                <div>
                  {language === "AM" ? (
                    <span>
                      ከ <strong>{minSpendETB} ብር</strong> በላይ ላዘዙ ደንበኞች አስተናጋጁ የስፒን ኮድ ይሰጥዎታል።
                    </span>
                  ) : (
                    <span>
                      Bills over <strong>{minSpendETB} ETB</strong> receive an exclusive Lucky Spin code handed by the waiter!
                    </span>
                  )}
                </div>
              </div>

              {/* Wheel Canvas Container */}
              <div
                style={{
                  position: "relative",
                  width: 280,
                  height: 280,
                  margin: "0 auto 18px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <canvas
                  ref={canvasRef}
                  width={280}
                  height={280}
                  style={{
                    width: "100%",
                    height: "100%",
                    filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.6))",
                  }}
                />
              </div>

              {/* Code Input Form */}
              <form onSubmit={handleSpin} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#94a3b8",
                      marginBottom: 6,
                    }}
                  >
                    {language === "AM" ? "የአስተናጋጁን ስፒን ኮድ ያስገቡ (ምሳሌ፡ SPIN-8F29K)" : "Enter Waiter's Spin Code (e.g. SPIN-8F29K)"}
                  </label>
                  <input
                    type="text"
                    value={spinCodeInput}
                    onChange={(e) => setSpinCodeInput(e.target.value.toUpperCase())}
                    placeholder="SPIN-XXXXX"
                    disabled={isSpinning}
                    maxLength={14}
                    style={{
                      width: "100%",
                      padding: "12px 14px",
                      borderRadius: 12,
                      background: "rgba(0, 0, 0, 0.4)",
                      border: "1px solid rgba(251, 191, 36, 0.4)",
                      color: "#ffffff",
                      fontSize: 16,
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      textAlign: "center",
                      textTransform: "uppercase",
                      boxSizing: "border-box",
                      outline: "none",
                    }}
                  />
                </div>

                {errorMessage && (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: "rgba(239, 68, 68, 0.15)",
                      border: "1px solid rgba(239, 68, 68, 0.3)",
                      color: "#fca5a5",
                      fontSize: 12,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <AlertCircle size={15} style={{ flexShrink: 0 }} />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSpinning || !spinCodeInput.trim()}
                  style={{
                    padding: "13px",
                    borderRadius: 12,
                    background:
                      isSpinning || !spinCodeInput.trim()
                        ? "rgba(255, 255, 255, 0.1)"
                        : "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                    border: "none",
                    color: isSpinning || !spinCodeInput.trim() ? "#64748b" : "#ffffff",
                    fontSize: 14,
                    fontWeight: 800,
                    cursor: isSpinning || !spinCodeInput.trim() ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    boxShadow:
                      isSpinning || !spinCodeInput.trim() ? "none" : "0 4px 18px rgba(245, 158, 11, 0.4)",
                  }}
                >
                  {isSpinning ? (
                    <>
                      <RefreshCw size={16} className="spin-animation" />
                      <span>{language === "AM" ? "እየዞረ ነው..." : "Spinning the Wheel..."}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>{language === "AM" ? "አሁን አሽከርክርና አሸንፍ!" : "SPIN & WIN NOW!"}</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
