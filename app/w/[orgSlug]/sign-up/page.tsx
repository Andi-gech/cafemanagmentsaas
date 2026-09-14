import { notFound } from "next/navigation";
import Link from "next/link";
import { getPublicOrgBySlug } from "@/lib/tenant";
import { Lock, Mail, ArrowRight, Building2, ShieldCheck } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

export default async function TenantSignUpPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const org = await getPublicOrgBySlug(orgSlug);

  if (!org) {
    notFound();
  }

  const primaryColor = org.branding.primaryColor || "var(--accent)";

  return (
    <div className="auth-page" style={{ justifyContent: "center", alignItems: "center", padding: "40px 20px", position: "relative" }}>
      {/* Corner Controls */}
      <div style={{ position: "absolute", top: 20, right: 24 }}>
        <ThemeToggle />
      </div>
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: 460,
          padding: "36px 32px",
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-lg)",
          textAlign: "center",
        }}
      >
        {/* Workspace Brand Logo or Initials */}
        {org.branding.logo ? (
          <img
            src={org.branding.logo}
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
              width: 52,
              height: 52,
              borderRadius: "var(--radius-md)",
              background: primaryColor,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 22,
              fontWeight: 800,
              color: "#fff",
              margin: "0 auto 16px auto",
              boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            }}
          >
            {org.name.slice(0, 1).toUpperCase()}
          </div>
        )}

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "4px 12px",
            background: "var(--accent-subtle)",
            color: "var(--accent)",
            borderRadius: "var(--radius-full)",
            fontSize: 12,
            fontWeight: 600,
            marginBottom: 12,
          }}
        >
          <Lock size={12} />
          <span>Private Workspace · Invitation Only</span>
        </div>

        <h1 style={{ fontSize: 23, fontWeight: 700, letterSpacing: "-0.5px", marginBottom: 8 }}>
          Join {org.name}
        </h1>

        <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: 22 }}>
          <strong>{org.name}</strong> is a private workspace. Team access is by invitation only.
        </p>

        {/* Invitation Help Box */}
        <div
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-md)",
            padding: "16px",
            textAlign: "left",
            marginBottom: 22,
          }}
        >
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "var(--radius-md)",
                background: "var(--accent-subtle)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                color: "var(--accent)",
              }}
            >
              <Mail size={16} />
            </div>
            <div>
              <h4 style={{ fontSize: 13.5, fontWeight: 600, margin: "0 0 3px 0", color: "var(--text-primary)" }}>
                Staff Member? Check your email
              </h4>
              <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
                Open the exact invitation link sent by your administrator to claim your account.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Link
            id="btn-goto-signin"
            href={`/w/${org.slug}/sign-in`}
            className="btn btn-primary btn-lg btn-full"
            style={{
              background: primaryColor,
              borderColor: primaryColor,
              textAlign: "center",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            <span>Sign In to {org.name}</span>
            <ArrowRight size={15} />
          </Link>

          <div
            style={{
              marginTop: 6,
              padding: "12px 14px",
              borderRadius: "var(--radius-md)",
              background: "var(--bg-elevated)",
              fontSize: 12.5,
              color: "var(--text-muted)",
              lineHeight: 1.5,
              textAlign: "center",
              border: "1px solid var(--border-subtle)",
            }}
          >
            Looking to launch a café or restaurant of your own?{" "}
            <Link
              id="btn-create-personal-workspace"
              href="/sign-up"
              style={{ color: "var(--accent)", fontWeight: 600, textDecoration: "underline" }}
            >
              Create a new workspace
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
