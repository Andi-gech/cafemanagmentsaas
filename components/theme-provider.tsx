"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

export type Theme = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "light",
  resolvedTheme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
});

const THEME_KEY = "cafeos_theme";

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const [mounted, setMounted] = useState(false);

  // Initialize theme from localStorage or system on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(THEME_KEY) as Theme | null;
      const initialTheme: Theme = stored === "light" || stored === "dark" || stored === "system" ? stored : "light";
      setThemeState(initialTheme);

      const resolved = initialTheme === "system" ? getSystemTheme() : initialTheme;
      setResolvedTheme(resolved);
      document.documentElement.setAttribute("data-theme", resolved);
      document.documentElement.style.colorScheme = resolved;
    } catch {
      // ignore localStorage errors in private browsing
    }
    setMounted(true);
  }, []);

  // Update DOM and localStorage whenever theme changes
  const applyTheme = useCallback((newTheme: Theme) => {
    const resolved = newTheme === "system" ? getSystemTheme() : newTheme;
    setThemeState(newTheme);
    setResolvedTheme(resolved);

    try {
      localStorage.setItem(THEME_KEY, newTheme);
    } catch {
      // ignore
    }

    document.documentElement.setAttribute("data-theme", resolved);
    document.documentElement.style.colorScheme = resolved;
  }, []);

  // Listen to OS system changes if in system mode
  useEffect(() => {
    if (!mounted || theme !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => {
      const newResolved: ResolvedTheme = e.matches ? "dark" : "light";
      setResolvedTheme(newResolved);
      document.documentElement.setAttribute("data-theme", newResolved);
      document.documentElement.style.colorScheme = newResolved;
    };

    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, [mounted, theme]);

  const toggleTheme = useCallback(() => {
    applyTheme(resolvedTheme === "light" ? "dark" : "light");
  }, [resolvedTheme, applyTheme]);

  const setTheme = useCallback(
    (nextTheme: Theme) => {
      applyTheme(nextTheme);
    },
    [applyTheme]
  );

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Script injected into <head> to prevent theme flash on load
 */
export const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem("${THEME_KEY}");
    var theme = stored === "light" || stored === "dark" ? stored : (stored === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : "light");
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = theme;

    var cachedAccent = localStorage.getItem("cafeos_cached_accent") || "#36c819";
    var cachedPurple = localStorage.getItem("cafeos_cached_purple");
    if (cachedAccent) {
      var hex = cachedAccent.replace("#", "");
      if (hex.length === 3) hex = hex.split("").map(function(c) { return c + c; }).join("");
      var r = parseInt(hex.substring(0, 2), 16) || 54;
      var g = parseInt(hex.substring(2, 4), 16) || 200;
      var b = parseInt(hex.substring(4, 6), 16) || 25;

      document.documentElement.style.setProperty("--accent", cachedAccent);
      document.documentElement.style.setProperty("--accent-hover", "#2ea114");
      document.documentElement.style.setProperty("--border-focus", cachedAccent);
      document.documentElement.style.setProperty("--accent-glow", "rgba(" + r + "," + g + "," + b + ", 0.25)");
      document.documentElement.style.setProperty("--accent-subtle", "rgba(" + r + "," + g + "," + b + ", 0.08)");
      document.documentElement.style.setProperty("--gradient-brand", "linear-gradient(135deg, " + cachedAccent + " 0%, rgba(" + r + "," + g + "," + b + ", 0.8) 100%)");
    }
    if (cachedPurple) {
      document.documentElement.style.setProperty("--purple", cachedPurple);
    }
  } catch (e) {}
})();
`;

