"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, AlertCircle, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { authClient } from "@/lib/auth-client";

function VerifyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const txRef = searchParams.get("tx_ref");
  const { locale, t } = useLanguage();

  const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
  const [errorMessage, setErrorMessage] = useState("");
  const [orgSlug, setOrgSlug] = useState("");

  useEffect(() => {
    if (!txRef) {
      setStatus("error");
      setErrorMessage(
        locale === "am"
          ? "የክፍያ መለያ (tx_ref) አልተገኘም። እባክዎ እንደገና ይሞክሩ።"
          : "Transaction reference is missing. Please initiate sign-up again."
      );
      return;
    }

    let isMounted = true;

    async function verifyPayment() {
      try {
        const res = await fetch("/api/auth/signup/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ txRef }),
        });

        const data = await res.json();

        if (!isMounted) return;

        if (res.ok && data.success) {
          setStatus("success");
          setOrgSlug(data.organizationSlug);

          // Eagerly refresh client session state
          try {
            await authClient.getSession();
          } catch (e) {
            console.warn("Session refresh error:", e);
          }

          const targetUrl = data.organizationSlug
            ? `/w/${data.organizationSlug}/dashboard`
            : "/dashboard";

          setTimeout(() => {
            window.location.href = targetUrl;
          }, 1200);
        } else {
          setStatus("error");
          setErrorMessage(
            data.error ||
              (locale === "am"
                ? "ክፍያው በቻፓ አልተረጋገጠም። እባክዎ እንደገና ይሞክሩ ወይም ነፃ ሙከራ ይምረጡ።"
                : "Payment verification was not confirmed by Chapa. Please try again or start with the Free Trial.")
          );
        }
      } catch (err: any) {
        if (!isMounted) return;
        setStatus("error");
        setErrorMessage(
          err.message ||
            (locale === "am"
              ? "የግንኙነት ስህተት ተፈጥሯል። እባክዎ እንደገና ይሞክሩ።"
              : "A network error occurred while verifying payment. Please try again.")
        );
      }
    }

    verifyPayment();

    return () => {
      isMounted = false;
    };
  }, [txRef, router, locale]);

  return (
    <div
      className="auth-page"
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "100vh",
        padding: "40px 20px",
        background: "var(--bg-base)",
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: 480,
          padding: 36,
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-lg)",
          textAlign: "center",
        }}
      >
        {status === "verifying" && (
          <div style={{ padding: "20px 0" }}>
            <div
              className="spinner"
              style={{
                width: 48,
                height: 48,
                margin: "0 auto 24px auto",
                borderColor: "var(--accent-glow)",
                borderTopColor: "var(--accent)",
              }}
            />
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 12px",
                borderRadius: "var(--radius-full)",
                background: "var(--accent-subtle)",
                color: "var(--accent)",
                fontSize: 12,
                fontWeight: 600,
                marginBottom: 16,
              }}
            >
              <ShieldCheck size={14} />
              <span>Chapa Payment Settlement</span>
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: "var(--text-primary)" }}>
              {locale === "am" ? "የቻፓ ክፍያዎን እያረጋገጥን ነው..." : "Verifying Chapa Payment..."}
            </h2>
            <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.5, margin: "0 auto", maxWidth: 360 }}>
              {locale === "am"
                ? "እባክዎ ይጠብቁ፤ ክፍያዎ ተረጋግጦ የስራ ቦታዎና ደንበኝነትዎ በቅጽበት እየተዘጋጀ ነው።"
                : "Please wait while we confirm your transaction and activate your paid workspace..."}
            </p>
          </div>
        )}

        {status === "success" && (
          <div style={{ padding: "20px 0" }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                background: "rgba(16, 185, 129, 0.15)",
                color: "var(--success)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 20,
              }}
            >
              <CheckCircle2 size={32} />
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8, color: "var(--text-primary)" }}>
              {locale === "am" ? "ክፍያው በተሳካ ሁኔታ ተረጋግጧል!" : "Payment Confirmed!"}
            </h2>
            <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 24, lineHeight: 1.5 }}>
              {locale === "am"
                ? "መለያዎ ተፈጥሯል፤ ወደ አዲሱ የስራ ቦታዎ እየተዘዋወሩ ነው።"
                : "Your account is activated and your subscription is active. Redirecting to your dashboard..."}
            </p>
            {orgSlug && (
              <a
                href={`/w/${orgSlug}/dashboard`}
                className="btn btn-primary btn-full"
                style={{ justifyContent: "center" }}
              >
                {locale === "am" ? "ወደ ዳሽቦርድ ሂድ" : "Go to Dashboard"}
              </a>
            )}
          </div>
        )}

        {status === "error" && (
          <div style={{ padding: "20px 0" }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                background: "rgba(239, 68, 68, 0.15)",
                color: "var(--danger)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 20,
              }}
            >
              <AlertCircle size={32} />
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: "var(--text-primary)" }}>
              {locale === "am" ? "ክፍያው አልተጠናቀቀም" : "Payment Not Completed"}
            </h2>
            <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginBottom: 24, lineHeight: 1.5 }}>
              {errorMessage}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Link
                href="/sign-up"
                className="btn btn-primary btn-full"
                style={{ justifyContent: "center" }}
              >
                {locale === "am" ? "እንደገና ይሞክሩ" : "Return to Sign Up"}
              </Link>
              <Link
                href="/sign-up?plan=free"
                className="btn btn-ghost btn-full"
                style={{ justifyContent: "center", fontSize: 13 }}
              >
                {locale === "am" ? "በነፃ የ7 ቀናት ሙከራ ጀምር" : "Start with 7-Day Free Trial (0 ETB)"}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerifySignUpPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", height: "100vh", alignItems: "center", justifyContent: "center", background: "var(--bg-base)" }}>
          <div className="spinner" style={{ width: 32, height: 32 }} />
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}
