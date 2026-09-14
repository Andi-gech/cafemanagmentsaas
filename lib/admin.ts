import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const envEmails = process.env.SUPER_ADMIN_EMAILS || "";
  const whitelist = envEmails
    .split(",")
    .map((e) => e.trim().toLowerCase().replace(/^["']|["']$/g, ""))
    .filter(Boolean);

  return whitelist.includes(email.trim().toLowerCase());
}

/**
 * Server-side guard to strictly validate Super Admin identity.
 * Fails closed if not authenticated or not in whitelist.
 * Automatically synchronizes role: "admin" in MongoDB so Better Auth's
 * built-in impersonation and admin permissions succeed.
 */
export async function validateSuperAdminSession() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.email) {
    return null;
  }

  const isWhitelisted = isSuperAdminEmail(session.user.email);
  const hasAdminRole = session.user.role === "admin";

  if (isWhitelisted || hasAdminRole) {
    // If whitelisted, ensure DB record has role: "admin" so Better Auth checks succeed
    if (session.user.role !== "admin") {
      try {
        const db = await getDb();
        const userConditions: any[] = [{ email: session.user.email.toLowerCase() }];
        if (session.user.id) {
          userConditions.push({ id: session.user.id });
          if (ObjectId.isValid(session.user.id)) {
            userConditions.push({ _id: new ObjectId(session.user.id) });
          }
        }
        await db.collection("user").updateOne(
          { $or: userConditions },
          { $set: { role: "admin", updatedAt: new Date() } }
        );
        (session.user as any).role = "admin";
      } catch (err) {
        console.error("[validateSuperAdminSession] Role sync error:", err);
      }
    }
    return session;
  }

  return null;
}

