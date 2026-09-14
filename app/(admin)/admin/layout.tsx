import { notFound } from "next/navigation";
import { validateSuperAdminSession } from "@/lib/admin";
import AdminSidebar from "@/components/admin-sidebar";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // During build phase static page data collection, bypass guard
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return (
      <div className="app-shell">
        <AdminSidebar />
        <div className="main-content">{children}</div>
      </div>
    );
  }

  const session = await validateSuperAdminSession();

  if (!session) {
    // Stealth Shield: Fail-closed with 404 to hide admin route presence
    notFound();
  }

  return (
    <div className="app-shell">
      <AdminSidebar />
      <div className="main-content">{children}</div>
    </div>
  );
}
