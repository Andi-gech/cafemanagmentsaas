import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getPublicOrgBySlug, checkUserOrgMembership } from "@/lib/tenant";
import { TenantSignInForm } from "@/components/tenant-sign-in-form";

export default async function TenantSignInPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const org = await getPublicOrgBySlug(orgSlug);

  if (!org) {
    notFound();
  }

  // Check if visitor is already authenticated
  const headerList = await headers();
  const session = await auth.api.getSession({ headers: headerList });

  if (session?.user) {
    const isMember = await checkUserOrgMembership(session.user.id, org.id);
    if (isMember) {
      redirect(`/w/${org.slug}/dashboard`);
    }

    return (
      <TenantSignInForm
        org={org}
        currentUser={{ email: session.user.email, name: session.user.name }}
      />
    );
  }

  return <TenantSignInForm org={org} currentUser={null} />;
}
