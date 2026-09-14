"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/sidebar";
import { authClient } from "@/lib/auth-client";

import { BrandingProvider } from "@/components/branding-provider";
import EmailVerificationGate from "@/components/email-verification-gate";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();

  useEffect(() => {
    // If auth state resolved and no valid user account exists
    if (!isPending && !session?.user) {
      // Clear client session and cookies
      const clearStaleCookies = () => {
        document.cookie = "better-auth.session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
        document.cookie = "__Secure-better-auth.session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
        document.cookie = "better-auth.session_data=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      };

      try {
        authClient.signOut().finally(() => {
          clearStaleCookies();
          router.replace("/sign-in");
        });
      } catch {
        clearStaleCookies();
        router.replace("/sign-in");
      }
    }
  }, [session, isPending, router]);

  if (isPending) {
    return (
      <div style={{ display: "flex", height: "100vh", alignItems: "center", justifyContent: "center", background: "var(--bg-base)" }}>
        <div className="spinner" style={{ width: 32, height: 32 }} />
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  // Force email verification for all users
  if (session.user.emailVerified === false) {
    return (
      <EmailVerificationGate
        userEmail={session.user.email}
        userName={session.user.name}
      />
    );
  }

  return (
    <BrandingProvider>
      <div className="app-shell">
        <Sidebar />
        <div className="main-content">{children}</div>
      </div>
    </BrandingProvider>
  );
}
