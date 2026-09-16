"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";
import { Globe, Eye, EyeOff } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

export default function SignInPage() {
  const router = useRouter();
  const { locale, toggleLocale, t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isUnverified, setIsUnverified] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendNotice, setResendNotice] = useState("");

  const { data: session, isPending } = authClient.useSession();

  useEffect(() => {
    // If already authenticated, smoothly redirect to dashboard instead of wiping session
    if (!isPending && session?.user) {
      router.replace("/dashboard");
    }
  }, [session, isPending, router]);

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setIsUnverified(false);
    setResendNotice("");

    const { error: err } = await authClient.signIn.email({
      email: email.trim().toLowerCase(),
      password,
      callbackURL: "/dashboard",
    });

    if (err) {
      const isUnverifiedErr =
        err.code === "EMAIL_NOT_VERIFIED" ||
        err.message?.toLowerCase().includes("not verified") ||
        err.message?.toLowerCase().includes("email_not_verified");

      if (isUnverifiedErr) {
        setIsUnverified(true);
        setError(
          locale === "am"
            ? "ኢሜይልዎ እስካሁን አልተረጋገጠም። አዲስ የማረጋገጫ ማስፈንጠሪያ ወደ ኢሜይልዎ ተልኳል። እባክዎ የኢሜይል ሳጥንዎን ይመልከቱ።"
            : "Your email is not verified yet. A verification link has been sent to your email. Please check your inbox and verify your email to log in."
        );
      } else {
        setError(err.message || (locale === "am" ? "የተሳሳተ ኢሜይል ወይም የይለፍ ቃል" : "Invalid email or password."));
      }
      setLoading(false);
    } else {
      router.push("/dashboard");
    }
  };

  const handleResendVerification = async () => {
    if (!email) return;
    setResendingEmail(true);
    setResendNotice("");

    try {
      const { error: err } = await authClient.sendVerificationEmail({
        email: email.trim().toLowerCase(),
        callbackURL: "/dashboard",
      });

      if (err) throw new Error(err.message);

      setResendNotice(
        locale === "am"
          ? "አዲስ የማረጋገጫ ኢሜይል ተልኳል! እባክዎ የኢሜይል ሳጥንዎን ይመልከቱ።"
          : `A fresh verification link has been dispatched to ${email}!`
      );
    } catch (err: any) {
      setError(err.message || "Failed to resend verification email.");
    } finally {
      setResendingEmail(false);
    }
  };

  const handleGoogle = async () => {
    await authClient.signIn.social({ provider: "google", callbackURL: "/dashboard" });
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
            {t("signIn")}
          </h1>
          <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>
            {t("signInSubtitle")}
          </p>
        </div>

        <div className="auth-form">
          {/* Social buttons */}
          <button id="btn-google-signin" className="social-btn" onClick={handleGoogle} type="button" style={{ width: "100%", justifyContent: "center" }}>
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            {t("signInWithGoogle")}
          </button>

          <div className="form-divider">{t("orContinueWith")}</div>

          {resendNotice && (
            <div className="alert alert-success" style={{ marginBottom: 12, fontSize: 13 }}>
              {resendNotice}
            </div>
          )}

          {error && (
            <div
              className={`alert ${isUnverified ? "alert-warning" : "alert-error"}`}
              role="alert"
              style={{
                marginBottom: 14,
                fontSize: 13,
                background: isUnverified ? "rgba(245, 158, 11, 0.1)" : undefined,
                borderColor: isUnverified ? "rgba(245, 158, 11, 0.3)" : undefined,
                color: isUnverified ? "#f59e0b" : undefined,
              }}
            >
              <div style={{ marginBottom: isUnverified ? 10 : 0 }}>{error}</div>
              {isUnverified && (
                <button
                  type="button"
                  id="btn-resend-signin-verification"
                  onClick={handleResendVerification}
                  disabled={resendingEmail}
                  className="btn btn-secondary btn-sm"
                  style={{ width: "100%", justifyContent: "center", fontSize: 12, padding: "6px 12px" }}
                >
                  {resendingEmail ? (
                    <>
                      <div className="spinner" style={{ width: 14, height: 14 }} />
                      <span>{locale === "am" ? "በመላክ ላይ..." : "Resending Verification..."}</span>
                    </>
                  ) : (
                    <span>{locale === "am" ? "የማረጋገጫ ኢሜይል በድጋሚ ላክ" : "Resend Verification Email"}</span>
                  )}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleEmailSignIn} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="email">{t("email")}</label>
              <input
                id="email"
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label className="form-label" htmlFor="password" style={{ marginBottom: 0 }}>{t("password")}</label>
                <Link
                  href="/forgot-password"
                  style={{ fontSize: 12, color: "var(--accent)", textDecoration: "none", fontWeight: 600 }}
                >
                  {locale === "am" ? "የይለፍ ቃል ረሱ?" : "Forgot password?"}
                </Link>
              </div>
              <div style={{ position: "relative" }}>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingRight: 40 }}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  id="btn-toggle-password"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                  title={showPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              id="btn-signin-submit"
              type="submit"
              className="btn btn-primary btn-lg btn-full"
              disabled={loading}
            >
              {loading ? <span className="spinner" /> : null}
              {loading ? t("signingIn") : t("signIn")}
            </button>
          </form>

          <p className="auth-footer-text" style={{ marginTop: 20 }}>
            {t("dontHaveAccount")}{" "}
            <Link href="/sign-up">{t("createAccount")}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
