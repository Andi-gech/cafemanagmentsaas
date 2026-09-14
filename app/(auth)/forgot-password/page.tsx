"use client";

import { useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";
import { Globe, Mail, ArrowLeft, CheckCircle2 } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

export default function ForgotPasswordPage() {
  const { locale, toggleLocale, t } = useLanguage();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { error: err } = await authClient.forgetPassword({
        email: email.trim().toLowerCase(),
        redirectTo: "/reset-password",
      });

      if (err) {
        throw new Error(err.message || "Failed to send password reset email.");
      }

      setSubmitted(true);
    } catch (err: any) {
      setError(
        err.message ||
          (locale === "am"
            ? "የይለፍ ቃል መልሶ ማግኛ ኢሜይል መላክ አልተቻለም። እባክዎ እንደገና ይሞክሩ።"
            : "Failed to send password reset email. Please verify your email and try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page" style={{ justifyContent: "center", alignItems: "center", padding: "40px 20px", position: "relative" }}>
      {/* Corner Controls (Language & Theme) */}
      <div style={{ position: "absolute", top: 20, right: 24, display: "flex", alignItems: "center", gap: 8 }}>
        <ThemeToggle />
        <button
          id="btn-auth-language"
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
            {locale === "am" ? "የይለፍ ቃል መልሶ ማግኛ" : "Reset Password"}
          </h1>
          <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>
            {locale === "am"
              ? "የይለፍ ቃልዎን ለመቀየር የተመዘገቡበትን ኢሜይል ያስገቡ"
              : "Enter your registered email address to receive password reset instructions"}
          </p>
        </div>

        {submitted ? (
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
              {locale === "am" ? "ኢሜይሉ ተልኳል!" : "Check your email"}
            </h2>
            <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: 24 }}>
              {locale === "am" ? (
                <>የይለፍ ቃል መቀየሪያ አድራሻ ወደ <strong>{email}</strong> ተልኳል። እባክዎ የኢሜይል ሳጥንዎን ይመልከቱ።</>
              ) : (
                <>We have sent a secure password reset link to <strong>{email}</strong>. Please check your inbox and spam folders.</>
              )}
            </p>
            <Link href="/sign-in" className="btn btn-primary btn-full" style={{ justifyContent: "center" }}>
              {locale === "am" ? "ወደ መግቢያ ገጽ ተመለስ" : "Back to Sign In"}
            </Link>
          </div>
        ) : (
          <div className="auth-form">
            {error && (
              <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="reset-email">
                  {t("email")}
                </label>
                <div style={{ position: "relative" }}>
                  <Mail
                    size={16}
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--text-muted)",
                    }}
                  />
                  <input
                    id="reset-email"
                    type="email"
                    className="form-input"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{ paddingLeft: 36 }}
                    required
                    autoComplete="email"
                  />
                </div>
              </div>

              <button
                id="btn-forgot-password-submit"
                type="submit"
                className="btn btn-primary btn-lg btn-full"
                disabled={loading}
                style={{ justifyContent: "center" }}
              >
                {loading ? <span className="spinner" /> : null}
                {loading
                  ? locale === "am"
                    ? "በመላክ ላይ..."
                    : "Sending Reset Email..."
                  : locale === "am"
                  ? "የይለፍ ቃል መቀየሪያ ላክ"
                  : "Send Reset Link"}
              </button>
            </form>

            <div style={{ marginTop: 24, textAlign: "center" }}>
              <Link
                href="/sign-in"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 13,
                  color: "var(--text-secondary)",
                  textDecoration: "none",
                }}
              >
                <ArrowLeft size={14} />
                <span>{locale === "am" ? "ወደ መግቢያ ተመለስ" : "Back to Sign In"}</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
