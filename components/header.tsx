"use client";

import NotificationCenter from "@/components/notification-center";
import UserMenu from "@/components/user-menu";
import OrgSwitcher from "@/components/org-switcher";
import ThemeToggle from "@/components/theme-toggle";
import { useLanguage } from "@/lib/i18n";

interface HeaderProps {
  title: string;
  subtitle?: string;
}

export default function Header({ title, subtitle }: HeaderProps) {
  const { t } = useLanguage();

  return (
    <header className="header">
      <div style={{ flex: 1 }}>
        <div className="header-title">{title}</div>
        {subtitle && <div className="header-subtitle">{subtitle}</div>}
      </div>

      <OrgSwitcher />

      {/* Theme Toggle (Light / Dark Mode) */}
      <ThemeToggle />

      {/* Real-time Interactive Notification Center */}
      <NotificationCenter />

      <UserMenu />
    </header>
  );
}
