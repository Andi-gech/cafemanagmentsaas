"use client";

import { useState } from "react";
import { ExternalLink, Copy, Check, Info } from "lucide-react";

interface WorkspaceAuthLinksProps {
  slug?: string;
  orgName?: string;
}

export default function WorkspaceAuthLinks({ slug, orgName }: WorkspaceAuthLinksProps) {
  const [copiedSignIn, setCopiedSignIn] = useState(false);

  const getBaseOrigin = () => {
    if (typeof window !== "undefined") return window.location.origin;
    return "";
  };

  const tenantSignInUrl = slug ? `${getBaseOrigin()}/w/${slug}/sign-in` : "";

  const handleCopySignIn = () => {
    if (!tenantSignInUrl) return;
    navigator.clipboard.writeText(tenantSignInUrl);
    setCopiedSignIn(true);
    setTimeout(() => setCopiedSignIn(false), 2500);
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">
            <ExternalLink size={16} style={{ display: "inline", marginRight: 8, color: "var(--accent)" }} />
            Workspace Auth Links
          </div>
          <div className="card-description">
            Custom URLs for team members to sign in or view the {orgName || "workspace"} portal.
          </div>
        </div>
      </div>
      <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* 1. Sign In Link */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <label className="form-label" style={{ marginBottom: 0, fontSize: 13, fontWeight: 600 }}>
              Workspace Login Link
            </label>
            <button
              type="button"
              id="btn-copy-signin-link"
              className="btn btn-secondary btn-sm"
              onClick={handleCopySignIn}
              disabled={!tenantSignInUrl}
              style={{ padding: "3px 10px", fontSize: 11, gap: 4 }}
            >
              {copiedSignIn ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
              {copiedSignIn ? "Copied!" : "Copy Login Link"}
            </button>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              type="text"
              readOnly
              value={tenantSignInUrl}
              className="form-input"
              style={{ fontSize: 11, fontFamily: "monospace", background: "var(--bg-elevated)" }}
              onClick={(e) => (e.target as HTMLInputElement).select()}
            />
            {tenantSignInUrl && (
              <a
                href={tenantSignInUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ padding: "0 10px", display: "flex", alignItems: "center", justifyContent: "center" }}
                title="Open login page in new tab"
              >
                <ExternalLink size={14} />
              </a>
            )}
          </div>
          <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
            Share this direct portal URL with existing members to sign in to this workspace.
          </span>
        </div>

        {/* 2. Team Ingress Notice */}
        <div style={{ padding: 12, borderRadius: "var(--radius-md)", background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
          <Info size={14} style={{ color: "var(--accent)", display: "inline", verticalAlign: "middle", marginRight: 6 }} />
          <strong>Adding new team members?</strong> Direct public registration is disabled to protect company data. Use the <strong>Invite Member</strong> section below to generate secure invitation links for your team.
        </div>
      </div>
    </div>
  );
}
