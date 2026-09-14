"use client";

import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { useLanguage } from "@/lib/i18n";

interface ThemeToggleProps {
  showLabel?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export default function ThemeToggle({ showLabel = false, className = "btn btn-ghost", style }: ThemeToggleProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { t } = useLanguage();

  const isLight = resolvedTheme === "light";
  const title = isLight ? (t("darkMode" as any) || "Dark Mode") : (t("lightMode" as any) || "Light Mode");

  return (
    <button
      type="button"
      id="btn-theme-toggle"
      className={className}
      onClick={toggleTheme}
      title={title}
      aria-label={title}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        padding: showLabel ? "6px 12px" : 8,
        borderRadius: "var(--radius-md)",
        border: "1px solid var(--border-subtle)",
        background: "var(--bg-elevated)",
        color: "var(--text-secondary)",
        cursor: "pointer",
        transition: "var(--transition)",
        ...style,
      }}
    >
      {isLight ? (
        <Moon size={16} style={{ color: "#8b5cf6", transition: "transform 0.2s ease" }} />
      ) : (
        <Sun size={16} style={{ color: "#f59e0b", transition: "transform 0.2s ease" }} />
      )}
      {showLabel && (
        <span style={{ fontSize: 12.5, fontWeight: 600 }}>
          {isLight ? (t("darkMode" as any) || "Dark") : (t("lightMode" as any) || "Light")}
        </span>
      )}
    </button>
  );
}
