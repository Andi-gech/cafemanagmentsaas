"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { HelpCircle, Info, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

interface InfoTooltipProps {
  title?: string;
  titleAm?: string;
  description: string;
  descriptionAm?: string;
  tip?: string;
  tipAm?: string;
  side?: "top" | "bottom" | "left" | "right";
  iconSize?: number;
  iconType?: "help" | "info";
  className?: string;
}

export default function InfoTooltip({
  title,
  titleAm,
  description,
  descriptionAm,
  tip,
  tipAm,
  side = "top",
  iconSize = 14,
  iconType = "help",
  className = "",
}: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { locale } = useLanguage();

  useEffect(() => {
    setMounted(true);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const tooltipWidth = Math.min(300, typeof window !== "undefined" ? window.innerWidth - 24 : 300);
    const tooltipHeight = tooltipRef.current?.offsetHeight || 160;

    // Center horizontally relative to icon, clamped to viewport margins
    let left = rect.left + rect.width / 2 - tooltipWidth / 2;
    if (typeof window !== "undefined") {
      left = Math.max(12, Math.min(window.innerWidth - tooltipWidth - 12, left));
    }

    let top = 0;
    const spaceAbove = rect.top;
    const spaceBelow = typeof window !== "undefined" ? window.innerHeight - rect.bottom : 500;

    // Flip if not enough room on requested side
    let effectiveSide = side;
    if (side === "top" && spaceAbove < tooltipHeight + 12 && spaceBelow > spaceAbove) {
      effectiveSide = "bottom";
    } else if (side === "bottom" && spaceBelow < tooltipHeight + 12 && spaceAbove > spaceBelow) {
      effectiveSide = "top";
    }

    if (effectiveSide === "bottom") {
      top = rect.bottom + 8;
    } else if (effectiveSide === "left") {
      top = rect.top + rect.height / 2 - tooltipHeight / 2;
      left = Math.max(12, rect.left - tooltipWidth - 8);
    } else if (effectiveSide === "right") {
      top = rect.top + rect.height / 2 - tooltipHeight / 2;
      if (typeof window !== "undefined") {
        left = Math.min(window.innerWidth - tooltipWidth - 12, rect.right + 8);
      }
    } else {
      // "top"
      top = rect.top - tooltipHeight - 8;
    }

    // Viewport bounds safety clamp
    if (typeof window !== "undefined") {
      top = Math.max(10, Math.min(window.innerHeight - tooltipHeight - 10, top));
    }

    setCoords({ top, left });
  }, [side]);

  // Reposition on scroll (captures all scrolling ancestors including cards/tables) and resize
  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleScrollOrResize = () => {
      updatePosition();
    };

    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isOpen, updatePosition]);

  // Recalculate once tooltip element is mounted and measured
  useEffect(() => {
    if (isOpen && tooltipRef.current) {
      updatePosition();
    }
  }, [isOpen, updatePosition]);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        tooltipRef.current &&
        !tooltipRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const handleMouseEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  const activeTitle = locale === "am" && titleAm ? titleAm : title;
  const activeDesc = locale === "am" && descriptionAm ? descriptionAm : description;
  const activeTip = locale === "am" && tipAm ? tipAm : tip;

  const IconComponent = iconType === "info" ? Info : HelpCircle;

  return (
    <div
      ref={containerRef}
      className={`info-tooltip-wrapper ${className}`}
      style={{ position: "relative", display: "inline-flex", alignItems: "center" }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        aria-label={activeTitle || "Help Information"}
        style={{
          background: "transparent",
          border: "none",
          padding: 2,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          color: isOpen ? "var(--accent)" : "var(--text-muted)",
          cursor: "pointer",
          borderRadius: "var(--radius-full)",
          transition: "var(--transition)",
        }}
      >
        <IconComponent size={iconSize} />
      </button>

      {isOpen && mounted && typeof document !== "undefined" && createPortal(
        <div
          ref={tooltipRef}
          role="tooltip"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          style={{
            position: "fixed",
            top: coords.top,
            left: coords.left,
            zIndex: 99999,
            width: 300,
            maxWidth: "calc(100vw - 24px)",
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-md)",
            boxShadow: "0 10px 30px rgba(0, 0, 0, 0.4), 0 0 0 1px var(--border)",
            padding: "12px 14px",
            color: "var(--text-primary)",
            fontSize: 12,
            lineHeight: 1.5,
            pointerEvents: "auto",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
            {activeTitle ? (
              <div style={{ fontWeight: 700, fontSize: 12.5, color: "var(--accent)", display: "flex", alignItems: "center", gap: 6 }}>
                <span>{activeTitle}</span>
              </div>
            ) : <span />}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--text-muted)",
                cursor: "pointer",
                padding: 0,
                display: "flex",
              }}
            >
              <X size={13} />
            </button>
          </div>

          <div style={{ color: "var(--text-secondary)", marginBottom: activeTip ? 8 : 0 }}>
            {activeDesc}
          </div>

          {activeTip && (
            <div
              style={{
                marginTop: 6,
                padding: "6px 8px",
                background: "var(--bg-card)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-sm)",
                fontSize: 11,
                color: "var(--text-muted)",
              }}
            >
              <strong style={{ color: "var(--warning)" }}>
                {locale === "am" ? "ጠቃሚ ምክር: " : "Pro Tip: "}
              </strong>
              {activeTip}
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
