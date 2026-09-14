"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { Settings, LogOut, User, ChevronDown } from "lucide-react";
import { useTenant } from "@/components/tenant-provider";
import { useLanguage } from "@/lib/i18n";

export default function UserMenu() {
  const { data: session } = authClient.useSession();
  const tenant = useTenant();
  const router = useRouter();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const targetSlug = tenant?.org?.slug;
  const settingsHref = targetSlug ? `/w/${targetSlug}/settings` : "/settings";
  const profileHref = targetSlug ? `/w/${targetSlug}/settings?tab=profile` : "/settings?tab=profile";

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/sign-in");
  };

  const initials = session?.user?.name
    ? session.user.name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  return (
    <div className="dropdown-wrapper" ref={ref}>
      <button
        id="btn-user-menu"
        className="btn btn-ghost"
        style={{ padding: "6px 10px", gap: 10 }}
        onClick={() => setOpen((v) => !v)}
      >
        <div className="avatar avatar-sm">{initials}</div>
        <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text-secondary)", maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {session?.user?.name || "User"}
        </span>
        <ChevronDown size={14} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
      </button>

      {open && (
        <div className="dropdown-menu">
          <div className="dropdown-header">
            <div className="dropdown-name">{session?.user?.name}</div>
            <div className="dropdown-email">{session?.user?.email}</div>
          </div>
          <Link
            href={settingsHref}
            className="dropdown-item"
            id="dropdown-settings"
            onClick={() => setOpen(false)}
          >
            <Settings size={15} />
            {t("userSettings")}
          </Link>
          <Link
            href={profileHref}
            className="dropdown-item"
            id="dropdown-profile"
            onClick={() => setOpen(false)}
          >
            <User size={15} />
            {t("editProfile")}
          </Link>
          <div className="dropdown-divider" />
          <button
            id="dropdown-signout"
            className="dropdown-item danger"
            onClick={handleSignOut}
          >
            <LogOut size={15} />
            {t("signOut")}
          </button>
        </div>
      )}
    </div>
  );
}
