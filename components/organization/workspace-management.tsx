"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, Plus, Lock, Crown, Sparkles, Trash2 } from "lucide-react";
import { SUBSCRIPTION_CONFIG } from "@/config/subscriptions";

interface WorkspaceManagementProps {
  organizations: any[];
  currentOrg: any;
  activeOrgId: string | null;
  isPro: boolean;
  canCreateOrganization?: boolean;
  accountType?: string;
  onSwitchOrg: (orgId: string) => Promise<void>;
  onOrgCreated: () => Promise<void>;
}

export default function WorkspaceManagement({
  organizations,
  currentOrg,
  activeOrgId,
  isPro,
  canCreateOrganization = true,
  accountType = "founder",
  onSwitchOrg,
  onOrgCreated,
}: WorkspaceManagementProps) {
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");
  const [activatingFounder, setActivatingFounder] = useState(false);
  const [activateFounderMsg, setActivateFounderMsg] = useState("");

  const handleActivateFounder = async () => {
    setActivatingFounder(true);
    setActivateFounderMsg("");
    try {
      const res = await fetch("/api/user/activate-founder", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to activate founder capabilities.");
      }
      setActivateFounderMsg("Founder capabilities activated! You can now create your own organization.");
      await onOrgCreated();
    } catch (err: any) {
      setActivateFounderMsg(err?.message || "Failed to activate founder capabilities.");
    } finally {
      setActivatingFounder(false);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");
    setCreateSuccess("");
    try {
      const res = await fetch("/api/organization/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName,
          slug: orgSlug || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create organization.");
      }

      setCreateSuccess(`Organization "${orgName}" created successfully!`);
      setOrgName("");
      setOrgSlug("");
      await onOrgCreated();
    } catch (err: any) {
      setCreateError(err?.message || "Failed to create organization.");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteOrganization = async (orgId: string, name: string) => {
    const input = window.prompt(
      `DANGER: You are about to permanently delete "${name}". All tables, orders, staff records, and custom settings will be destroyed.\n\nPlease type "${name}" to confirm:`
    );
    if (!input || input.trim() !== name) {
      if (input !== null) {
        alert("Deletion cancelled: The organization name did not match.");
      }
      return;
    }
    try {
      const res = await fetch(
        `/api/organization/create?organizationId=${encodeURIComponent(orgId)}&confirmation=${encodeURIComponent(input.trim())}`,
        {
          method: "DELETE",
        }
      );
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to delete organization");
      } else {
        window.location.href = "/dashboard";
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      {/* Left Card: Member Scoped Notice OR Create Organization OR Pro Upgrade Lock */}
      {canCreateOrganization === false ? (
        <div
          className="card"
          style={{
            background: "linear-gradient(135deg, var(--bg-card) 0%, rgba(100, 116, 139, 0.05) 100%)",
            border: "1px solid var(--border-subtle)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div className="card-header">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%" }}>
              <div>
                <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Building2 size={16} color="var(--accent)" />
                  Team Member Account
                </div>
                <div className="card-description">Scoped to invited client and team workspaces</div>
              </div>
              <span className="badge badge-gray">Invited Member</span>
            </div>
          </div>

          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {activateFounderMsg && (
              <div className={`alert ${activateFounderMsg.includes("activated") ? "alert-success" : "alert-error"}`}>
                {activateFounderMsg}
              </div>
            )}
            <div
              style={{
                padding: "16px 20px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-primary)" }}>
                Workspace Provisioning Restricted
              </div>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5, margin: 0 }}>
                Your account joined via an organization invitation. As an invited team member, you have access to collaborate in your invited workspaces, but cannot spawn independent company workspaces or trigger separate free trials.
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>
                Need to launch your own business or company?
              </div>
              <p style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.5, margin: 0 }}>
                You can activate founder capabilities on your existing single identity. This unlocks independent company workspace creation without creating a duplicate account or switching logins.
              </p>
            </div>
          </div>

          <div className="card-footer" style={{ borderTop: "1px solid var(--border-subtle)", padding: "16px 24px" }}>
            <button
              id="btn-activate-founder"
              type="button"
              className="btn btn-primary"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={handleActivateFounder}
              disabled={activatingFounder}
            >
              {activatingFounder ? <span className="spinner" /> : <Sparkles size={15} />}
              {activatingFounder ? "Activating…" : "Activate Founder Capabilities"}
            </button>
          </div>
        </div>
      ) : !isPro && organizations.length >= 1 ? (
        <div
          className="card"
          style={{
            background: "linear-gradient(135deg, var(--bg-card) 0%, var(--accent-subtle) 100%)",
            border: "1px solid var(--accent-glow)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div className="card-header">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%" }}>
              <div>
                <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Lock size={16} color="var(--accent)" />
                  Create Additional Workspace
                </div>
                <div className="card-description">Multi-tenant workspace capability</div>
              </div>
              <span className="badge badge-purple">Pro Feature</span>
            </div>
          </div>

          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              style={{
                padding: "16px 20px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                <Crown size={16} color="var(--warning)" />
                1 of 1 Workspaces Used (Free Trial)
              </div>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5, margin: 0 }}>
                Your Free 7-Day Trial includes 1 primary branch workspace (automatically created for you during registration).
                To create and manage additional branch locations or hotels, upgrade to a Pro plan.
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                Eligible Plans with Unlimited Workspaces:
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div style={{ padding: "12px 14px", borderRadius: "var(--radius-md)", background: "var(--accent-subtle)", border: "1px solid var(--accent-glow)" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>{SUBSCRIPTION_CONFIG.plans.monthly.name}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)", marginTop: 2 }}>{SUBSCRIPTION_CONFIG.plans.monthly.currencySymbol}{SUBSCRIPTION_CONFIG.plans.monthly.price}/mo</div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>Unlimited workspaces</div>
                </div>
                <div style={{ padding: "12px 14px", borderRadius: "var(--radius-md)", background: "rgba(139, 92, 246, 0.08)", border: "1px solid rgba(139, 92, 246, 0.25)" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--purple)" }}>{SUBSCRIPTION_CONFIG.plans.yearly.name}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)", marginTop: 2 }}>{SUBSCRIPTION_CONFIG.plans.yearly.currencySymbol}{SUBSCRIPTION_CONFIG.plans.yearly.price}/yr</div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                    Save {SUBSCRIPTION_CONFIG.plans.yearly.currencySymbol}{SUBSCRIPTION_CONFIG.plans.monthly.price * 12 - SUBSCRIPTION_CONFIG.plans.yearly.price}/yr
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="card-footer" style={{ borderTop: "1px solid var(--border-subtle)", padding: "16px 24px" }}>
            <Link href="/billing" className="btn btn-primary" style={{ width: "100%", justifyContent: "center" }}>
              <Sparkles size={15} />
              Upgrade to Pro to Create More Workspaces
            </Link>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%" }}>
              <div>
                <div className="card-title">
                  <Building2 size={16} style={{ display: "inline", marginRight: 8, color: "var(--accent)" }} />
                  Create Organization
                </div>
                <div className="card-description">Set up a new workspace for another company or project</div>
              </div>
              <span className="badge badge-blue">Unlimited Pro</span>
            </div>
          </div>
          <form onSubmit={handleCreateOrg}>
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {createSuccess && <div className="alert alert-success">{createSuccess}</div>}
              {createError && <div className="alert alert-error">{createError}</div>}

              <div className="form-group">
                <label className="form-label" htmlFor="org-name">Organization name</label>
                <input
                  id="org-name"
                  type="text"
                  className="form-input"
                  placeholder="Acme Corp"
                  value={orgName}
                  onChange={(e) => {
                    setOrgName(e.target.value);
                    setOrgSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
                  }}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="org-slug">Slug</label>
                <input
                  id="org-slug"
                  type="text"
                  className="form-input"
                  placeholder="acme-corp"
                  value={orgSlug}
                  onChange={(e) => setOrgSlug(e.target.value)}
                />
                <span className="form-hint">Used in URLs and workspace routes.</span>
              </div>
            </div>
            <div className="card-footer">
              <button id="btn-create-org" type="submit" className="btn btn-primary btn-sm" disabled={creating}>
                {creating ? <span className="spinner" /> : <Plus size={14} />}
                {creating ? "Creating…" : "Create organization"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Right Card: Organizations List */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%" }}>
            <div>
              <div className="card-title">Your Workspaces</div>
              <div className="card-description">All company workspaces linked to your account</div>
            </div>
            <span className={`badge ${isPro ? "badge-blue" : "badge-green"}`}>
              {isPro ? "Unlimited Allowed" : `${organizations.length} / 1 (Free Trial)`}
            </span>
          </div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {organizations.length === 0 ? (
            <div className="empty-state" style={{ padding: "32px 20px" }}>
              <div className="empty-state-icon">
                <Building2 size={28} />
              </div>
              <div className="empty-state-title">No workspaces found</div>
              <div className="empty-state-desc">Create your first organization workspace using the form.</div>
            </div>
          ) : (
            organizations.map((org: any) => {
              const isActive = (currentOrg?.id === org.id) || (activeOrgId === org.id);
              return (
                <div
                  key={org.id}
                  className="member-item"
                  style={{
                    padding: "16px 24px",
                    background: isActive ? "var(--accent-subtle)" : "transparent",
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: "var(--radius-md)",
                      background: "var(--gradient-brand)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 16,
                      fontWeight: 700,
                      color: "#fff",
                      flexShrink: 0,
                    }}
                  >
                    {org.name?.[0]?.toUpperCase()}
                  </div>
                  <div className="member-info">
                    <div className="member-name" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {org.name}
                      {isActive && (
                        <span className="badge badge-green" style={{ fontSize: 10, padding: "2px 6px" }}>
                          Active
                        </span>
                      )}
                    </div>
                    <div className="member-email">/{org.slug}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {!isActive && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onSwitchOrg(org.id)}
                      >
                        Switch
                      </button>
                    )}
                    {org.role === "owner" && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleDeleteOrganization(org.id, org.name)}
                        title="Permanently Delete Workspace (Owner only)"
                        style={{ color: "var(--danger)", padding: "6px 8px" }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
