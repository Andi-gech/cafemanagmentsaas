import { NextRequest, NextResponse } from "next/server";

const protectedRoutes = ["/w", "/dashboard", "/settings", "/organization", "/billing", "/admin"];
const authRoutes = ["/sign-in", "/sign-up"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isTenantAuthRoute =
    pathname.startsWith("/w/") &&
    (pathname.endsWith("/sign-in") || pathname.endsWith("/sign-up"));

  const isPublicGuestRoute =
    pathname === "/menu" ||
    pathname.startsWith("/menu/") ||
    pathname === "/m" ||
    pathname.startsWith("/m/") ||
    pathname === "/book" ||
    pathname.startsWith("/book/") ||
    pathname === "/rooms" ||
    pathname.startsWith("/rooms/") ||
    /^\/w\/[^/]+\/(m|t(\/.*)?|book(\/.*)?|rooms(\/.*)?)$/.test(pathname);

  const isProtectedRoute =
    !isTenantAuthRoute &&
    !isPublicGuestRoute &&
    protectedRoutes.some((route) => pathname.startsWith(route));
  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route));

  // Better Auth session cookie
  const sessionCookie =
    request.cookies.get("better-auth.session_token") ||
    request.cookies.get("__Secure-better-auth.session_token");

  const requestId = crypto.randomUUID();
  const requestStartTime = Date.now().toString();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  requestHeaders.set("x-search", request.nextUrl.search);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("x-request-start", requestStartTime);

  // API routes bypass page redirects and pass through with correlation headers
  if (pathname.startsWith("/api")) {
    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  // 1. Protected route without any cookie
  if (isProtectedRoute && !sessionCookie) {
    // Preserve white-label tenant ecosystem for scoped workspaces (/w/:orgSlug/...)
    const tenantMatch = pathname.match(/^\/w\/([^/]+)/);
    if (tenantMatch) {
      const orgSlug = tenantMatch[1];
      const tenantSignInUrl = new URL(`/w/${orgSlug}/sign-in`, request.url);
      if (pathname !== `/w/${orgSlug}` && pathname !== `/w/${orgSlug}/dashboard`) {
        tenantSignInUrl.searchParams.set("callbackUrl", pathname);
      }
      return NextResponse.redirect(tenantSignInUrl);
    }

    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(signInUrl);
  }

  // 2. Auth route with cookie -> fast-forward to dashboard
  // If the session token happens to be expired or invalid, (dashboard)/layout.tsx handles cleanup gracefully
  if (isAuthRoute && sessionCookie) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
