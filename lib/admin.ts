import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const envEmails = process.env.SUPER_ADMIN_EMAILS || "";
  const whitelist = envEmails
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return whitelist.includes(email.trim().toLowerCase());
}

/**
 * Server-side guard to strictly validate Super Admin identity.
 * Fails closed if not authenticated or not in whitelist.
 */
export async function validateSuperAdminSession() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.email) {
    return null;
  }

  const isWhitelisted = isSuperAdminEmail(session.user.email);

  if (isWhitelisted) {
    return session;
  }

  return null;
}
