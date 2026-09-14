import { redirect } from "next/navigation";

export default async function PublicQrMenuRedirect({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  redirect(`/menu/${orgSlug}`);
}
