"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Building2,
  CreditCard,
  ArrowLeft,
  ShieldCheck,
  LogOut,
  UserCheck,
  Megaphone,
  Activity,
  FileText,
  Terminal,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

const adminNavItems = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Users & Accounts", href: "/admin/users", icon: UserCheck },
  { label: "Tenants & Workspaces", href: "/admin/tenants", icon: Building2 },
  { label: "Subscriptions", href: "/admin/subscriptions", icon: CreditCard },
  { label: "Payments & Webhooks", href: "/admin/payments", icon: Activity },
  { label: "Sales Team", href: "/admin/sales-team", icon: Users },
];

const platformNavItems = [
  { label: "System Activity Logs", href: "/admin/system-logs", icon: Terminal },
  { label: "Audit Trail", href: "/admin/audit-logs", icon: FileText },
  { label: "Broadcasts & Alerts", href: "/admin/broadcasts", icon: Megaphone },
  { label: "System Diagnostics", href: "/admin/system", icon: Activity },
];


export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/sign-in");
  };

  return (
    <aside className="sidebar admin-sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon" style={{ background: "var(--warning)" }}>
          <ShieldCheck size={18} color="#fff" />
        </div>
        <div>
          <span className="sidebar-logo-text" style={{ fontSize: 15 }}>Super Admin</span>
          <div style={{ fontSize: 11, color: "var(--warning)", fontWeight: 600, letterSpacing: "0.5px" }}>
            MANAGEMENT CONSOLE
          </div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <span className="sidebar-section-label">Administration</span>
        {adminNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`sidebar-link${isActive ? " active" : ""}`}
              id={`admin-nav-${item.label.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}
            >
              <Icon size={18} />
              {item.label}
            </Link>
          );
        })}

        <span className="sidebar-section-label" style={{ marginTop: 24 }}>Platform Operations</span>
        {platformNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`sidebar-link${isActive ? " active" : ""}`}
              id={`admin-nav-${item.label.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}
            >
              <Icon size={18} />
              {item.label}
            </Link>
          );
        })}

        <span className="sidebar-section-label" style={{ marginTop: 24 }}>Tenant App</span>
        <Link
          href="/dashboard"
          className="sidebar-link"
          id="admin-nav-back-to-app"
        >
          <ArrowLeft size={18} />
          Back to User App
        </Link>
      </nav>

      <div className="sidebar-footer">
        <button
          id="btn-admin-signout"
          className="sidebar-link"
          style={{ color: "var(--danger)", width: "100%" }}
          onClick={handleSignOut}
        >
          <LogOut size={18} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
