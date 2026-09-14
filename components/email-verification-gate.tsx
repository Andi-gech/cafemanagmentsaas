"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";
import { Mail, CheckCircle2, AlertCircle, RefreshCw, LogOut } from "lucide-react";

interface EmailVerificationGateProps {
  userEmail: string;
  userName?: string;
}

export default function EmailVerificationGate({
  userEmail,
  userName,
}: EmailVerificationGateProps) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [resending, setResending] = useState(false);
  const [sentNotice, setSentNotice] = useState(false);
  const [error, setError] = useState("");

  const handleResend = async () => {
    setResending(true);
    setError("");
    setSentNotice(false);

    try {
      const { error: err } = await authClient.sendVerificationEmail({
        email: userEmail,
        callbackURL: window.location.pathname,
      });

      if (err) {
        throw new Error(err.message || "Failed to resend verification email.");
      }

      setSentNotice(true);
    } catch (err: any) {
      setError(
        err.message ||
          (locale === "am"
            ? "የማረጋገጫ ኢሜይል መላክ አልተቻለም። እባክዎ እንደገና ይሞክሩ።"
            : "Failed to dispatch verification email. Please try again.")
      );
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
      router.push("/sign-in");
    } catch {
      router.push("/sign-in");
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--bg-base)",
        padding: "30px 20px",
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: 480,
          padding: "36px 32px",
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-xl)",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: 60,
            height: 60,
            borderRadius: "50%",
            background: "rgba(245, 158, 11, 0.12)",
            color: "#f59e0b",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 20,
            boxShadow: "0 4px 14px rgba(245, 158, 11, 0.2)",
          }}
        >
          <Mail size={30} />
        </div>

        <h1 style={{ fontSize: 22, fontWeight: 800, color: "var(--text-primary)", marginBottom: 8, letterSpacing: "-0.5px" }}>
          {locale === "am" ? "የኢሜይል ማረጋገጫ ያስፈልጋል" : "Email Verification Required"}
        </h1>

        <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: 20 }}>
          {locale === "am" ? (
            <>
              ሰላም <strong>{userName || "ተጠቃሚ"}</strong>፣ ወደ ካፌኦኤስ ዳሽቦርድ እና የሽያጭ መመዝገቢያዎች ከመግባትዎ በፊት እባክዎ የኢሜይል አድራሻዎን (<strong>{userEmail}</strong>) ያረጋግጡ።
            </>
          ) : (
            <>
              Hello <strong>{userName || "User"}</strong>, your account email (<strong>{userEmail}</strong>) has not been verified yet. In order to protect your hospitality operations and workspace data, email verification is required.
            </>
          )}
        </p>

        {sentNotice && (
          <div
            className="alert alert-success"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 13,
              marginBottom: 16,
              textAlign: "left",
              padding: "10px 14px",
            }}
          >
            <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
            <span>
              {locale === "am"
                ? "አዲስ የማረጋገጫ ማስፈንጠሪያ ወደ ኢሜይልዎ ተልኳል! እባክዎ የኢሜይል ሳጥንዎን ይመልከቱ።"
                : `A fresh verification link was dispatched to ${userEmail}! Please check your inbox and spam folder.`}
            </span>
          </div>
        )}

        {error && (
          <div
            className="alert alert-error"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 13,
              marginBottom: 16,
              textAlign: "left",
              padding: "10px 14px",
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
          <button
            type="button"
            id="btn-resend-verification-gate"
            onClick={handleResend}
            disabled={resending}
            className="btn btn-primary btn-lg"
            style={{ justifyContent: "center", gap: 8, width: "100%" }}
          >
            {resending ? (
              <>
                <div className="spinner" style={{ width: 16, height: 16 }} />
                <span>{locale === "am" ? "በመላክ ላይ..." : "Sending Verification Email..."}</span>
              </>
            ) : (
              <>
                <Mail size={16} />
                <span>{locale === "am" ? "የማረጋገጫ ኢሜይል በድጋሚ ላክ" : "Resend Verification Email"}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-secondary"
            style={{ justifyContent: "center", gap: 8, width: "100%" }}
          >
            <RefreshCw size={15} />
            <span>{locale === "am" ? "አረጋግጫለሁ (ገጹን አድስ)" : "I have verified (Refresh Page)"}</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="btn btn-ghost"
            style={{ justifyContent: "center", gap: 6, width: "100%", fontSize: 13, color: "var(--text-muted)" }}
          >
            <LogOut size={14} />
            <span>{locale === "am" ? "ውጣ እና በሌላ መለያ ግባ" : "Sign Out / Switch Account"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
