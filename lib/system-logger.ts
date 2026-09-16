import { getDb } from "@/lib/mongodb";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";
import { logger } from "@/lib/winston";

export { logger };

export type SystemLogModule =
  | "ORDERS"
  | "CASH_FLOW"
  | "INVENTORY"
  | "MENU"
  | "RESERVATIONS"
  | "TABLES_ROOMS"
  | "MEMBERS_RBAC"
  | "ORGANIZATION"
  | "BILLING"
  | "AUTH"
  | "ADMIN"
  | "SERVICE"
  | "SYSTEM";

export type SystemLogStatus =
  | "SUCCESS"
  | "FAILED"
  | "WARNING"
  | "UNAUTHORIZED"
  | "BLOCKED";

export interface SystemActivityLog {
  id: string;
  timestamp: Date;
  userId: string;
  userEmail: string;
  userName: string;
  userRole: string;
  organizationId?: string;
  organizationName?: string;
  organizationSlug?: string;
  module: SystemLogModule;
  action: string;
  method: string;
  path: string;
  statusCode: number;
  status: SystemLogStatus;
  ip?: string;
  userAgent?: string;
  durationMs?: number;
  details?: Record<string, any>;
}

const SENSITIVE_KEYS = new Set([
  "password",
  "newpassword",
  "oldpassword",
  "confirmpassword",
  "pin",
  "managerpin",
  "secret",
  "token",
  "accesstoken",
  "refreshtoken",
  "apikey",
  "authorization",
  "creditcard",
  "cardnumber",
  "cvv",
  "cvc",
]);

/**
 * Recursively scrubs passwords, tokens, secret PINs and sensitive credentials
 */
export function sanitizePayload(obj: any, depth = 0): any {
  if (depth > 5 || obj === null || obj === undefined) return obj;
  if (typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.slice(0, 50).map((item) => sanitizePayload(item, depth + 1));
  }

  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    const lower = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (SENSITIVE_KEYS.has(lower)) {
      sanitized[key] = "[REDACTED]";
    } else if (typeof value === "object" && value !== null) {
      sanitized[key] = sanitizePayload(value, depth + 1);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

/**
 * Extracts client IP from Next.js request headers
 */
export function extractClientIp(headers: Headers | Record<string, string | string[] | undefined>): string {
  const getHeader = (name: string): string | undefined => {
    if (typeof (headers as any)?.get === "function") {
      return (headers as Headers).get(name) || undefined;
    }
    const val = (headers as Record<string, any>)[name];
    if (Array.isArray(val)) return val[0];
    return val;
  };

  const xForwardedFor = getHeader("x-forwarded-for");
  if (xForwardedFor) {
    const first = xForwardedFor.split(",")[0].trim();
    if (first) return first;
  }
  const xRealIp = getHeader("x-real-ip");
  if (xRealIp) return xRealIp.trim();

  const cfConnectingIp = getHeader("cf-connecting-ip");
  if (cfConnectingIp) return cfConnectingIp.trim();

  return "127.0.0.1";
}

/**
 * Infers appropriate module category from an API endpoint path
 */
export function inferModuleFromPath(pathname: string): SystemLogModule {
  const p = pathname.toLowerCase();
  if (p.includes("/api/orders")) return "ORDERS";
  if (p.includes("/api/cash") || p.includes("/api/fiscal")) return "CASH_FLOW";
  if (p.includes("/api/inventory") || p.includes("/api/meat-log")) return "INVENTORY";
  if (p.includes("/api/menu")) return "MENU";
  if (p.includes("/api/reservations")) return "RESERVATIONS";
  if (p.includes("/api/rooms") || p.includes("/api/tables")) return "TABLES_ROOMS";
  if (p.includes("/api/organization/members") || p.includes("/api/organization/roles")) return "MEMBERS_RBAC";
  if (p.includes("/api/organization") || p.includes("/api/branding")) return "ORGANIZATION";
  if (p.includes("/api/subscriptions") || p.includes("/api/billing") || p.includes("/api/payments")) return "BILLING";
  if (p.includes("/api/auth")) return "AUTH";
  if (p.includes("/api/admin")) return "ADMIN";
  if (p.includes("/api/service-calls") || p.includes("/api/notifications")) return "SERVICE";
  return "SYSTEM";
}

/**
 * Maps an HTTP method + route to a human-readable action description
 */
export function deriveActionName(method: string, pathname: string, customAction?: string): string {
  if (customAction) return customAction;
  const m = method.toUpperCase();
  const p = pathname.toLowerCase();

  // Orders
  if (p.includes("/api/orders")) {
    if (m === "POST") return "ORDER_CREATE";
    if (m === "PATCH" || m === "PUT") return "ORDER_UPDATE";
    if (m === "DELETE") return "ORDER_CANCEL";
    return "ORDER_QUERY";
  }

  // Cash
  if (p.includes("/api/cash/outflows")) return "PETTY_CASH_OUTFLOW";
  if (p.includes("/api/cash/z-report")) return "SHIFT_Z_REPORT";
  if (p.includes("/api/cash/void-log")) return "ORDER_VOID_LOG";
  if (p.includes("/api/cash")) return `CASH_${m}`;

  // Inventory
  if (p.includes("/api/inventory")) return `INVENTORY_${m}`;
  if (p.includes("/api/meat-log")) return `MEAT_LOG_${m}`;

  // Menu
  if (p.includes("/api/menu/items")) return `MENU_ITEM_${m}`;
  if (p.includes("/api/menu/categories")) return `MENU_CATEGORY_${m}`;
  if (p.includes("/api/menu")) return `MENU_${m}`;

  // Reservations
  if (p.includes("/api/reservations")) {
    if (m === "POST") return "RESERVATION_CREATE";
    if (m === "PATCH" || m === "PUT") return "RESERVATION_STATUS_UPDATE";
    if (m === "DELETE") return "RESERVATION_CANCEL";
    return "RESERVATION_QUERY";
  }

  // Rooms & Tables
  if (p.includes("/api/rooms/check-in")) return "ROOM_CHECK_IN";
  if (p.includes("/api/rooms/check-out")) return "ROOM_CHECK_OUT";
  if (p.includes("/api/rooms/folio")) return "ROOM_FOLIO_CHARGE";
  if (p.includes("/api/rooms")) return `ROOM_${m}`;
  if (p.includes("/api/tables")) return `TABLE_${m}`;

  // Members & Org
  if (p.includes("/api/organization/members")) {
    if (m === "POST") return "MEMBER_INVITE";
    if (m === "PATCH" || m === "PUT") return "MEMBER_ROLE_UPDATE";
    if (m === "DELETE") return "MEMBER_REMOVE";
    return "MEMBER_QUERY";
  }
  if (p.includes("/api/organization")) return `ORG_${m}`;

  // Subscriptions
  if (p.includes("/api/subscriptions/checkout")) return "SUBSCRIPTION_CHECKOUT";
  if (p.includes("/api/subscriptions/verify")) return "SUBSCRIPTION_VERIFY";
  if (p.includes("/api/subscriptions")) return `SUBSCRIPTION_${m}`;

  // Auth
  if (p.includes("/api/auth/sign-in")) return "USER_SIGN_IN";
  if (p.includes("/api/auth/sign-up")) return "USER_SIGN_UP";
  if (p.includes("/api/auth/sign-out")) return "USER_SIGN_OUT";

  return `${m}_${pathname.replace(/^\/api\//, "").replace(/\//g, "_").toUpperCase()}`;
}

/**
 * Record a user or system activity into the centralized audit log.
 * Fire-and-forget safe (does not block or crash caller).
 */
export async function recordSystemActivity(
  entry: Omit<SystemActivityLog, "id" | "timestamp"> & { timestamp?: Date }
): Promise<string | null> {
  try {
    const db = await getDb();
    const id = randomUUID();
    const doc: SystemActivityLog = {
      ...entry,
      id,
      timestamp: entry.timestamp || new Date(),
      details: entry.details ? sanitizePayload(entry.details) : undefined,
    };

    if (doc.organizationId && !doc.organizationName) {
      try {
        const orgConditions: any[] = [{ id: doc.organizationId }, { slug: doc.organizationId }];
        if (ObjectId.isValid(doc.organizationId)) {
          orgConditions.push({ _id: new ObjectId(doc.organizationId) });
        }
        const org = await db.collection("organization").findOne({ $or: orgConditions });
        if (org) {
          doc.organizationName = org.name;
          doc.organizationSlug = org.slug;
        }
      } catch {}
    }

    await db.collection("system_activity_logs").insertOne(doc as any);

    // Stream structured activity to Winston transports
    const winstonMeta = {
      action: doc.action,
      module: doc.module,
      userId: doc.userId,
      userEmail: doc.userEmail,
      userName: doc.userName,
      userRole: doc.userRole,
      organizationId: doc.organizationId,
      organizationName: doc.organizationName,
      statusCode: doc.statusCode,
      method: doc.method,
      path: doc.path,
      clientIp: doc.ip,
      durationMs: doc.durationMs,
      details: doc.details,
    };

    if (doc.status === "FAILED" || (doc.statusCode && doc.statusCode >= 500)) {
      logger.error(`[${doc.module}] ${doc.action} - ${doc.userEmail} - FAILED`, winstonMeta);
    } else if (doc.status === "WARNING" || doc.status === "UNAUTHORIZED" || doc.status === "BLOCKED") {
      logger.warn(`[${doc.module}] ${doc.action} - ${doc.userEmail} - ${doc.status}`, winstonMeta);
    } else {
      logger.http(`[${doc.module}] ${doc.action} - ${doc.userEmail} - ${doc.status}`, winstonMeta);
    }

    return id;
  } catch (err) {
    console.error("[SystemLogger] Failed to persist system activity log:", err);
    return null;
  }
}

export interface SystemLogFilterOptions {
  search?: string;
  module?: string;
  status?: string;
  userId?: string;
  organizationId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface SystemLogPaginationOptions {
  page?: number;
  limit?: number;
}

/**
 * Builds a MongoDB filter query from search and filter parameters
 */
export function buildSystemLogFilterQuery(filters: SystemLogFilterOptions = {}): any {
  const query: any = {};

  if (filters.module && filters.module !== "all") {
    query.module = filters.module.toUpperCase();
  }

  if (filters.status && filters.status !== "all") {
    query.status = filters.status.toUpperCase();
  }

  if (filters.userId) {
    query.userId = filters.userId;
  }

  if (filters.organizationId) {
    query.organizationId = filters.organizationId;
  }

  if (filters.dateFrom || filters.dateTo) {
    query.timestamp = {};
    if (filters.dateFrom) {
      query.timestamp.$gte = new Date(filters.dateFrom);
    }
    if (filters.dateTo) {
      const toDate = new Date(filters.dateTo);
      // If time not specified, advance to end of day
      if (!filters.dateTo.includes("T")) {
        toDate.setHours(23, 59, 59, 999);
      }
      query.timestamp.$lte = toDate;
    }
  }

  if (filters.search && filters.search.trim()) {
    const term = filters.search.trim();
    const regex = { $regex: term, $options: "i" };
    query.$or = [
      { userEmail: regex },
      { userName: regex },
      { organizationName: regex },
      { organizationSlug: regex },
      { action: regex },
      { path: regex },
      { ip: regex },
      { "details.notes": regex },
      { "details.reason": regex },
      { "details.error": regex },
    ];
  }

  return query;
}

/**
 * Query system logs with pagination, total count, and sorting
 */
export async function querySystemLogs(
  filters: SystemLogFilterOptions = {},
  pagination: SystemLogPaginationOptions = {}
) {
  const db = await getDb();
  const query = buildSystemLogFilterQuery(filters);

  const page = Math.max(1, Number(pagination.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(pagination.limit) || 25));
  const skip = (page - 1) * limit;

  const [totalCount, logs] = await Promise.all([
    db.collection("system_activity_logs").countDocuments(query),
    db
      .collection("system_activity_logs")
      .find(query)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
  ]);

  return {
    logs: logs.map((doc: any) => ({
      ...doc,
      _id: undefined,
    })) as SystemActivityLog[],
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit) || 1,
    },
  };
}

export interface SystemLogStatsResult {
  totalCount: number;
  todayCount: number;
  successCount: number;
  failedCount: number;
  blockedCount: number;
  successRate: number;
  activeUsersCount: number;
  activeOrgsCount: number;
  moduleBreakdown: Array<{ module: string; count: number; percentage: number }>;
  topActiveUsers: Array<{
    userId: string;
    userName: string;
    userEmail: string;
    userRole: string;
    actionCount: number;
    lastActive: Date;
  }>;
  topActiveOrgs: Array<{
    organizationId: string;
    organizationName: string;
    organizationSlug: string;
    actionCount: number;
    lastActive: Date;
  }>;
  volumeTimeline: Array<{
    hour: string;
    count: number;
  }>;
}

/**
 * Generates 100% comprehensive counts and aggregations for the Super Admin
 */
export async function getSystemLogStats(filters: SystemLogFilterOptions = {}): Promise<SystemLogStatsResult> {
  const db = await getDb();
  const col = db.collection("system_activity_logs");

  const baseQuery = buildSystemLogFilterQuery(filters);

  // Bounds for today in EAT / UTC
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // 1. Total count & Today count & Status counts
  const [totalCount, todayCount, statusCounts] = await Promise.all([
    col.countDocuments(baseQuery),
    col.countDocuments({
      ...baseQuery,
      timestamp: { $gte: startOfToday },
    }),
    col
      .aggregate([
        { $match: baseQuery },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);

  let successCount = 0;
  let failedCount = 0;
  let blockedCount = 0;

  for (const s of statusCounts) {
    if (s._id === "SUCCESS") successCount += s.count;
    else if (s._id === "FAILED" || s._id === "WARNING") failedCount += s.count;
    else if (s._id === "BLOCKED" || s._id === "UNAUTHORIZED") blockedCount += s.count;
  }

  const successRate = totalCount > 0 ? Number(((successCount / totalCount) * 100).toFixed(1)) : 100;

  // 2. Active users & Active orgs count
  const [uniqueUsers, uniqueOrgs] = await Promise.all([
    col.distinct("userId", baseQuery),
    col.distinct("organizationId", { ...baseQuery, organizationId: { $ne: null } }),
  ]);

  const activeUsersCount = uniqueUsers.length;
  const activeOrgsCount = uniqueOrgs.length;

  // 3. Module breakdown with exact counts and percentages
  const rawModules = await col
    .aggregate([
      { $match: baseQuery },
      { $group: { _id: "$module", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ])
    .toArray();

  const moduleBreakdown = rawModules.map((m) => ({
    module: m._id || "SYSTEM",
    count: m.count,
    percentage: totalCount > 0 ? Number(((m.count / totalCount) * 100).toFixed(1)) : 0,
  }));

  // 4. Top 10 Most Active Users (100% count per user)
  const rawTopUsers = await col
    .aggregate([
      { $match: { ...baseQuery, userId: { $ne: "" } } },
      {
        $group: {
          _id: "$userId",
          userName: { $last: "$userName" },
          userEmail: { $last: "$userEmail" },
          userRole: { $last: "$userRole" },
          actionCount: { $sum: 1 },
          lastActive: { $max: "$timestamp" },
        },
      },
      { $sort: { actionCount: -1 } },
      { $limit: 10 },
    ])
    .toArray();

  const topActiveUsers = rawTopUsers.map((u) => ({
    userId: u._id,
    userName: u.userName || "User",
    userEmail: u.userEmail || "unknown",
    userRole: u.userRole || "member",
    actionCount: u.actionCount,
    lastActive: u.lastActive,
  }));

  // 5. Top 10 Most Active Organizations/Tenants
  const rawTopOrgs = await col
    .aggregate([
      { $match: { ...baseQuery, organizationId: { $nin: [null, undefined, ""] } } },
      {
        $group: {
          _id: "$organizationId",
          organizationName: { $last: "$organizationName" },
          organizationSlug: { $last: "$organizationSlug" },
          actionCount: { $sum: 1 },
          lastActive: { $max: "$timestamp" },
        },
      },
      { $sort: { actionCount: -1 } },
      { $limit: 10 },
    ])
    .toArray();

  const topActiveOrgs = rawTopOrgs.map((o) => ({
    organizationId: o._id,
    organizationName: o.organizationName || "Unknown Cafe",
    organizationSlug: o.organizationSlug || "",
    actionCount: o.actionCount,
    lastActive: o.lastActive,
  }));

  // 6. Last 24 Hours Volume Timeline (Hourly distribution)
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rawHourly = await col
    .aggregate([
      {
        $match: {
          ...baseQuery,
          timestamp: { $gte: twentyFourHoursAgo },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d %H:00",
              date: "$timestamp",
              timezone: "Africa/Addis_Ababa",
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ])
    .toArray();

  const volumeTimeline = rawHourly.map((h) => ({
    hour: h._id,
    count: h.count,
  }));

  return {
    totalCount,
    todayCount,
    successCount,
    failedCount,
    blockedCount,
    successRate,
    activeUsersCount,
    activeOrgsCount,
    moduleBreakdown,
    topActiveUsers,
    topActiveOrgs,
    volumeTimeline,
  };
}

/**
 * Exports filtered system logs as CSV or JSON
 */
export async function exportSystemLogs(
  filters: SystemLogFilterOptions = {},
  format: "csv" | "json" = "csv",
  maxRecords = 5000
): Promise<{ content: string; contentType: string; filename: string }> {
  const db = await getDb();
  const query = buildSystemLogFilterQuery(filters);

  const logs = (await db
    .collection("system_activity_logs")
    .find(query)
    .sort({ timestamp: -1 })
    .limit(maxRecords)
    .toArray()) as any[];

  const dateStr = new Date().toISOString().slice(0, 10);

  if (format === "json") {
    return {
      content: JSON.stringify(logs, null, 2),
      contentType: "application/json",
      filename: `system-activity-logs-${dateStr}.json`,
    };
  }

  // CSV format
  const headers = [
    "Timestamp (ISO)",
    "User ID",
    "User Name",
    "User Email",
    "User Role",
    "Cafe ID",
    "Cafe Name",
    "Module",
    "Action",
    "Method",
    "Path",
    "Status Code",
    "Status",
    "IP Address",
    "Latency (ms)",
    "Details / Payload",
  ];

  const escapeCsv = (str: any) => {
    if (str === null || str === undefined) return '""';
    const s = typeof str === "object" ? JSON.stringify(str) : String(str);
    return `"${s.replace(/"/g, '""')}"`;
  };

  const rows = logs.map((l) => [
    escapeCsv(l.timestamp instanceof Date ? l.timestamp.toISOString() : l.timestamp),
    escapeCsv(l.userId),
    escapeCsv(l.userName),
    escapeCsv(l.userEmail),
    escapeCsv(l.userRole),
    escapeCsv(l.organizationId),
    escapeCsv(l.organizationName),
    escapeCsv(l.module),
    escapeCsv(l.action),
    escapeCsv(l.method),
    escapeCsv(l.path),
    escapeCsv(l.statusCode),
    escapeCsv(l.status),
    escapeCsv(l.ip),
    escapeCsv(l.durationMs ?? ""),
    escapeCsv(l.details ? JSON.stringify(l.details) : ""),
  ]);

  const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

  return {
    content: csvContent,
    contentType: "text/csv",
    filename: `system-activity-logs-${dateStr}.csv`,
  };
}

/**
 * Purges / clears system activity logs from the database
 */
export async function clearSystemLogs(
  filters: SystemLogFilterOptions = {}
): Promise<{ deletedCount: number }> {
  const db = await getDb();
  const query = buildSystemLogFilterQuery(filters);
  const result = await db.collection("system_activity_logs").deleteMany(query);
  return { deletedCount: result.deletedCount || 0 };
}

