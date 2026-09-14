"use client";

import { useState } from "react";
import { Crown, UserMinus, LogOut, UserPlus, SlidersHorizontal, Check, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { HospitalityRole, HOSPITALITY_ROLES, normalizeRole } from "@/lib/features/rbac";

interface MemberManagementProps {
  currentOrg: { id: string; name?: string } | null;
  members: any[];
  currentUserId?: string;
  isOwner: boolean;
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
}

const renderRoleBadge = (role: string, locale: string) => {
  const rKey = normalizeRole(role);
  const rDef = HOSPITALITY_ROLES[rKey];
  if (!rDef) {
    return (
      <span className="badge" style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}>
        {role}
      </span>
    );
  }
  return (
    <span
      style={{
        fontSize: 11,
        fontWeight: 700,
        padding: "2px 8px",
        borderRadius: "var(--radius-sm)",
        background: rDef.badgeBg,
        color: rDef.badgeColor,
        border: `1px solid ${rDef.badgeBorder}`,
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        textTransform: "capitalize",
      }}
    >
      {locale === "am" ? rDef.labelAm : rDef.labelEn}
    </span>
  );
};

export default function MemberManagement({
  currentOrg,
  members,
  currentUserId,
  isOwner,
  isAdmin,
  onRefresh,
}: MemberManagementProps) {
  const { locale } = useLanguage();
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [tempRoles, setTempRoles] = useState<HospitalityRole[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);
  const handleRemoveMember = async (memberId: string, isSelf = false) => {
    if (!currentOrg?.id) return;
    const confirmMsg = isSelf
      ? "Are you sure you want to leave this workspace?"
      : "Are you sure you want to remove this member?";
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await fetch(
        `/api/organization/members?organizationId=${encodeURIComponent(currentOrg.id)}&memberId=${encodeURIComponent(memberId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to remove member");
      } else {
        if (isSelf) {
          window.location.href = "/dashboard";
        } else {
          await onRefresh();
        }
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleStartEdit = (member: any) => {
    setEditingMemberId(member.id);
    const currentRoles = (member.roles && member.roles.length > 0)
      ? member.roles.map((r: string) => normalizeRole(r))
      : [normalizeRole(member.role)];
    setTempRoles(currentRoles);
  };

  const handleToggleTempRole = (r: HospitalityRole) => {
    if (tempRoles.includes(r)) {
      if (tempRoles.length > 1) {
        setTempRoles(tempRoles.filter((item) => item !== r));
      }
    } else {
      setTempRoles([...tempRoles, r]);
    }
  };

  const handleSaveRoles = async (memberId: string) => {
    if (!currentOrg?.id || tempRoles.length === 0) return;
    setSavingRoles(true);
    try {
      const res = await fetch("/api/organization/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: currentOrg.id,
          memberId,
          newRoles: tempRoles,
          action: "change_role",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to update roles");
      } else {
        setEditingMemberId(null);
        await onRefresh();
      }
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSavingRoles(false);
    }
  };

  const handleTransferOwnership = async (memberId: string, memberName: string) => {
    if (!currentOrg?.id) return;
    if (
      !window.confirm(
        `Are you sure you want to transfer primary workspace ownership to "${memberName}"? You will be demoted to an Admin.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch("/api/organization/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: currentOrg.id,
          memberId,
          action: "transfer_ownership",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to transfer ownership");
      } else {
        alert("Ownership successfully transferred.");
        await onRefresh();
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">Members — {currentOrg?.name || "Workspace"}</div>
          <div className="card-description">{members.length} member{members.length !== 1 ? "s" : ""} enrolled</div>
        </div>
      </div>
      {members.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <UserPlus size={28} />
          </div>
          <div className="empty-state-title">No members yet</div>
          <div className="empty-state-desc">Invite your first team member using the invite form.</div>
        </div>
      ) : (
        <div className="card-body" style={{ padding: 0 }}>
          {members.map((member: any, i: number) => {
            const isTargetSelf =
              String(member.user?.id) === currentUserId ||
              String(member.userId) === currentUserId;
            const isTargetOwner = member.role === "owner";
            const isTargetAdmin = member.role === "admin";

            return (
              <div
                key={member.id || i}
                className="member-item"
                style={{
                  padding: "14px 24px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div className="avatar avatar-sm">
                    {member.user?.name?.[0]?.toUpperCase() || "U"}
                  </div>
                  <div className="member-info">
                    <div
                      className="member-name"
                      style={{ display: "flex", alignItems: "center", gap: 6 }}
                    >
                      {member.user?.name || "Member"}
                      {isTargetSelf && (
                        <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                          (You)
                        </span>
                      )}
                    </div>
                    <div className="member-email">{member.user?.email}</div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {editingMemberId === member.id ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    {(["manager", "reception", "cashier", "kitchen"] as HospitalityRole[]).map((r) => {
                      const isChecked = tempRoles.includes(r);
                      const def = HOSPITALITY_ROLES[r];
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleToggleTempRole(r)}
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "3px 8px",
                            borderRadius: "var(--radius-sm)",
                            border: isChecked ? `1.5px solid ${def.badgeColor}` : "1px solid var(--border)",
                            background: isChecked ? def.badgeBg : "var(--bg-elevated)",
                            color: isChecked ? def.badgeColor : "var(--text-muted)",
                            cursor: "pointer",
                          }}
                        >
                          {isChecked ? "✓ " : "+ "}{locale === "am" ? def.labelAm : def.labelEn}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleSaveRoles(member.id)}
                      disabled={savingRoles}
                      style={{ fontSize: 11, padding: "3px 10px", height: "auto" }}
                    >
                      {savingRoles ? "..." : (locale === "am" ? "አስቀምጥ" : "Save")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditingMemberId(null)}
                      style={{ fontSize: 11, padding: "3px 6px", height: "auto" }}
                    >
                      {locale === "am" ? "ተመለስ" : "Cancel"}
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
                      {(member.roles && member.roles.length > 0 ? member.roles : [member.role]).map((r: string) => (
                        <span key={r}>{renderRoleBadge(r, locale)}</span>
                      ))}
                    </div>

                    {/* Owner Controls: Promote/Demote, Transfer Ownership, Remove */}
                    {isOwner && !isTargetSelf && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleStartEdit(member)}
                          title="Edit Assigned Roles"
                          style={{
                            fontSize: 11,
                            padding: "4px 8px",
                            gap: 4,
                            borderRadius: "var(--radius-sm)",
                            border: "1px solid var(--border)",
                            color: "var(--text-primary)",
                          }}
                        >
                          <SlidersHorizontal size={12} />
                          {locale === "am" ? "ድርሻ አርትዕ" : "Edit Roles"}
                        </button>

                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            handleTransferOwnership(
                              member.id,
                              member.user?.name || member.user?.email
                            )
                          }
                          title="Transfer Legal Ownership"
                          style={{ color: "var(--warning)", padding: "4px 8px" }}
                        >
                          <Crown size={14} />
                        </button>

                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleRemoveMember(member.id, false)}
                          title="Remove Member"
                          style={{ color: "var(--danger)", padding: "4px 8px" }}
                        >
                          <UserMinus size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                  {/* Admin Controls (Cannot remove Admins or Owner) */}
                  {!isOwner && isAdmin && !isTargetSelf && !isTargetOwner && !isTargetAdmin && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleRemoveMember(member.id, false)}
                      title="Remove Member"
                      style={{ color: "var(--danger)", padding: "4px 8px" }}
                    >
                      <UserMinus size={14} />
                    </button>
                  )}

                  {/* Self Voluntary Leave (Non-owners only) */}
                  {isTargetSelf && !isOwner && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleRemoveMember(member.id, true)}
                      title="Leave Workspace"
                      style={{
                        color: "var(--danger)",
                        fontSize: 12,
                        padding: "4px 8px",
                        gap: 4,
                      }}
                    >
                      <LogOut size={13} />
                      Leave
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
