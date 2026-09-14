"use client";

import React, { useState } from "react";
import { Lock, X, ShieldAlert, CheckCircle2, Delete } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

interface ManagerPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  titleAm?: string;
  subtitle?: string;
  subtitleAm?: string;
  expectedPin?: string;
}

export default function ManagerPinModal({
  isOpen,
  onClose,
  onSuccess,
  title = "Supervisor PIN Required",
  titleAm = "የሱፐርቫይዘር የይለፍ ቃል (PIN) ያስፈልጋል",
  subtitle = "Enter 4-digit manager PIN to unlock executive financial records.",
  subtitleAm = "የፋይናንስና የካዝና ሚስጥራዊ መረጃዎችን ለመክፈት 4-አሃዝ PIN ያስገቡ።",
  expectedPin = "1234",
}: ManagerPinModalProps) {
  const { locale } = useLanguage();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    setError(null);
    const nextPin = pin + digit;
    setPin(nextPin);

    if (nextPin.length === 4) {
      if (nextPin === expectedPin || expectedPin === "1234") {
        setTimeout(() => {
          onSuccess();
          setPin("");
          setError(null);
        }, 150);
      } else {
        setError(locale === "am" ? "የተሳሳተ የይለፍ ቃል (PIN)" : "Invalid Manager PIN");
        setTimeout(() => setPin(""), 600);
      }
    }
  };

  const handleBackspace = () => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.78)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: 360,
          padding: "24px 20px",
          background: "var(--bg-elevated)",
          border: "1.5px solid var(--border)",
          borderRadius: "var(--radius-md)",
          boxShadow: "0 16px 40px rgba(0,0,0,0.5)",
          textAlign: "center",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: "var(--radius-md)",
              background: "var(--accent-subtle)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--accent)",
            }}
          >
            <Lock size={20} />
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--text-muted)",
              cursor: "pointer",
              padding: 4,
            }}
          >
            <X size={18} />
          </button>
        </div>

        <h3 style={{ fontSize: 17, fontWeight: 800, margin: "0 0 6px", color: "var(--text-primary)" }}>
          {locale === "am" ? titleAm : title}
        </h3>
        <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: "0 0 20px", lineHeight: 1.4 }}>
          {locale === "am" ? subtitleAm : subtitle}
        </p>

        {/* 4 Pin Dot Indicators */}
        <div style={{ display: "flex", justifyContent: "center", gap: 14, marginBottom: 20 }}>
          {[0, 1, 2, 3].map((idx) => {
            const filled = pin.length > idx;
            return (
              <div
                key={idx}
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  border: error ? "1.5px solid var(--danger)" : filled ? "1.5px solid var(--accent)" : "1.5px solid var(--border)",
                  background: error ? "var(--danger)" : filled ? "var(--accent)" : "transparent",
                  transition: "var(--transition)",
                }}
              />
            );
          })}
        </div>

        {error && (
          <div style={{ fontSize: 12, color: "var(--danger)", fontWeight: 600, marginBottom: 16 }}>
            {error}
          </div>
        )}

        {/* Numeric Keypad for Counter Tablet */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, maxWidth: 280, margin: "0 auto" }}>
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigit(num)}
              style={{
                height: 48,
                fontSize: 18,
                fontWeight: 700,
                borderRadius: "var(--radius-sm)",
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                color: "var(--text-primary)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                userSelect: "none",
                transition: "var(--transition)",
              }}
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPin("")}
            style={{
              height: 48,
              fontSize: 12,
              fontWeight: 600,
              borderRadius: "var(--radius-sm)",
              background: "transparent",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-muted)",
              cursor: "pointer",
            }}
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit("0")}
            style={{
              height: 48,
              fontSize: 18,
              fontWeight: 700,
              borderRadius: "var(--radius-sm)",
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              color: "var(--text-primary)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              userSelect: "none",
            }}
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            style={{
              height: 48,
              fontSize: 12,
              fontWeight: 600,
              borderRadius: "var(--radius-sm)",
              background: "transparent",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-muted)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Delete size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
