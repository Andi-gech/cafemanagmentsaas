import { useState } from "react";
import { UserPlus, Mail, Copy, Check, Clock, Trash2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { HospitalityRole, HOSPITALITY_ROLES, normalizeRole } from "@/lib/features/rbac";

interface InviteManagerProps {
  currentOrg: { id: string; name?: string } | null;
  invitations: any[];
  onInviteSent: () => Promise<void>;
}

export default function InviteManager({ currentOrg, invitations, onInviteSent }: InviteManagerProps) {
  const { locale } = useLanguage();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoles, setInviteRoles] = useState<HospitalityRole[]>(["cashier"]);
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const toggleRole = (r: HospitalityRole) => {
    if (inviteRoles.includes(r)) {
      if (inviteRoles.length > 1) {
        setInviteRoles(inviteRoles.filter((item) => item !== r));
      }
    } else {
      setInviteRoles([...inviteRoles, r]);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg?.id) {
      setError("Please select an organization first.");
      return;
    }
    if (inviteRoles.length === 0) {
      setError("Please select at least one role.");
      return;
    }
    setInviting(true);
    setError("");
    setSuccess("");
    setGeneratedInviteUrl(null);

    try {
      const res = await fetch("/api/organization/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: currentOrg.id,
          email: inviteEmail,
          role: inviteRoles[0],
          roles: inviteRoles,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to send invitation.");
      }

      setSuccess(data.message || `Invitation generated for ${inviteEmail}`);
      if (data.inviteUrl) {
        setGeneratedInviteUrl(data.inviteUrl);
      }
      setInviteEmail("");
      await onInviteSent();
    } catch (err: any) {
      setError(err?.message || "Failed to send invitation.");
    } finally {
      setInviting(false);
    }
  };

  const handleRevokeInvite = async (invitationId: string) => {
    try {
      const res = await fetch(`/api/organization/invite?id=${encodeURIComponent(invitationId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await onInviteSent();
      }
    } catch (e) {
      console.error("Failed to revoke invite:", e);
    }
  };

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">
              <UserPlus size={16} style={{ display: "inline", marginRight: 8, color: "var(--accent)" }} />
              Invite Member
            </div>
            <div className="card-description">
              {currentOrg ? `Send an email invitation with a direct joining link to join ${currentOrg.name}` : "Select an organization first"}
            </div>
          </div>
        </div>
        <form onSubmit={handleInvite}>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {success && <div className="alert alert-success">{success}</div>}
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-group">
              <label className="form-label" htmlFor="invite-email">Email address</label>
              <div style={{ position: "relative" }}>
                <Mail
                  size={15}
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-muted)",
                  }}
                />
                <input
                  id="invite-email"
                  type="email"
                  className="form-input"
                  placeholder="colleague@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  style={{ paddingLeft: 36 }}
                  required
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>{locale === "am" ? "የሰራተኛ የስራ ድርሻዎች (አንድ ወይም ከዚያ በላይ ይምረጡ)" : "Staff Stations & Roles (Select 1 or more)"}</span>
                <span style={{ fontSize: 11, color: "var(--accent)", fontWeight: 600 }}>
                  {inviteRoles.length} {locale === "am" ? "ተመርጧል" : "selected"}
                </span>
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 8, marginTop: 4 }}>
                {(["owner", "manager", "reception", "cashier", "kitchen"] as HospitalityRole[]).map((r) => {
                  const def = HOSPITALITY_ROLES[r];
                  const isChecked = inviteRoles.includes(r);
                  return (
                    <div
                      key={r}
                      onClick={() => toggleRole(r)}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "var(--radius-md)",
                        border: isChecked ? `2px solid ${def?.badgeColor || "var(--accent)"}` : "1px solid var(--border)",
                        background: isChecked ? def?.badgeBg || "var(--bg-card)" : "var(--bg-elevated)",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 10,
                        userSelect: "none",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        style={{ marginTop: 2, accentColor: def?.badgeColor || "var(--accent)", cursor: "pointer" }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-primary)" }}>
                          {locale === "am" ? def?.labelAm : def?.labelEn}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2, lineHeight: 1.3 }}>
                          {locale === "am" ? def?.shortDescAm : def?.shortDescEn}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="card-footer" style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: 12 }}>
            <button id="btn-send-invite" type="submit" className="btn btn-primary btn-sm" disabled={inviting || !currentOrg}>
              {inviting ? <span className="spinner" /> : <Mail size={14} />}
              {inviting ? (locale === "am" ? "ግብዣ በመላክ ላይ…" : "Sending Invitation Email…") : (locale === "am" ? "የኢሜይል ግብዣ ላክ" : "Send Email Invitation")}
            </button>

            {generatedInviteUrl && (
              <div
                style={{
                  padding: 14,
                  background: "var(--accent-subtle)",
                  border: "1px solid var(--border-focus)",
                  borderRadius: "var(--radius-md)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "var(--accent)" }}>
                    Shareable Invite Link
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleCopy(generatedInviteUrl)}
                    style={{ padding: "3px 8px", fontSize: 11, gap: 4 }}
                  >
                    {copiedLink ? <Check size={12} /> : <Copy size={12} />}
                    {copiedLink ? "Copied!" : "Copy Link"}
                  </button>
                </div>
                <input
                  type="text"
                  readOnly
                  value={generatedInviteUrl}
                  className="form-input"
                  style={{ fontSize: 11, fontFamily: "monospace", padding: "6px 10px", background: "var(--bg-elevated)" }}
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  Send this link via Telegram, WhatsApp, or email for one-click onboarding.
                </span>
              </div>
            )}
          </div>
        </form>
      </div>

      {invitations.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Pending Invitations</div>
              <div className="card-description">
                {invitations.length} invite{invitations.length !== 1 ? "s" : ""} awaiting acceptance
              </div>
            </div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {invitations.map((inv: any) => {
              const origin = typeof window !== "undefined" ? window.location.origin : "";
              const link = `${origin}/invite/${inv.id}`;
              return (
                <div
                  key={inv.id}
                  className="member-item"
                  style={{
                    padding: "12px 20px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-primary)" }}>
                      {inv.email}
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 4 }}>
                      {(inv.roles && inv.roles.length > 0 ? inv.roles : [inv.role]).map((rKey: string) => {
                        const norm = normalizeRole(rKey);
                        const rDef = HOSPITALITY_ROLES[norm];
                        return (
                          <span
                            key={norm}
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: "var(--radius-sm)",
                              background: rDef?.badgeBg || "var(--bg-elevated)",
                              color: rDef?.badgeColor || "var(--text-primary)",
                              border: `1px solid ${rDef?.badgeBorder || "currentColor"}`,
                            }}
                          >
                            {locale === "am" ? rDef?.labelAm : rDef?.labelEn || norm}
                          </span>
                        );
                      })}
                      <span style={{ fontSize: 11, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 4 }}>
                        <Clock size={11} />
                        Expires {new Date(inv.expiresAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleCopy(link)}
                      title="Copy Link"
                      style={{ fontSize: 11, gap: 4, padding: "4px 8px" }}
                    >
                      <Copy size={12} />
                      Copy
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleRevokeInvite(inv.id)}
                      title="Revoke Invitation"
                      style={{ color: "var(--danger)", padding: "4px 8px" }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
