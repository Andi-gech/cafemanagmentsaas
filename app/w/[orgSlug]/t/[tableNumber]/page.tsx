import { redirect } from "next/navigation";

export default async function TableQrMenuRedirect({
  params,
}: {
  params: Promise<{ orgSlug: string; tableNumber: string }>;
}) {
  const { orgSlug, tableNumber } = await params;
  redirect(`/menu/${orgSlug}?table=${tableNumber}`);
}
