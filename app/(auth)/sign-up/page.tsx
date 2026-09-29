"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { Globe, Lock, ArrowRight, Sparkles, CheckCircle2, Eye, EyeOff } from "lucide-react";

import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";
import { useLanguage } from "@/lib/i18n";
import ThemeToggle from "@/components/theme-toggle";

type ExtendedPlanType = "free" | "starter" | "cafe" | "hotel" | "yearly";

function resolveInitialPlan(p: string | null): ExtendedPlanType {
  if (p === "starter" || p === "cafe" || p === "hotel" || p === "yearly") {
    return p;
  }
  if (p === "free") {
    return "free";
  }
  return "free";
}

function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, toggleLocale, t } = useLanguage();

  const initialPlanParam = searchParams.get("plan");
  const [selectedPlan, setSelectedPlan] = useState<ExtendedPlanType>(() => resolveInitialPlan(initialPlanParam));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [invitationCode, setInvitationCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [signupSuccess, setSignupSuccess] = useState(false);

  const { data: session, isPending } = authClient.useSession();

  // If user already has an active session, safely redirect to dashboard
  useEffect(() => {
    if (!isPending && session?.user) {
      router.replace("/dashboard");
    }
  }, [session, isPending, router]);

  useEffect(() => {
    if (initialPlanParam) {
      setSelectedPlan(resolveInitialPlan(initialPlanParam));
    }
  }, [initialPlanParam]);

  useEffect(() => {
    document.cookie = `saas_selected_plan=${selectedPlan}; path=/; max-age=86400`;
  }, [selectedPlan]);

  const isPaid = selectedPlan !== "free";

  const plans = [
    {
      id: "free" as ExtendedPlanType,
      name: locale === "am" ? "ነፃ ሙከራ (7 ቀናት)" : "Free 7-Day Trial",
      price: 0,
      priceFormatted: "0 ETB",
      period: locale === "am" ? "7 ቀናት" : "7 days",
      badge: locale === "am" ? "ምንም ክፍያ የለም" : "No Card Needed",
      desc: locale === "am" ? "ሙሉ የስራ ቦታ መዳረሻ ለ7 ቀናት" : "Instant access, no payment required today",
    },
    {
      id: "starter" as ExtendedPlanType,
      name: locale === "am" ? "የመጀመሪያ ካሳ" : "Starter Register",
      price: SUBSCRIPTION_CONFIG.plans.starter.price,
      priceFormatted: "2,500 ETB",
      period: locale === "am" ? "/ ወር" : "/ month",
      badge: locale === "am" ? "1 ካሳ" : "Single Till",
      desc: locale === "am" ? "ለአነስተኛ ካፌዎችና ጁስ ቤቶች" : "Essential speed register & cash drawer audit",
    },
    {
      id: "cafe" as ExtendedPlanType,
      name: locale === "am" ? "ፈጣን ካፌና ባር" : "Busy Café & Bar",
      price: SUBSCRIPTION_CONFIG.plans.cafe.price,
      priceFormatted: "4,500 ETB",
      period: locale === "am" ? "/ ወር" : "/ month",
      badge: locale === "am" ? "ተመራጭ" : "Most Popular",
      desc: locale === "am" ? "የማብሰያ ክፍል KDS እና የጥሬ ዕቃዎች ቁጥጥር" : "Kitchen KDS screen, recipes & 3 till registers",
    },
    {
      id: "hotel" as ExtendedPlanType,
      name: locale === "am" ? "ሆቴልና ሎጅ" : "Hotel & Lodge",
      price: SUBSCRIPTION_CONFIG.plans.hotel.price,
      priceFormatted: "8,500 ETB",
      period: locale === "am" ? "/ ወር" : "/ month",
      badge: locale === "am" ? "ሆቴሎች" : "Hotel PMS",
      desc: locale === "am" ? "የመኝታ ክፍሎች፣ እንግዶችና ሬስቶራንት" : "Room folios, front desk, and restaurant POS",
    },
  ];

  const currentPlanMeta = plans.find((p) => p.id === selectedPlan) || plans[0];

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    // 1. Paid Plan Flow: Route to Chapa Hosted Checkout
    if (isPaid) {
      try {
        const chapaRes = await fetch("/api/auth/signup/chapa-checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password,
            plan: selectedPlan,
            billingCycle: selectedPlan === "yearly" ? "yearly" : "monthly",
            invitationCode,
          }),
        });

        const chapaData = await chapaRes.json();

        if (!chapaRes.ok || !chapaData.checkoutUrl) {
          setError(
            chapaData.error ||
              (locale === "am"
                ? "የቻፓ ክፍያን ማስጀመር አልተቻለም። እባክዎ እንደገና ይሞክሩ።"
                : "Failed to initialize payment checkout. Please check your details and try again.")
          );
          setLoading(false);
          return;
        }

        window.location.href = chapaData.checkoutUrl;
        return;
      } catch (err: any) {
        setError(
          err.message ||
            (locale === "am"
              ? "የግንኙነት ችግር አጋጥሟል። እባክዎ እንደገና ይሞክሩ።"
              : "Network error connecting to payment gateway.")
        );
        setLoading(false);
        return;
      }
    }

    // 2. Free Trial Flow (0 ETB): Direct Instant Account Creation
    const { error: err } = await authClient.signUp.email({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      callbackURL: "/dashboard",
    });

    if (!err && invitationCode) {
      await fetch("/api/auth/sales-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), code: invitationCode }),
      });
    }

    if (err) {

      setError(err.message || (locale === "am" ? "ስህተት ተፈጥሯል። እባክዎ እንደገና ይሞክሩ።" : "Something went wrong. Please try again."));
      setLoading(false);
    } else {
      setSignupSuccess(true);
      setLoading(false);
    }
  };

  const handleSocialClick = async (provider: "google" = "google") => {
    if (isPaid) {
      setError(
        locale === "am"
          ? "ለሚከፈልባቸው ፓኬጆች እባክዎ በስም፣ ኢሜይል እና የይለፍ ቃል በመሙላት በቻፓ ይክፈሉ።"
          : "Paid subscriptions require completing the form above to initialize secure settlement."
      );
      return;
    }
    document.cookie = `saas_selected_plan=${selectedPlan}; path=/; max-age=86400`;
    await authClient.signIn.social({ provider, callbackURL: "/dashboard" });
  };

  return (
    <div className="auth-page" style={{ justifyContent: "center", alignItems: "center", padding: "40px 20px", position: "relative" }}>
      {/* Corner Controls (Language & Theme) */}
      <div style={{ position: "absolute", top: 20, right: 24, display: "flex", alignItems: "center", gap: 8 }}>
        <ThemeToggle />
        <button
          id="btn-signup-language"
          type="button"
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
          maxWidth: 480,
          padding: "36px 30px",
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        {signupSuccess ? (
          <div style={{ textAlign: "center", padding: "12px 6px" }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: "rgba(34, 197, 94, 0.12)",
                color: "var(--success)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 20,
              }}
            >
              <CheckCircle2 size={32} />
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8, color: "var(--text-primary)" }}>
              {locale === "am" ? "የማረጋገጫ ኢሜይል ተልኳል!" : "Verify Your Email Address"}
            </h2>
            <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: 24 }}>
              {locale === "am" ? (
                <>
                  መለያዎ ተፈጥሯል! የማረጋገጫ ማስፈንጠሪያ ወደ <strong>{email}</strong> ተልኳል። እባክዎ የኢሜይል ሳጥንዎን ይመልከቱ እና መለያዎን ያረጋግጡ።
                </>
              ) : (
                <>
                  Your account has been created! A verification link has been dispatched to <strong>{email}</strong> via email. Please check your inbox and verify your email to log in and start your free trial.
                </>
              )}
            </p>
            <Link href="/sign-in" className="btn btn-primary btn-full btn-lg" style={{ justifyContent: "center" }}>
              {locale === "am" ? "ወደ መግቢያ ገጽ ሂድ" : "Proceed to Sign In"}
            </Link>
          </div>
        ) : (
          <>
            {/* Header */}
            <div style={{ textAlign: "center", marginBottom: 20 }}>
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
              marginBottom: 12,
              boxShadow: "var(--shadow-accent)",
            }}
          >
            C
          </div>
          <h1 style={{ fontSize: 23, fontWeight: 800, letterSpacing: "-0.5px", marginBottom: 4 }}>
            {t("createAccount")}
          </h1>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            {t("signUpSubtitle")}
          </p>
        </div>

        {/* Simplified Plan Selector */}
        <div style={{ marginBottom: 20 }}>
          {/* Main Tier Mode: Free Trial vs Paid */}
          <div
            style={{
              display: "flex",
              background: "var(--bg-elevated)",
              padding: 4,
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-subtle)",
              marginBottom: 10,
              gap: 4,
            }}
          >
            <button
              type="button"
              id="tab-plan-free"
              onClick={() => setSelectedPlan("free")}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: "var(--radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                border: "none",
                background: !isPaid ? "var(--bg-card)" : "transparent",
                color: !isPaid ? "var(--text-primary)" : "var(--text-muted)",
                boxShadow: !isPaid ? "var(--shadow-sm)" : "none",
                cursor: "pointer",
                transition: "var(--transition)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <Sparkles size={14} style={{ color: !isPaid ? "var(--success)" : "inherit" }} />
              <span>{locale === "am" ? "ነፃ ሙከራ (7 ቀናት)" : "7-Day Free Trial"}</span>
            </button>

            <button
              type="button"
              id="tab-plan-paid"
              onClick={() => setSelectedPlan(selectedPlan === "free" ? "cafe" : selectedPlan)}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: "var(--radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                border: "none",
                background: isPaid ? "var(--bg-card)" : "transparent",
                color: isPaid ? "var(--text-primary)" : "var(--text-muted)",
                boxShadow: isPaid ? "var(--shadow-sm)" : "none",
                cursor: "pointer",
                transition: "var(--transition)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <Lock size={13} style={{ color: isPaid ? "var(--accent)" : "inherit" }} />
              <span>{locale === "am" ? "የሚከፈልባቸው ዕቅዶች" : "Paid Plans"}</span>
            </button>
          </div>

          {/* Paid Plan Options if Paid is selected */}
          {isPaid && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginBottom: 10 }}>
              {plans
                .filter((p) => p.id !== "free")
                .map((plan) => {
                  const isSelected = selectedPlan === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      id={`btn-plan-${plan.id}`}
                      onClick={() => setSelectedPlan(plan.id)}
                      style={{
                        padding: "8px 6px",
                        borderRadius: "var(--radius-md)",
                        border: isSelected ? "2px solid var(--accent)" : "1px solid var(--border)",
                        background: isSelected ? "var(--accent-subtle)" : "var(--bg-elevated)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        cursor: "pointer",
                        transition: "var(--transition)",
                        textAlign: "center",
                      }}
                    >
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-primary)", whiteSpace: "nowrap" }}>
                        {plan.name}
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 600, color: isSelected ? "var(--accent)" : "var(--text-secondary)", marginTop: 2 }}>
                        {plan.priceFormatted}
                      </span>
                    </button>
                  );
                })}
            </div>
          )}

          {/* Clean Plan Summary Banner */}
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "var(--radius-md)",
              background: isPaid ? "var(--accent-subtle)" : "rgba(34, 197, 94, 0.07)",
              border: `1px solid ${isPaid ? "var(--accent-glow)" : "rgba(34, 197, 94, 0.2)"}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 12.5,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <CheckCircle2 size={15} style={{ color: isPaid ? "var(--accent)" : "var(--success)" }} />
              <div>
                <strong style={{ color: "var(--text-primary)" }}>{currentPlanMeta.name}</strong>
                <span style={{ color: "var(--text-secondary)", marginLeft: 6 }}>
                  {currentPlanMeta.priceFormatted} {currentPlanMeta.period}
                </span>
              </div>
            </div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: isPaid ? "var(--accent)" : "var(--success)",
                background: isPaid ? "var(--accent-glow)" : "rgba(34, 197, 94, 0.12)",
                padding: "2px 8px",
                borderRadius: "var(--radius-full)",
              }}
            >
              {currentPlanMeta.badge}
            </span>
          </div>
        </div>

        {/* Auth Form */}
        <div className="auth-form">
          {error && (
            <div
              className="alert alert-error"
              role="alert"
              style={{
                padding: "10px 14px",
                borderRadius: "var(--radius-md)",
                background: "var(--danger-subtle)",
                color: "var(--danger)",
                border: "1px solid rgba(239, 68, 68, 0.2)",
                fontSize: 13,
                marginBottom: 10,
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSignUp} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="name">{t("fullName")}</label>
              <input
                id="name"
                type="text"
                className="form-input"
                placeholder={locale === "am" ? "ሙሉ ስም" : "Jane Doe"}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
              />
            </div>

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
              <label className="form-label" htmlFor="password">{t("password")}</label>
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
                  minLength={8}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  id="btn-toggle-signup-password"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                  title={showPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <span className="form-hint">{locale === "am" ? "ቢያንስ 8 ፊደላት ወይም አሃዞች" : "Minimum 8 characters"}</span>
            </div>

            <button
              id="btn-signup-submit"
              type="submit"
              className="btn btn-primary btn-lg btn-full"
              disabled={loading}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                fontWeight: 700,
                fontSize: 14,
                padding: "12px 20px",
                marginTop: 4,
              }}
            >
              {loading ? (
                <span className="spinner" />
              ) : isPaid ? (
                <>
                  <Lock size={14} />
                  <span>
                    {locale === "am"
                      ? `በቻፓ ክፈል (${currentPlanMeta.priceFormatted})`
                      : `Proceed to Payment (${currentPlanMeta.priceFormatted})`}
                  </span>
                  <ArrowRight size={15} />
                </>
              ) : (
                <span>
                  {locale === "am" ? "የ7 ቀናት ነፃ ሙከራ ጀምር" : "Start Free 7-Day Trial"}
                </span>
              )}
            </button>
          </form>

          {/* Social Sign Up only for Free Trial */}
          {!isPaid && (
            <>
              <div className="form-divider">{t("orContinueWith")}</div>
              <div>
                <button
                  id="btn-google-signup"
                  className="social-btn"
                  onClick={() => handleSocialClick("google")}
                  type="button"
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  <svg viewBox="0 0 24 24" fill="none" width={17} height={17}>
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  {t("signInWithGoogle")}
                </button>
              </div>
            </>
          )}

          <p className="auth-footer-text" style={{ marginTop: 18 }}>
            {t("alreadyHaveAccount")}{" "}
            <Link href="/sign-in">{t("signIn")}</Link>
          </p>
        </div>
        </>
        )}
      </div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", height: "100vh", alignItems: "center", justifyContent: "center", background: "var(--bg-base)" }}>
          <div className="spinner" style={{ width: 32, height: 32 }} />
        </div>
      }
    >
      <SignUpForm />
    </Suspense>
  );
}

