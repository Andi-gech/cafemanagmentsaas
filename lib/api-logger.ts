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

export interface ApiLoggingOptions {
  module?: SystemLogModule;
  action?: string;
  skipPayload?: boolean;
  persistReadOperations?: boolean;
}

export type RouteHandler<T extends any[] = any[]> = (
  req: NextRequest,
  ...args: T
) => Promise<Response | NextResponse> | Response | NextResponse;

/**
 * Universal Higher-Order Function that wraps Next.js API route handlers
 * with detailed Winston logging, request/response metrics, latency timing,
 * payload sanitization, and forensic audit recording.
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
    const ip = extractClientIp(req.headers);
    const userAgent = req.headers.get("user-agent") || undefined;
    const module = options.module || inferModuleFromPath(pathname);
    const action = options.action || deriveActionName(method, pathname);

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

    // Extract user / tenant identity headers if decorated
    const userEmail = req.headers.get("x-user-email") || undefined;
    const userId = req.headers.get("x-user-id") || undefined;
    const userRole = req.headers.get("x-user-role") || undefined;
    const orgId = req.headers.get("x-organization-id") || undefined;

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
      userEmail,
      userId,
      userRole,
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
    const shouldPersist =
      isMutation ||
      options.persistReadOperations ||
      pathname.startsWith("/api/admin") ||
      pathname.startsWith("/api/fiscal") ||
      pathname.startsWith("/api/cash");

    if (shouldPersist) {
      recordSystemActivity({
        userId: userId || "anonymous",
        userEmail: userEmail || "anonymous@cafeos.local",
        userName: userEmail ? userEmail.split("@")[0] : "Client",
        userRole: userRole || "guest",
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
