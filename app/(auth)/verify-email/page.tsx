"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";
import { Globe, CheckCircle2, AlertTriangle, ArrowRight, Mail } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const callbackURL = searchParams.get("callbackURL") || "/dashboard";
  const { locale, toggleLocale, t } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError("No verification token provided in this link.");
      return;
    }

    async function executeVerification() {
      try {
        const { error: err } = await authClient.verifyEmail({
          query: { token: token as string },
        });

        if (err) {
          throw new Error(err.message || "Failed to verify email.");
        }

        setVerified(true);
      } catch (err: any) {
        setError(err.message || "Verification link is invalid or has expired.");
      } finally {
        setLoading(false);
      }
    }

    executeVerification();
  }, [token]);

  return (
    <div
      className="card"
      style={{
        width: "100%",
        maxWidth: 460,
        padding: 36,
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-xl)",
        boxShadow: "var(--shadow-lg)",
        textAlign: "center",
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: "var(--radius-md)",
          background: "var(--gradient-brand)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 20,
          fontWeight: 800,
          color: "#fff",
          marginBottom: 16,
          boxShadow: "var(--shadow-accent)",
        }}
      >
        C
      </div>

      {loading && (
        <div style={{ padding: "20px 0" }}>
          <div className="spinner" style={{ width: 32, height: 32, margin: "0 auto 16px auto" }} />
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>
            {locale === "am" ? "ኢሜይልዎን በማረጋገጥ ላይ..." : "Verifying Your Email..."}
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            {locale === "am" ? "እባክዎ ትንሽ ይጠብቁ" : "Please hold on while we secure your account"}
          </p>
        </div>
      )}

      {!loading && verified && (
        <div>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "rgba(34, 197, 94, 0.12)",
              color: "var(--success)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <CheckCircle2 size={30} />
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>
            {locale === "am" ? "ኢሜይልዎ ተረጋግጧል! 🎉" : "Email Successfully Verified! 🎉"}
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: 24 }}>
            {locale === "am"
              ? "የካፌኦኤስ መለያዎ በተሳካ ሁኔታ ተረጋግጧል። አሁን ወደ ስራ ቦታዎ መግባት ይችላሉ።"
              : "Thank you for confirming your email address. Your CaféOS workspace is completely secured and ready for service."}
          </p>
          <button
            onClick={() => router.push(callbackURL)}
            className="btn btn-primary btn-lg btn-full"
            style={{ justifyContent: "center", gap: 8 }}
          >
            <span>{locale === "am" ? "ወደ ስራ ቦታ ዳሽቦርድ ግባ" : "Continue to Dashboard"}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      {!loading && !verified && (
        <div>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "rgba(239, 68, 68, 0.1)",
              color: "var(--danger)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <AlertTriangle size={30} />
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>
            {locale === "am" ? "ማረጋገጥ አልተቻለም" : "Verification Failed"}
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: 20 }}>
            {error || (locale === "am" ? "የማረጋገጫ ማስፈንጠሪያው ጊዜው አልፎበት ሊሆን ይችላል።" : "This verification link is invalid or has expired.")}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Link href="/sign-in" className="btn btn-primary btn-full" style={{ justifyContent: "center" }}>
              {locale === "am" ? "ወደ መግቢያ ገጽ ሂድ" : "Go to Sign In"}
            </Link>
            <Link href="/dashboard" className="btn btn-ghost btn-full" style={{ justifyContent: "center" }}>
              {locale === "am" ? "ወደ ዳሽቦርድ ተመለስ" : "Back to Dashboard"}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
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

      <Suspense
        fallback={
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <div className="spinner" style={{ width: 32, height: 32 }} />
          </div>
        }
      >
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
