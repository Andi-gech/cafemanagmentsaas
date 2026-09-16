import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/winston";
import {
  extractClientIp,
  inferModuleFromPath,
  deriveActionName,
  sanitizePayload,
  recordSystemActivity,
  SystemLogModule,
  SystemLogStatus,
} from "@/lib/system-logger";
import { randomUUID } from "crypto";
import { auth } from "@/lib/auth";
import { isSuperAdminEmail } from "@/lib/admin";

export interface ApiLoggingOptions {
  module?: SystemLogModule;
  action?: string;
  skipPayload?: boolean;
  persistReadOperations?: boolean;
  skipLogging?: boolean;
}

export type RouteHandler<T extends any[] = any[]> = (
  req: NextRequest,
  ...args: T
) => Promise<Response | NextResponse> | Response | NextResponse;

/**
 * Universal Higher-Order Function that wraps Next.js API route handlers
 * with detailed Winston logging, request/response metrics, latency timing,
 * payload sanitization, real user session resolution, and forensic audit recording.
 */
export function withApiLogging<T extends any[] = any[]>(
  handler: RouteHandler<T>,
  options: ApiLoggingOptions = {}
): RouteHandler<T> {
  return async (req: NextRequest, ...args: T) => {
    const startTime = performance.now();
    const requestId = req.headers.get("x-request-id") || randomUUID();
    const method = req.method.toUpperCase();
    const url = new URL(req.url);
    const pathname = url.pathname;
    const action = options.action || deriveActionName(method, pathname);

    // Completely skip logging for stats polling and explicitly muted routes
    if (
      options.skipLogging ||
      pathname === "/api/admin/system-logs/stats" ||
      action === "GET_ADMIN_SYSTEM-LOGS_STATS"
    ) {
      return handler(req, ...args);
    }

    const ip = extractClientIp(req.headers);
    const userAgent = req.headers.get("user-agent") || undefined;
    const module = options.module || inferModuleFromPath(pathname);

    // Resolve authenticated user from request headers or Better Auth session cookie
    let userId = req.headers.get("x-user-id") || undefined;
    let userEmail = req.headers.get("x-user-email") || undefined;
    let userName = req.headers.get("x-user-name") || undefined;
    let userRole = req.headers.get("x-user-role") || undefined;
    let orgId =
      req.headers.get("x-organization-id") ||
      url.searchParams.get("organizationId") ||
      url.searchParams.get("orgId") ||
      undefined;

    const hasSessionCookie =
      Boolean(req.cookies.get("better-auth.session_token")?.value) ||
      Boolean(req.cookies.get("__Secure-better-auth.session_token")?.value) ||
      Boolean(req.headers.get("cookie")?.includes("better-auth.session_token"));

    if (!userEmail && hasSessionCookie) {
      try {
        const session = await auth.api.getSession({ headers: req.headers });
        if (session?.user) {
          userId = session.user.id;
          userEmail = session.user.email;
          userName = session.user.name || session.user.email.split("@")[0];
          userRole = (session.user as any).role || "user";
          if (isSuperAdminEmail(userEmail)) {
            userRole = "admin";
          }
          if ((session as any).session?.activeOrganizationId && !orgId) {
            orgId = (session as any).session.activeOrganizationId;
          }
        }
      } catch {
        // Fall back gracefully if session lookup fails
      }
    }

    const finalUserId = userId || "guest";
    const finalUserEmail = userEmail || "guest@public.client";
    const finalUserName = userName || (userEmail ? userEmail.split("@")[0] : "Guest");
    const finalUserRole = userRole || "guest";

    // Safely extract request payload for mutation methods
    let requestPayload: any = undefined;
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && !options.skipPayload) {
      try {
        const cloned = req.clone();
        const text = await cloned.text();
        if (text) {
          try {
            requestPayload = JSON.parse(text);
          } catch {
            requestPayload = { raw: text.slice(0, 500) };
          }
        }
      } catch {
        // Stream might have already been locked, proceed gracefully
      }
    }

    const sanitizedBody = requestPayload ? sanitizePayload(requestPayload) : undefined;
    const queryParams = Object.fromEntries(url.searchParams.entries());

    // Execute inner route handler
    let response: Response | NextResponse;
    let statusCode = 200;
    let caughtError: any = undefined;

    try {
      response = await handler(req, ...args);
      statusCode = response.status;
    } catch (err: any) {
      caughtError = err;
      statusCode = 500;
      response = NextResponse.json(
        { error: err.message || "Internal Server Error" },
        { status: 500 }
      );
    }

    const durationMs = Math.round(performance.now() - startTime);

    // Derive status classification
    let status: SystemLogStatus = "SUCCESS";
    if (statusCode >= 500) {
      status = "FAILED";
    } else if (statusCode === 401) {
      status = "UNAUTHORIZED";
    } else if (statusCode === 403) {
      status = "BLOCKED";
    } else if (statusCode >= 400) {
      status = "WARNING";
    }

    // Structured metadata for Winston
    const meta = {
      requestId,
      method,
      path: pathname,
      query: Object.keys(queryParams).length > 0 ? queryParams : undefined,
      statusCode,
      status,
      durationMs,
      clientIp: ip,
      userAgent,
      module,
      action,
      userEmail: finalUserEmail,
      userId: finalUserId,
      userName: finalUserName,
      userRole: finalUserRole,
      organizationId: orgId,
      payload: sanitizedBody,
      error: caughtError
        ? {
            message: caughtError.message,
            stack: caughtError.stack,
          }
        : undefined,
    };

    const message = `${method} ${pathname} ${statusCode} (${durationMs}ms)`;

    // Log through Winston transports
    if (statusCode >= 500) {
      logger.error(message, meta);
    } else if (statusCode >= 400) {
      logger.warn(message, meta);
    } else {
      logger.http(message, meta);
    }

    // Persist to MongoDB system_activity_logs for the forensic audit console
    const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
    // Exclude recursive log queries (viewing logs shouldn't generate log records about viewing logs)
    const isLogViewing = pathname === "/api/admin/system-logs" && method === "GET";

    const shouldPersist =
      !isLogViewing &&
      (isMutation ||
        options.persistReadOperations ||
        pathname.startsWith("/api/admin") ||
        pathname.startsWith("/api/fiscal") ||
        pathname.startsWith("/api/cash"));

    if (shouldPersist) {
      recordSystemActivity({
        userId: finalUserId,
        userEmail: finalUserEmail,
        userName: finalUserName,
        userRole: finalUserRole,
        organizationId: orgId,
        module,
        action,
        method,
        path: pathname,
        statusCode,
        status,
        ip,
        userAgent,
        durationMs,
        details: {
          requestId,
          query: Object.keys(queryParams).length > 0 ? queryParams : undefined,
          payload: sanitizedBody,
          error: caughtError ? caughtError.message : undefined,
        },
      }).catch(() => {});
    }

    // Attach tracing headers on the response
    try {
      response.headers.set("x-request-id", requestId);
      response.headers.set("x-response-time", `${durationMs}ms`);
    } catch {}

    return response;
  };
}

export default withApiLogging;
