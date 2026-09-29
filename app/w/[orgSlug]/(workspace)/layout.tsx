import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/tenant";
import { TenantProvider } from "@/components/tenant-provider";
import { BrandingProvider } from "@/components/branding-provider";
import Sidebar from "@/components/sidebar";
import TutorialModal from "@/components/tutorial-modal";
import EmailVerificationGate from "@/components/email-verification-gate";
import RoleGate from "@/components/role-gate";
import BillingGracePeriodBanner from "@/components/billing-grace-period-banner";

import { headers } from "next/headers";

export default async function ScopedWorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const tenantContext = await getTenantContext(orgSlug);

  if (!tenantContext) {
    redirect(`/w/${orgSlug}/sign-in`);
  }

  const headerList = await headers();
  const search = headerList.get("x-search") || "";
  const isChapaPaymentReturn = search.includes("payment=chapa_success") || search.includes("tx_ref=");

  // Force email verification for all users (unless actively returning from a payment gateway)
  if (tenantContext.user.emailVerified === false && !isChapaPaymentReturn) {
    return (
      <EmailVerificationGate
        userEmail={tenantContext.user.email}
        userName={tenantContext.user.name}
      />
    );
  }

  const branding = tenantContext.org.branding;
  const primary = branding?.themeColor || "#36c819";
  const secondary = branding?.secondaryColor || "#8b5cf6";

  let hex = primary.replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const r = parseInt(hex.substring(0, 2), 16) || 54;
  const g = parseInt(hex.substring(2, 4), 16) || 200;
  const b = parseInt(hex.substring(4, 6), 16) || 25;

  let shex = secondary.replace("#", "");
  if (shex.length === 3) shex = hex.split("").map((c) => c + c).join("");
  const sr = parseInt(shex.substring(0, 2), 16) || 139;
  const sg = parseInt(shex.substring(2, 4), 16) || 92;
  const sb = parseInt(shex.substring(4, 6), 16) || 246;

  const serverThemeCss = `
    :root, [data-theme="dark"], [data-theme="light"] {
      --accent: ${primary};
      --accent-hover: #2ea114;
      --border-focus: ${primary};
      --accent-glow: rgba(${r}, ${g}, ${b}, 0.25);
      --accent-subtle: rgba(${r}, ${g}, ${b}, 0.08);
      --gradient-brand: linear-gradient(135deg, ${primary} 0%, rgba(${r}, ${g}, ${b}, 0.8) 100%);
      --purple: ${secondary};
      --purple-subtle: rgba(${sr}, ${sg}, ${sb}, 0.1);
    }
  `;

  return (
    <TenantProvider value={tenantContext}>
      <BrandingProvider initialBranding={tenantContext.org.branding as any}>
        <style dangerouslySetInnerHTML={{ __html: serverThemeCss }} />
        <div className="app-shell">
          <Sidebar />
          <TutorialModal />
        <div className="main-content">
            <BillingGracePeriodBanner />
            <RoleGate
              userRole={tenantContext.membership.role}
              userRoles={tenantContext.membership.roles}
              isSuperAdmin={Boolean(tenantContext.user.isSuperAdmin)}
              orgSlug={orgSlug}
            >
              {children}
            </RoleGate>
          </div>
        </div>
      </BrandingProvider>
    </TenantProvider>
  );
}

