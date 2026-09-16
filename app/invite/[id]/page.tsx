"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  Mail,
  ShieldCheck,
  ArrowRight,
  LogOut,
  UserPlus,
  Lock,
  User,
  LogIn,
  Eye,
  EyeOff,
} from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

export default function InviteAcceptancePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const invitationId = resolvedParams.id;

  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<{
    invitation: any;
    organization: any;
  } | null>(null);

  const [accepting, setAccepting] = useState(false);
  const [acceptSuccess, setAcceptSuccess] = useState(false);

  // Inline auth state for unauthenticated invitees
  const [authMode, setAuthMode] = useState<"create" | "signin">("create");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    async function loadInvite() {
      try {
        const res = await fetch(`/api/organization/invite/details?id=${encodeURIComponent(invitationId)}`);
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Failed to load invitation.");
        } else {
          setData(json);
        }
      } catch {
        setError("Network error loading invitation.");
      } finally {
        setLoading(false);
      }
    }

    loadInvite();
  }, [invitationId]);

  const handleAccept = async () => {
    setAccepting(true);
    setError("");
    try {
      const res = await fetch("/api/organization/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to accept invitation.");
      }

      setAcceptSuccess(true);
      const targetSlug = json.orgSlug || data?.organization?.slug;
      if (json.orgId) {
        document.cookie = `active_org_id=${encodeURIComponent(json.orgId)}; path=/; max-age=31536000; SameSite=Lax`;
      }

      setTimeout(() => {
        if (json.redirectUrl) {
          router.push(json.redirectUrl);
        } else if (targetSlug) {
          router.push(`/w/${targetSlug}/dashboard`);
        } else {
          router.push("/dashboard");
        }
      }, 800);
    } catch (err: any) {
      setError(err.message || "Failed to accept invitation.");
      setAccepting(false);
    }
  };

  const handleInlineAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.invitation?.email) return;

    setAuthSubmitting(true);
    setAuthError("");

    try {
      if (authMode === "create") {
        const { error: signUpErr } = await authClient.signUp.email({
          email: data.invitation.email,
          password,
          name: name.trim() || data.invitation.email.split("@")[0],
        });

        if (signUpErr) {
          // If account already exists, automatically switch to signin mode
          if (signUpErr.message?.toLowerCase().includes("exists") || signUpErr.message?.toLowerCase().includes("already in use")) {
            setAuthMode("signin");
            setAuthError("An account with this email already exists. Please enter your password to sign in.");
            setAuthSubmitting(false);
            return;
          }
          throw new Error(signUpErr.message || "Failed to create account.");
        }
      } else {
        const { error: signInErr } = await authClient.signIn.email({
          email: data.invitation.email,
          password,
        });

        if (signInErr) {
          throw new Error(signInErr.message || "Invalid password.");
        }
      }

      // Immediately accept the invitation upon successful authentication
      await handleAccept();
    } catch (err: any) {
      setAuthError(err.message || "Authentication failed. Please try again.");
      setAuthSubmitting(false);
    }
  };

  const handleSocialAuth = async (provider: "google" = "google") => {
    await authClient.signIn.social({
      provider,
      callbackURL: `/invite/${invitationId}`,
    });
  };

  const handleSignOutAndSwitch = async () => {
    await authClient.signOut();
    router.refresh();
  };

  if (loading || sessionPending) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-base)" }}>
        <div className="spinner" style={{ width: 36, height: 36 }} />
      </div>
    );
  }

  const invite = data?.invitation;
  const org = data?.organization;
  const user = session?.user;
  const primaryColor = org?.primaryColor || "var(--accent)";

  // Invalid or expired invitation card
  if (error && !data) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-base)", padding: 20 }}>
        <div className="card" style={{ maxWidth: 460, width: "100%", padding: 36, textAlign: "center" }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%", background: "rgba(239, 68, 68, 0.1)", color: "var(--danger)", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
            <AlertTriangle size={26} />
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: "var(--text-primary)" }}>
            Invitation Unavailable
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 24, lineHeight: 1.6 }}>
            {error}
          </p>
          <Link href="/" className="btn btn-secondary" style={{ width: "100%" }}>
            Go to Homepage
          </Link>
        </div>
      </div>
    );
  }

  const isEmailMismatch = Boolean(
    user?.email &&
    invite?.email &&
    user.email.toLowerCase().trim() !== invite.email.toLowerCase().trim()
  );

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-base)", padding: "40px 20px", position: "relative" }}>
      {/* Corner Controls */}
      <div style={{ position: "absolute", top: 20, right: 24 }}>
        <ThemeToggle />
      </div>
      <div
        className="card"
        style={{
          maxWidth: 480,
          width: "100%",
          padding: 36,
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-xl)",
        }}
      >
        {/* Header Org Branding */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          {org?.logo ? (
            <img
              src={org.logo}
              alt={org.name}
              style={{
                width: 56,
                height: 56,
                borderRadius: "var(--radius-md)",
                objectFit: "cover",
                margin: "0 auto 16px auto",
                display: "block",
                border: "1px solid var(--border)",
              }}
            />
          ) : (
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "var(--radius-lg)",
                background: primaryColor,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 24,
                fontWeight: 800,
                color: "#fff",
                margin: "0 auto 16px auto",
                boxShadow: "0 4px 14px rgba(0,0,0,0.15)",
              }}
            >
              {org?.name ? org.name[0].toUpperCase() : <Building2 size={28} />}
            </div>
          )}

          <div style={{ display: "inline-block", padding: "4px 12px", background: "var(--accent-subtle)", color: "var(--accent)", borderRadius: "var(--radius-sm)", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 10 }}>
            {invite?.role || "Member"} Invitation
          </div>

          <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>
            Join {org?.name}
          </h1>
          <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.5 }}>
            You have been invited to collaborate with <strong>{org?.name}</strong>.
          </p>
        </div>

        {/* Global errors & alerts */}
        {error && (
          <div className="alert alert-error mb-4" style={{ padding: "12px 16px", fontSize: 13 }}>
            {error}
          </div>
        )}

        {authError && (
          <div className="alert alert-error mb-4" style={{ padding: "12px 16px", fontSize: 13 }}>
            {authError}
          </div>
        )}

        {/* Success notification */}
        {acceptSuccess && (
          <div className="alert alert-success mb-4" style={{ padding: "12px 16px", fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
            <CheckCircle2 size={16} />
            Invitation accepted! Redirecting to {org?.name}...
          </div>
        )}

        {/* STATE 1: User NOT logged in -> Inline Seamless Authentication Form */}
        {!user ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Mode Switcher Tabs */}
            <div style={{ display: "flex", background: "var(--bg-elevated)", padding: 4, borderRadius: "var(--radius-md)" }}>
              <button
                type="button"
                onClick={() => { setAuthMode("create"); setAuthError(""); }}
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  fontSize: 12,
                  fontWeight: 600,
                  border: "none",
                  borderRadius: "var(--radius-sm)",
                  background: authMode === "create" ? "var(--bg-surface)" : "transparent",
                  color: authMode === "create" ? "var(--text-primary)" : "var(--text-muted)",
                  boxShadow: authMode === "create" ? "var(--shadow-sm)" : "none",
                  cursor: "pointer",
                  transition: "var(--transition)",
                }}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode("signin"); setAuthError(""); }}
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  fontSize: 12,
                  fontWeight: 600,
                  border: "none",
                  borderRadius: "var(--radius-sm)",
                  background: authMode === "signin" ? "var(--bg-surface)" : "transparent",
                  color: authMode === "signin" ? "var(--text-primary)" : "var(--text-muted)",
                  boxShadow: authMode === "signin" ? "var(--shadow-sm)" : "none",
                  cursor: "pointer",
                  transition: "var(--transition)",
                }}
              >
                Already have an account
              </button>
            </div>

            <form onSubmit={handleInlineAuth} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* If creating account, ask for full name */}
              {authMode === "create" && (
                <div className="form-group">
                  <label className="form-label" htmlFor="invite-name">Full Name</label>
                  <div style={{ position: "relative" }}>
                    <User size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
                    <input
                      id="invite-name"
                      type="text"
                      className="form-input"
                      placeholder="Your Full Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      style={{ paddingLeft: 36 }}
                      required
                    />
                  </div>
                </div>
              )}

              {/* Locked Email Address */}
              <div className="form-group">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                  <label className="form-label" style={{ marginBottom: 0 }}>Invited Email</label>
                  <span style={{ fontSize: 11, color: "var(--accent)", display: "flex", alignItems: "center", gap: 4 }}>
                    <Lock size={11} /> Locked to invite
                  </span>
                </div>
                <div style={{ position: "relative" }}>
                  <Mail size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
                  <input
                    type="email"
                    className="form-input"
                    value={invite?.email || ""}
                    readOnly
                    style={{ paddingLeft: 36, background: "var(--bg-elevated)", color: "var(--text-primary)", fontWeight: 500 }}
                  />
                </div>
              </div>

              {/* Password */}
              <div className="form-group">
                <label className="form-label" htmlFor="invite-password">
                  {authMode === "create" ? "Choose Password" : "Enter Password"}
                </label>
                <div style={{ position: "relative" }}>
                  <Lock size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
                  <input
                    id="invite-password"
                    type={showPassword ? "text" : "password"}
                    className="form-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{ paddingLeft: 36, paddingRight: 40 }}
                    required
                  />
                  <button
                    type="button"
                    id="btn-toggle-invite-password"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Action Button */}
              <button
                id="btn-inline-auth-submit"
                type="submit"
                className="btn btn-primary btn-lg"
                disabled={authSubmitting || accepting || acceptSuccess}
                style={{
                  width: "100%",
                  justifyContent: "center",
                  background: primaryColor,
                  borderColor: primaryColor,
                  gap: 8,
                }}
              >
                {authSubmitting || accepting ? (
                  <>
                    <div className="spinner" style={{ width: 16, height: 16 }} />
                    {authMode === "create" ? "Creating account & joining…" : "Verifying & joining…"}
                  </>
                ) : (
                  <>
                    {authMode === "create" ? <UserPlus size={16} /> : <LogIn size={16} />}
                    {authMode === "create" ? `Accept & Join ${org?.name}` : `Sign In & Join ${org?.name}`}
                  </>
                )}
              </button>
            </form>

            {/* Social Authentication Fallbacks */}
            <div className="form-divider" style={{ margin: "4px 0" }}>or continue with</div>

            <div>
              <button
                type="button"
                className="social-btn"
                onClick={() => handleSocialAuth("google")}
                style={{ fontSize: 13, padding: "10px 14px", width: "100%", justifyContent: "center" }}
              >
                <svg viewBox="0 0 24 24" fill="none" style={{ width: 16, height: 16 }}>
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Google
              </button>
            </div>
          </div>
        ) : isEmailMismatch ? (
          /* STATE 2: User logged in with DIFFERENT email -> Universal Identity Confirmation */
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              style={{
                background: "var(--accent-subtle)",
                border: "1px solid var(--border)",
                padding: 16,
                borderRadius: "var(--radius-md)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--accent)", fontWeight: 600, fontSize: 14, marginBottom: 8 }}>
                <ShieldCheck size={18} />
                Invitation Identity
              </div>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: 6 }}>
                This invitation was sent to <strong style={{ color: "var(--text-primary)" }}>{invite?.email}</strong>.
              </p>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5, margin: 0 }}>
                You are currently signed in as <strong style={{ color: "var(--text-primary)" }}>{user.email}</strong>. You can join this workspace with your active account.
              </p>
            </div>

            <button
              id="btn-universal-accept"
              onClick={handleAccept}
              disabled={accepting || acceptSuccess}
              className="btn btn-primary btn-lg"
              style={{
                width: "100%",
                justifyContent: "center",
                gap: 8,
                background: primaryColor,
                borderColor: primaryColor,
              }}
            >
              {accepting ? (
                <>
                  <div className="spinner" style={{ width: 16, height: 16 }} />
                  Joining {org?.name}...
                </>
              ) : (
                <>
                  <UserPlus size={16} />
                  Join {org?.name} as {user.email}
                </>
              )}
            </button>

            <button
              onClick={handleSignOutAndSwitch}
              className="btn btn-secondary"
              style={{ width: "100%", justifyContent: "center", gap: 8 }}
            >
              <LogOut size={16} />
              Switch Account to {invite?.email}
            </button>

            <Link
              href="/dashboard"
              className="btn btn-ghost"
              style={{ width: "100%", justifyContent: "center" }}
            >
              Cancel and Return to Dashboard
            </Link>
          </div>
        ) : (
          /* STATE 3: User logged in with MATCHING email -> One-Click Instant Acceptance */
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ background: "var(--bg-elevated)", padding: 14, borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)", fontSize: 13 }}>
              <span style={{ color: "var(--text-muted)", display: "block", marginBottom: 4 }}>Signed in as:</span>
              <strong style={{ color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 6 }}>
                <Mail size={14} color="var(--accent)" />
                {user.email}
              </strong>
            </div>

            <button
              onClick={handleAccept}
              disabled={accepting || acceptSuccess}
              className="btn btn-primary btn-lg"
              style={{
                width: "100%",
                justifyContent: "center",
                gap: 8,
                background: primaryColor,
                borderColor: primaryColor,
              }}
            >
              {accepting ? (
                <>
                  <div className="spinner" style={{ width: 16, height: 16 }} />
                  Joining {org?.name}...
                </>
              ) : (
                <>
                  Accept Invitation & Enter Workspace
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            <Link
              href="/dashboard"
              className="btn btn-ghost"
              style={{ width: "100%", justifyContent: "center" }}
            >
              Decline & Go to My Dashboard
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
