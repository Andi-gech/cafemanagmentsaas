"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";
import { Globe, Lock, CheckCircle2, AlertTriangle, Eye, EyeOff } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const { locale, toggleLocale, t } = useLanguage();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError(locale === "am" ? "ልክ ያልሆነ ወይም ጊዜው ያለፈበት ቶከን" : "Invalid or missing reset token.");
      return;
    }

    if (newPassword.length < 8) {
      setError(locale === "am" ? "የይለፍ ቃል ቢያንስ 8 ፊደላት መሆን አለበት" : "Password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(locale === "am" ? "የይለፍ ቃሎቹ አይመሳሰሉም" : "Passwords do not match.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { error: err } = await authClient.resetPassword({
        newPassword,
        token,
      });

      if (err) {
        throw new Error(err.message || "Failed to reset password.");
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/sign-in");
      }, 2500);
    } catch (err: any) {
      setError(
        err.message ||
          (locale === "am"
            ? "የይለፍ ቃል መቀየር አልተሳካም። ቶከኑ ጊዜው አልፎበት ሊሆን ይችላል።"
            : "Failed to reset password. The link may have expired.")
      );
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: "50%",
            background: "rgba(239, 68, 68, 0.1)",
            color: "var(--danger)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          <AlertTriangle size={28} />
        </div>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "var(--text-primary)" }}>
          {locale === "am" ? "ልክ ያልሆነ ማስፈንጠሪያ" : "Invalid Reset Link"}
        </h2>
        <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: 24 }}>
          {locale === "am"
            ? "ይህ የይለፍ ቃል መቀየሪያ ማስፈንጠሪያ ልክ ያልሆነ ወይም ጊዜው ያለፈበት ነው። እባክዎ አዲስ ጥያቄ ያስገቡ።"
            : "This password reset link is invalid or has expired. Please request a new link."}
        </p>
        <Link href="/forgot-password" className="btn btn-primary btn-full" style={{ justifyContent: "center" }}>
          {locale === "am" ? "አዲስ ማስፈንጠሪያ ጠይቅ" : "Request New Reset Link"}
        </Link>
      </div>
    );
  }

  if (success) {
    return (
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: "50%",
            background: "rgba(34, 197, 94, 0.12)",
            color: "var(--success)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          <CheckCircle2 size={28} />
        </div>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "var(--text-primary)" }}>
          {locale === "am" ? "የይለፍ ቃል ተቀይሯል!" : "Password Reset Successfully!"}
        </h2>
        <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: 20 }}>
          {locale === "am"
            ? "የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል። ወደ መግቢያ ገጽ እየተዛወሩ ነው..."
            : "Your password has been updated. Redirecting you to sign in..."}
        </p>
        <Link href="/sign-in" className="btn btn-primary btn-full" style={{ justifyContent: "center" }}>
          {locale === "am" ? "አሁን ይግቡ" : "Sign In Now"}
        </Link>
      </div>
    );
  }

  return (
    <div className="auth-form">
      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="form-group">
          <label className="form-label" htmlFor="new-password">
            {locale === "am" ? "አዲስ የይለፍ ቃል" : "New Password"}
          </label>
          <div style={{ position: "relative" }}>
            <Lock
              size={15}
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
              }}
            />
            <input
              id="new-password"
              type={showNewPassword ? "text" : "password"}
              className="form-input"
              placeholder="••••••••"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              style={{ paddingLeft: 36, paddingRight: 40 }}
              required
              minLength={8}
            />
            <button
              type="button"
              id="btn-toggle-new-password"
              className="password-toggle-btn"
              onClick={() => setShowNewPassword((prev) => !prev)}
              aria-label={showNewPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
              title={showNewPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
            >
              {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <span className="form-hint">{locale === "am" ? "ቢያንስ 8 ፊደላት" : "Minimum 8 characters"}</span>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="confirm-password">
            {locale === "am" ? "የይለፍ ቃል ማረጋገጫ" : "Confirm New Password"}
          </label>
          <div style={{ position: "relative" }}>
            <Lock
              size={15}
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
              }}
            />
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              className="form-input"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              style={{ paddingLeft: 36, paddingRight: 40 }}
              required
              minLength={8}
            />
            <button
              type="button"
              id="btn-toggle-confirm-password"
              className="password-toggle-btn"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={showConfirmPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
              title={showConfirmPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
            >
              {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button
          id="btn-reset-password-submit"
          type="submit"
          className="btn btn-primary btn-lg btn-full"
          disabled={loading}
          style={{ justifyContent: "center", marginTop: 6 }}
        >
          {loading ? <span className="spinner" /> : null}
          {loading
            ? locale === "am"
              ? "በመቀየር ላይ..."
              : "Updating Password..."
            : locale === "am"
            ? "የይለፍ ቃል ቀይር"
            : "Set New Password"}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  const { locale, toggleLocale, t } = useLanguage();

  return (
    <div className="auth-page" style={{ justifyContent: "center", alignItems: "center", padding: "40px 20px", position: "relative" }}>
      {/* Corner Controls */}
      <div style={{ position: "absolute", top: 20, right: 24, display: "flex", alignItems: "center", gap: 8 }}>
        <ThemeToggle />
        <button
          onClick={toggleLocale}
          className="btn btn-ghost btn-sm"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12.5,
            padding: "6px 12px",
            borderRadius: "var(--radius-md)",
            border: "1px solid var(--border-subtle)",
            background: "var(--bg-elevated)",
          }}
          title={t("switchLanguage")}
        >
          <Globe size={14} style={{ color: "var(--accent)" }} />
          <span style={{ fontWeight: 600 }}>{locale === "en" ? "አማርኛ" : "English"}</span>
        </button>
      </div>

      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: 440,
          padding: 36,
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: "var(--radius-md)",
              background: "var(--gradient-brand)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              fontWeight: 800,
              color: "#fff",
              marginBottom: 16,
              boxShadow: "var(--shadow-accent)",
            }}
          >
            C
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.5px", marginBottom: 6 }}>
            {locale === "am" ? "አዲስ የይለፍ ቃል ያስገቡ" : "Choose New Password"}
          </h1>
          <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>
            {locale === "am"
              ? "እባክዎ ደህንነቱ የተጠበቀ አዲስ የይለፍ ቃል ይምረጡ"
              : "Choose a strong password to secure your CaféOS account"}
          </p>
        </div>

        <Suspense
          fallback={
            <div style={{ display: "flex", justifyContent: "center", padding: 30 }}>
              <div className="spinner" style={{ width: 28, height: 28 }} />
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
