import { getDb } from "@/lib/mongodb";
import { randomUUID } from "crypto";

export type AuditCategory =
  | "security"
  | "tenants"
  | "billing"
  | "broadcasts"
  | "system";

export interface AuditLogEntry {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  category: AuditCategory;
  targetType: "user" | "organization" | "subscription" | "system" | "broadcast" | "payment";
  targetId?: string;
  targetName?: string;
  metadata?: Record<string, any>;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
}

/**
 * Record an administrative action into the audit trail.
 * Fire-and-forget safe (does not break caller on logging failure).
 */
export async function recordAdminAuditLog(
  entry: Omit<AuditLogEntry, "id" | "createdAt">
): Promise<string | null> {
  try {
    const db = await getDb();
    const id = randomUUID();
    const doc: AuditLogEntry = {
      ...entry,
      id,
      createdAt: new Date(),
    };

    await db.collection("admin_audit_logs").insertOne(doc as any);
    return id;
  } catch (err) {
    console.error("[AuditLog] Failed to record admin audit event:", err);
    return null;
  }
}
