"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Header from "@/components/header";
import { authClient } from "@/lib/auth-client";
import { useBranding } from "@/components/branding-provider";
import { useTenant } from "@/components/tenant-provider";
import { useLanguage } from "@/lib/i18n";
import { Palette, UserPlus, Building2 } from "lucide-react";

import BrandingSettings from "@/components/organization/branding-settings";
import WorkspaceAuthLinks from "@/components/organization/workspace-auth-links";
import InviteManager from "@/components/organization/invite-manager";
import MemberManagement from "@/components/organization/member-management";
import WorkspaceManagement from "@/components/organization/workspace-management";
import StaffManagement from "@/components/organization/staff-management";
import PromoManagement from "@/components/organization/promo-management";

function OrganizationPageContent() {
  const { locale, t } = useLanguage();
  const { data: session } = authClient.useSession();
  const { branding, refreshBranding } = useBranding();
  const tenant = useTenant();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [activeTab, setActiveTab] = useState<"branding" | "members" | "workspaces" | "team" | "promos">(
    tabParam === "workspaces" || tabParam === "members" ? tabParam : "branding"
  );

  useEffect(() => {
    if (tabParam === "workspaces" || tabParam === "members" || tabParam === "branding" || tabParam === "team") {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const [organizations, setOrganizations] = useState<any[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(tenant?.org?.id || null);
  const [, setLoadingOrgs] = useState(true);

  // Subscriptions & Members state
  const [subData, setSubData] = useState<any>(null);
  const [membersList, setMembersList] = useState<any[]>([]);
  const [invitationsList, setInvitationsList] = useState<any[]>([]);
  const [canCreateOrganization, setCanCreateOrganization] = useState<boolean>(true);
  const [accountType, setAccountType] = useState<string>("founder");

  // Safe fallback hooks from better-auth client
  const activeOrgHook = (authClient as any).useActiveOrganization?.() ?? { data: null };
  const listOrgsHook = (authClient as any).useListOrganizations?.() ?? { data: [] };

  const fetchOrgs = useCallback(async () => {
    try {
      const res = await fetch("/api/organization/list");
      if (res.ok) {
        const data = await res.json();
        if (typeof data.canCreateOrganization === "boolean") {
          setCanCreateOrganization(data.canCreateOrganization);
        }
        if (data.accountType) {
          setAccountType(data.accountType);
        }
        if (Array.isArray(data.organizations)) {
          setOrganizations(data.organizations);
          // Only fallback to session cookie or first org if not strictly scoped by URL TenantProvider
          if (!tenant?.org?.id) {
            setActiveOrgId(data.activeOrganizationId || data.organizations[0]?.id || null);
          }
          return;
        }
      }
    } catch (err) {
      console.error("Failed to load organizations:", err);
    }
    const hookData = listOrgsHook?.data;
    if (Array.isArray(hookData) && hookData.length > 0) {
      const flattened = hookData.map((o: any) => (Array.isArray(o) ? o[0] : o)).filter(Boolean);
      setOrganizations(flattened);
      if (!tenant?.org?.id) {
        setActiveOrgId(activeOrgHook?.data?.id || flattened[0]?.id);
      }
    }
  }, [listOrgsHook?.data, activeOrgHook?.data?.id, tenant?.org?.id]);

  useEffect(() => {
    fetchOrgs().finally(() => setLoadingOrgs(false));
  }, [fetchOrgs]);

  // Sovereign URL Precedence: URL tenant context strictly overrides secondary session states
  const currentOrg =
    tenant?.org ||
    organizations.find((o) => o.id === activeOrgId) ||
    organizations[0] ||
    activeOrgHook?.data ||
    (branding?.id ? { id: branding.id, name: branding.name, slug: (branding as any).slug } : null);

  const resolvedOrgId = currentOrg?.id;

  useEffect(() => {
    if (!resolvedOrgId) return;
    fetch(`/api/subscriptions?organizationId=${encodeURIComponent(resolvedOrgId)}`, {
      headers: { "x-organization-id": resolvedOrgId },
    })
      .then((res) => res.json())
      .then((data) => setSubData(data))
      .catch(() => {});
  }, [resolvedOrgId]);

  const currentPlan = tenant?.subscription?.plan || subData?.subscription?.plan || "free";
  const isPro = currentPlan !== "free";

  const fetchMembersAndInvites = useCallback(async () => {
    if (!resolvedOrgId) return;
    try {
      const res = await fetch(`/api/organization/members?organizationId=${encodeURIComponent(resolvedOrgId)}`, {
        headers: { "x-organization-id": resolvedOrgId },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.members)) setMembersList(data.members);
        if (Array.isArray(data.invitations)) setInvitationsList(data.invitations);
      }
    } catch (e) {
      console.error("Failed to load members:", e);
    }
  }, [resolvedOrgId]);

  useEffect(() => {
    fetchMembersAndInvites();
  }, [fetchMembersAndInvites]);

  const handleSwitchOrg = async (orgId: string) => {
    try {
      try {
        (authClient as any).organization?.setActive?.({ organizationId: orgId });
      } catch {}

      await fetch("/api/organization/set-active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: orgId }),
      });

      // Navigate directly to the target workspace URL
      const target = organizations.find((o) => o.id === orgId);
      if (target?.slug) {
        window.location.href = `/w/${target.slug}/organization`;
        return;
      }
    } catch (err) {
      console.error("Error switching organization:", err);
    }
    window.location.reload();
  };

  const members = membersList.length > 0 ? membersList : (currentOrg?.members ?? []);
  const currentUserId = session?.user?.id;
  const myMembership = members.find(
    (m: any) => String(m.user?.id) === currentUserId || String(m.userId) === currentUserId
  );
  const myRole = tenant?.membership?.role || myMembership?.role || "member";
  const isOwner = myRole === "owner";
  const isAdmin = myRole === "admin" || isOwner;

  return (
    <>
      <Header
        title={locale === "am" ? "ድርጅት" : "Organization"}
        subtitle={locale === "am" ? "የድርጅትዎን ቅንብሮች፣ አርማ እና ቡድን ያስተዳድሩ" : "Manage your company settings, branding & team"}
      />
      <div className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-header-title">
              {currentOrg?.name
                ? (locale === "am" ? `${currentOrg.name} የስራ ቦታ` : `${currentOrg.name} Workspace`)
                : (locale === "am" ? "የድርጅት የስራ ቦታ" : "Organization Workspace")}
            </h1>
            <p className="page-header-desc">
              {locale === "am"
                ? "አርማዎን፣ የገጽታ ቀለምዎን ያብጁ፣ የቡድን አባላትን ይጋብዙ እና ድርጅትዎን ያስተዳድሩ"
                : "Customize your logo, theme color, invite team members, and manage your organization"}
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="settings-tabs mb-6" style={{ display: "flex", gap: 8, marginBottom: 24 }}>
          <button
            className={`settings-tab ${activeTab === "branding" ? "active" : ""}`}
            onClick={() => setActiveTab("branding")}
          >
            <Palette size={15} style={{ marginRight: 6 }} />
            {locale === "am" ? "አርማ እና ከለር" : "Logo & Theme"}
          </button>
          <button
            className={`settings-tab ${activeTab === "members" ? "active" : ""}`}
            onClick={() => setActiveTab("members")}
          >
            <UserPlus size={15} style={{ marginRight: 6 }} />
            {locale === "am" ? `የቡድን አባላት (${members.length})` : `Team Members (${members.length})`}
          </button>
          <button
            className={`settings-tab ${activeTab === "team" ? "active" : ""}`}
            onClick={() => setActiveTab("team")}
          >
            <UserPlus size={15} style={{ marginRight: 6 }} />
            {locale === "am" ? "የሞባይል አባላት" : "Mobile App Team"}
          </button>
          <button
            className={`settings-tab ${activeTab === "workspaces" ? "active" : ""}`}
            onClick={() => setActiveTab("workspaces")}
          >
            <Building2 size={15} style={{ marginRight: 6 }} />
            {locale === "am" ? `ሁሉም የስራ ቦታዎች (${organizations.length})` : `All Workspaces (${organizations.length})`}
          </button>
          <button
            className={`settings-tab ${activeTab === "promos" ? "active" : ""}`}
            onClick={() => setActiveTab("promos")}
          >
            <Palette size={15} style={{ marginRight: 6 }} />
            {locale === "am" ? "የቅናሽ ኮዶች" : "Promo Codes"}
          </button>
        </div>

        {/* Tab 1: Branding & Theme */}
        {activeTab === "branding" && <BrandingSettings currentOrg={currentOrg} />}

        {/* Tab 2: Members & Invitations */}
        {activeTab === "members" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <WorkspaceAuthLinks slug={currentOrg?.slug} orgName={currentOrg?.name} />
              <InviteManager
                currentOrg={currentOrg}
                invitations={invitationsList}
                onInviteSent={fetchMembersAndInvites}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <MemberManagement
                currentOrg={currentOrg}
                members={members}
                currentUserId={currentUserId}
                isOwner={isOwner}
                isAdmin={isAdmin}
                onRefresh={fetchMembersAndInvites}
              />
            </div>
          </div>
        )}

        {/* Tab 4: Promos */}
        {activeTab === "team" && (
          <StaffManagement />
        )}
        
        {/* Tab 4: Promos */}
        {activeTab === "promos" && (
          <PromoManagement currentOrg={currentOrg} isOwner={isOwner} />
        )}

        {/* Tab 4: Promos */}
        
        
        

        {/* Tab 3: Workspaces Management */}
        {activeTab === "workspaces" && (
          <WorkspaceManagement
            organizations={organizations}
            currentOrg={currentOrg}
            activeOrgId={resolvedOrgId || activeOrgId}
            isPro={isPro}
            canCreateOrganization={canCreateOrganization}
            accountType={accountType}
            onSwitchOrg={handleSwitchOrg}
            onOrgCreated={async () => {
              await refreshBranding();
              await fetchOrgs();
            }}
          />
        )}

        {/* Tab 4: Promos */}
        
        
        
      </div>
    </>
  );
}

export default function ScopedOrganizationPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", height: "60vh", alignItems: "center", justifyContent: "center" }}>
          <div className="spinner" style={{ width: 32, height: 32 }} />
        </div>
      }
    >
      <OrganizationPageContent />
    </Suspense>
  );
}







