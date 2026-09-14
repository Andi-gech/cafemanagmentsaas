"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { PublicOrgContext } from "@/lib/tenant";
import { useLanguage } from "@/lib/i18n";
import { Globe } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

interface TenantSignInFormProps {
  org: PublicOrgContext;
  currentUser: { email: string; name?: string } | null;
}

export function TenantSignInForm({ org, currentUser }: { org: PublicOrgContext; currentUser: { email: string; name?: string } | null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, toggleLocale, t } = useLanguage();
  const rawCallback = searchParams?.get("callbackUrl");
  const defaultDestination = `/w/${org.slug}/dashboard`;
  const targetDestination =
    rawCallback && rawCallback.startsWith(`/w/${org.slug}`) && !rawCallback.endsWith("/sign-in") && !rawCallback.endsWith("/sign-up")
      ? rawCallback
      : defaultDestination;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [membershipDenied, setMembershipDenied] = useState<string | null>(
    currentUser ? currentUser.email : null
  );

  const primaryColor = org.branding.primaryColor || "var(--brand-primary)";

  const handleSwitchAccount = async () => {
    setLoading(true);
    try {
      await authClient.signOut();
      setMembershipDenied(null);
      setEmail("");
      setPassword("");
      router.refresh();
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // 1. Sign in with Better Auth
      const { error: err } = await authClient.signIn.email({
        email,
        password,
      });

      if (err) {
        setError(err.message || (locale === "am" ? "የተሳሳተ ኢሜይል ወይም የይለፍ ቃል" : "Invalid email or password."));
        setLoading(false);
        return;
      }

      // 2. Set this org as active and verify membership
      const res = await fetch("/api/organization/set-active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: org.id }),
      });

      if (!res.ok) {
        const data = await res.json();
        if (res.status === 403) {
          setMembershipDenied(email);
          setLoading(false);
          return;
        }
        setError(data.error || (locale === "am" ? "የስራ ቦታ መዳረሻ ማረጋገጥ አልተቻለም" : "Failed to verify workspace access."));
        setLoading(false);
        return;
      }

      // 3. Clear the explicit signout suppression cookie if present
      document.cookie = `tenant_signout_${org.slug}=; path=/; max-age=0`;

      // 4. Redirect to workspace destination
      router.push(targetDestination);
    } catch (err: any) {
      setError(err.message || (locale === "am" ? "ያልተጠበቀ ስህተት ተፈጥሯል" : "An unexpected error occurred."));
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: targetDestination,
    });
  };

  return (
    <div className="auth-page" style={{ justifyContent: "center", alignItems: "center", padding: "40px 20px", position: "relative" }}>
      {/* Corner Controls (Language & Theme) */}
      <div style={{ position: "absolute", top: 20, right: 24, display: "flex", alignItems: "center", gap: 8 }}>
        <ThemeToggle />
        <button
          id="btn-tenant-auth-language"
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
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          {org.branding.logo ? (
            <img
              src={org.branding.logo}
              alt={org.name}
              style={{
                height: 48,
                maxWidth: 160,
                objectFit: "contain",
                margin: "0 auto 16px",
                display: "block",
              }}
            />
          ) : (
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "var(--radius-md)",
                background: primaryColor,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 20,
                fontWeight: 800,
                color: "#fff",
                marginBottom: 16,
                boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
              }}
            >
              {org.name.slice(0, 1).toUpperCase()}
            </div>
          )}

          <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.5px", marginBottom: 4 }}>
            {locale === "am" ? `ወደ ${org.name} ይግቡ` : `Sign in to ${org.name}`}
          </h1>
          {org.branding.tagline ? (
            <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 4 }}>
              {org.branding.tagline}
            </p>
          ) : null}
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {locale === "am" ? "የስራ ቦታውን ለመጠቀም መረጃዎን ያስገቡ" : "Enter your credentials to access this workspace"}
          </p>
        </div>

        {/* If user is authenticated but NOT a member of this tenant */}
        {membershipDenied ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              className="alert alert-error"
              style={{
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid rgba(239, 68, 68, 0.3)",
                borderRadius: "var(--radius-md)",
                padding: "16px",
                color: "var(--text-primary)",
              }}
            >
              <div style={{ fontWeight: 600, color: "#ef4444", marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                {locale === "am" ? "መዳረሻ ተከልክሏል" : "Access Denied"}
              </div>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5, margin: 0 }}>
                {locale === "am"
                  ? `በአሁኑ ሰዓት በ ${membershipDenied} ገብተዋል፣ ነገር ግን ይህ አካውንት የ ${org.name} አባል አይደለም።`
                  : `You are currently signed in as ${membershipDenied}, but this account is not a member of ${org.name}.`}
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                id="btn-switch-account"
                type="button"
                className="btn btn-outline btn-full"
                onClick={handleSwitchAccount}
                disabled={loading}
              >
                {loading ? (locale === "am" ? "በመውጣት ላይ…" : "Signing out…") : t("switchAccount")}
              </button>
              <Link
                id="btn-my-dashboard"
                href="/dashboard"
                className="btn btn-secondary btn-full"
                style={{ textAlign: "center" }}
              >
                {locale === "am" ? "ወደ እኔ የስራ ቦታዎች ሂድ" : "Go to My Workspaces"}
              </Link>
            </div>
          </div>
        ) : (
          <div className="auth-form">
            {/* Social Logins */}
            <button
              id="btn-tenant-google-signin"
              className="social-btn"
              onClick={handleGoogle}
              type="button"
              style={{ width: "100%", justifyContent: "center" }}
            >
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              {t("signInWithGoogle")}
            </button>

            <div className="form-divider">{t("orContinueWith")}</div>

            {error && (
              <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
                {error}
              </div>
            )}

            <form onSubmit={handleEmailSignIn} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="tenant-email">{t("email")}</label>
                <input
                  id="tenant-email"
                  type="email"
                  className="form-input"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tenant-password">{t("password")}</label>
                <input
                  id="tenant-password"
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>

              <button
                id="btn-tenant-signin-submit"
                type="submit"
                className="btn btn-primary btn-lg btn-full"
                disabled={loading}
                style={{
                  background: primaryColor,
                  borderColor: primaryColor,
                }}
              >
                {loading ? <span className="spinner" /> : null}
                {loading ? (locale === "am" ? "መዳረሻ በማረጋገጥ ላይ…" : "Verifying access…") : (locale === "am" ? `ወደ ${org.name} ይግቡ` : `Sign in to ${org.name}`)}
              </button>
            </form>

            <p className="auth-footer-text" style={{ marginTop: 20 }}>
              {locale === "am" ? "ይህን ቡድን መቀላቀል ይፈልጋሉ?" : "Need to join this team?"}{" "}
              <Link href={`/w/${org.slug}/sign-up`} style={{ color: primaryColor, fontWeight: 600 }}>
                {locale === "am" ? "የስራ ቦታውን ይቀላቀሉ" : "Join workspace"}
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
