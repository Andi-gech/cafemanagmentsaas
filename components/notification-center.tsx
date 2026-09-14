"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Volume2,
  VolumeX,
  Settings,
  Utensils,
  AlertTriangle,
  AlertCircle,
  Calendar,
  Bed,
  UserPlus,
  ShieldCheck,
  Info,
  Trash2,
  X,
  ExternalLink,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { useTenant } from "@/components/tenant-provider";
import {
  NotificationItem,
  NotificationPriority,
  NotificationType,
  playNotificationSound,
  showDesktopNotification,
  subscribeToPushNotifications,
  isPushSubscribed,
} from "@/lib/notifications-client";

export default function NotificationCenter() {
  const { locale, t } = useLanguage();
  const tenant = useTenant();
  const router = useRouter();
  const pathname = usePathname();
  const orgId = tenant?.org?.id;
  const pathMatch = pathname?.match(/^\/w\/([^/]+)/);
  const orgSlug = tenant?.org?.slug || pathMatch?.[1] || "workspace";

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeFilter, setActiveFilter] = useState<"ALL" | "UNREAD" | "URGENT">("ALL");
  const [soundMuted, setSoundMuted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const prevIdsRef = useRef<Set<string>>(new Set());

  // Check Web Push support and active subscription
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window) {
      setPushSupported(true);
      isPushSubscribed().then(setPushSubscribed);
    }
  }, []);

  // Load sound mute preference from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("cafeos_sound_muted");
      if (stored !== null) {
        setSoundMuted(stored === "true");
      }
    } catch {}
  }, []);

  const toggleSoundMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !soundMuted;
    setSoundMuted(next);
    try {
      localStorage.setItem("cafeos_sound_muted", String(next));
    } catch {}
    if (!next) {
      playNotificationSound("info");
    }
  };

  // Close dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Fetch notifications
  const fetchNotifications = async (isBackground = false) => {
    if (!orgId) return;
    if (!isBackground) setLoading(true);

    try {
      const res = await fetch(`/api/notifications?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });

      if (res.ok) {
        const data = await res.json();
        const items: NotificationItem[] = data.notifications || [];
        const count: number = typeof data.unreadCount === "number" ? data.unreadCount : 0;

        // Check for newly arrived unread notifications
        if (initialLoaded && prevIdsRef.current.size > 0) {
          const newItems = items.filter((item) => !item.read && !prevIdsRef.current.has(item.id));
          if (newItems.length > 0) {
            const hasUrgent = newItems.some((it) => it.priority === "URGENT");
            const hasOrder = newItems.some((it) => it.type === "NEW_ORDER");

            if (!soundMuted) {
              if (hasUrgent) playNotificationSound("service_bell");
              else if (hasOrder) playNotificationSound("order");
              else playNotificationSound("info");
            }

            // Desktop alert
            const latest = newItems[0];
            showDesktopNotification(latest.title, {
              body: latest.message,
              onClick: () => {
                if (latest.actionUrl) router.push(latest.actionUrl);
              },
            });
          }
        }

        prevIdsRef.current = new Set(items.map((i) => i.id));
        setNotifications(items);
        setUnreadCount(count);
        setInitialLoaded(true);
      }
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  // Initial fetch and auto-polling
  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(() => {
      fetchNotifications(true);
    }, 8000);

    const onVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchNotifications(true);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [orgId]);

  // Mark single notification as read
  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!orgId) return;

    // Optimistic update
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
    setUnreadCount((c) => Math.max(0, c - 1));

    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({ action: "mark_read", id, organizationId: orgId }),
      });
    } catch (err) {
      console.error("Failed to mark read:", err);
    }
  };

  // Mark all as read
  const handleMarkAllRead = async () => {
    if (!orgId || notifications.length === 0) return;

    const allIds = notifications.map((n) => n.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);

    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({ action: "mark_all_read", ids: allIds, organizationId: orgId }),
      });
    } catch (err) {
      console.error("Failed to mark all read:", err);
    }
  };

  // Clear all
  const handleClearAll = async () => {
    if (!orgId || notifications.length === 0) return;

    const allIds = notifications.map((n) => n.id);
    setNotifications([]);
    setUnreadCount(0);

    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({ action: "clear_all", ids: allIds, organizationId: orgId }),
      });
    } catch (err) {
      console.error("Failed to clear notifications:", err);
    }
  };

  // Handle clicking on notification card
  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.read) {
      handleMarkAsRead(item.id);
    }
    setOpen(false);
    if (item.actionUrl) {
      router.push(item.actionUrl);
    }
  };

  // Filtered notifications
  const filteredNotifications = useMemo(() => {
    if (activeFilter === "UNREAD") {
      return notifications.filter((n) => !n.read);
    }
    if (activeFilter === "URGENT") {
      return notifications.filter((n) => n.priority === "URGENT" || n.priority === "HIGH");
    }
    return notifications;
  }, [notifications, activeFilter]);

  const urgentCount = useMemo(
    () => notifications.filter((n) => (n.priority === "URGENT" || n.priority === "HIGH") && !n.read).length,
    [notifications]
  );

  const formatRelativeTime = (isoString: string) => {
    const diff = Date.now() - new Date(isoString).getTime();
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return locale === "am" ? "አሁን" : "Just now";
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ${locale === "am" ? "በፊት" : "ago"}`;
    const hours = Math.floor(min / 60);
    if (hours < 24) return `${hours}h ${locale === "am" ? "በፊት" : "ago"}`;
    const days = Math.floor(hours / 24);
    return `${days}d ${locale === "am" ? "በፊት" : "ago"}`;
  };

  const getTypeIcon = (type: NotificationType, priority: NotificationPriority) => {
    switch (type) {
      case "SERVICE_CALL":
        return <BellRing size={16} style={{ color: "#f59e0b" }} />;
      case "NEW_ORDER":
        return <Utensils size={16} style={{ color: "#10b981" }} />;
      case "LOW_STOCK":
        return <AlertTriangle size={16} style={{ color: priority === "URGENT" ? "#ef4444" : "#f97316" }} />;
      case "RESERVATION":
        return <Calendar size={16} style={{ color: "#3b82f6" }} />;
      case "ROOM_BOOKING":
        return <Bed size={16} style={{ color: "#8b5cf6" }} />;
      case "MEMBER_JOINED":
        return <UserPlus size={16} style={{ color: "#06b6d4" }} />;
      case "SECURITY":
        return <ShieldCheck size={16} style={{ color: "#ec4899" }} />;
      default:
        return <Info size={16} style={{ color: "#64748b" }} />;
    }
  };

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      {/* Trigger Bell Button */}
      <button
        id="btn-notifications"
        type="button"
        className="btn btn-ghost"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        style={{
          padding: 8,
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "var(--radius-md)",
          transition: "var(--transition)",
          background: open ? "var(--bg-elevated)" : "transparent",
          cursor: "pointer",
          zIndex: 45,
        }}
        aria-label={t("notifications")}
        title={t("notifications")}
      >
        <Bell
          size={18}
          style={{
            color: unreadCount > 0 ? "var(--text-primary)" : "var(--text-secondary)",
            transition: "color 0.2s ease",
            pointerEvents: "none",
          }}
        />

        {unreadCount > 0 && (
          <span
            style={{
              position: "absolute",
              top: 2,
              right: 2,
              minWidth: 17,
              height: 17,
              padding: "0 4px",
              background: urgentCount > 0 ? "var(--danger)" : "var(--accent)",
              color: "#ffffff",
              fontSize: 10,
              fontWeight: 800,
              borderRadius: 9,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 0 0 2px var(--bg-surface)",
              pointerEvents: "none",
            }}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: 0,
            width: 390,
            maxWidth: "92vw",
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-lg)",
            zIndex: 1000,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            animation: "fadeIn 0.15s ease",
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "14px 16px",
              borderBottom: "1px solid var(--border-subtle)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "var(--bg-card)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 15, color: "var(--text-primary)" }}>
                {locale === "am" ? "ማሳወቂያዎች" : "Notifications"}
              </span>
              {unreadCount > 0 && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "2px 7px",
                    borderRadius: "var(--radius-full)",
                    background: "var(--accent-subtle)",
                    color: "var(--accent)",
                  }}
                >
                  {unreadCount} {locale === "am" ? "አዲስ" : "new"}
                </span>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              {/* Audio Chime Mute/Unmute */}
              <button
                type="button"
                onClick={toggleSoundMute}
                title={soundMuted ? (locale === "am" ? "ድምጽ አንቃ" : "Unmute audio alerts") : (locale === "am" ? "ድምጽ አጥፋ" : "Mute audio alerts")}
                className="btn btn-ghost"
                style={{
                  padding: 6,
                  borderRadius: "var(--radius-sm)",
                  color: soundMuted ? "var(--text-muted)" : "var(--accent)",
                }}
              >
                {soundMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>

              {/* Settings shortcut */}
              <Link
                href={`/w/${orgSlug}/settings?tab=notifications`}
                onClick={() => setOpen(false)}
                title={locale === "am" ? "የማሳወቂያ ምርጫዎች" : "Notification Settings"}
                className="btn btn-ghost"
                style={{
                  padding: 6,
                  borderRadius: "var(--radius-sm)",
                  color: "var(--text-secondary)",
                }}
              >
                <Settings size={15} />
              </Link>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn btn-ghost"
                style={{ padding: 6, borderRadius: "var(--radius-sm)", color: "var(--text-muted)" }}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div
            style={{
              display: "flex",
              borderBottom: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              padding: "4px 8px",
              gap: 4,
            }}
          >
            {(
              [
                { id: "ALL", label: locale === "am" ? "ሁሉም" : "All", count: notifications.length },
                { id: "UNREAD", label: locale === "am" ? "ያልተነበቡ" : "Unread", count: unreadCount },
                { id: "URGENT", label: locale === "am" ? "አስቸኳይ" : "Urgent", count: urgentCount },
              ] as const
            ).map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  style={{
                    flex: 1,
                    padding: "6px 0",
                    border: "none",
                    background: active ? "var(--bg-elevated)" : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-muted)",
                    fontWeight: active ? 700 : 500,
                    fontSize: 12,
                    borderRadius: "var(--radius-sm)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    transition: "var(--transition)",
                  }}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      style={{
                        fontSize: 10,
                        padding: "1px 5px",
                        borderRadius: "var(--radius-full)",
                        background: active ? "var(--accent)" : "var(--border)",
                        color: active ? "#ffffff" : "var(--text-secondary)",
                        fontWeight: 700,
                      }}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Web Push Enablement Banner */}
          {pushSupported && !pushSubscribed && (
            <div
              style={{
                padding: "8px 14px",
                background: "rgba(54, 200, 25, 0.08)",
                borderBottom: "1px solid rgba(54, 200, 25, 0.18)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--text-secondary)" }}>
                <BellRing size={13} style={{ color: "#36c819", flexShrink: 0 }} />
                <span>{locale === "am" ? "የፑሽ ማሳወቂያዎችን ያብሩ" : "Turn on Push Notifications for instant alerts"}</span>
              </div>
              <button
                type="button"
                disabled={pushLoading}
                onClick={async () => {
                  if (!orgId) return;
                  setPushLoading(true);
                  const res = await subscribeToPushNotifications(orgId);
                  if (res.success) {
                    setPushSubscribed(true);
                    playNotificationSound("info");
                  }
                  setPushLoading(false);
                }}
                style={{
                  padding: "4px 8px",
                  fontSize: 11,
                  fontWeight: 700,
                  borderRadius: 6,
                  background: "#36c819",
                  color: "#0e1217",
                  border: "none",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {pushLoading ? "..." : locale === "am" ? "አብራ" : "Enable"}
              </button>
            </div>
          )}

          {/* Notification List Content */}
          <div
            style={{
              maxHeight: 360,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {filteredNotifications.length === 0 ? (
              <div
                style={{
                  padding: "48px 20px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-muted)",
                  textAlign: "center",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    background: "var(--bg-elevated)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--text-muted)",
                  }}
                >
                  <Bell size={20} />
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>
                  {locale === "am" ? "ምንም ማሳወቂያ የለም" : "All caught up!"}
                </div>
                <div style={{ fontSize: 12, maxWidth: 220 }}>
                  {locale === "am"
                    ? "አዲስ የደንበኛ ጥሪ ወይም ማሳወቂያ ሲኖር እዚህ ይታያል።"
                    : "When new service calls, low-stock alerts, or orders arrive, they'll appear here."}
                </div>
              </div>
            ) : (
              filteredNotifications.map((item) => {
                const isUrgent = item.priority === "URGENT";
                const targetUrl = item.actionUrl
                  ? item.actionUrl.startsWith("/w/")
                    ? item.actionUrl.replace(/^\/w\/[^/]+/, `/w/${orgSlug}`)
                    : item.actionUrl
                  : `/w/${orgSlug}/pos`;

                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!item.read) handleMarkAsRead(item.id);
                      setOpen(false);
                      if (targetUrl) router.push(targetUrl);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (!item.read) handleMarkAsRead(item.id);
                        setOpen(false);
                        if (targetUrl) router.push(targetUrl);
                      }
                    }}
                    style={{
                      padding: "12px 16px",
                      borderBottom: "1px solid var(--border-subtle)",
                      background: item.read
                        ? "transparent"
                        : isUrgent
                        ? "var(--warning-subtle)"
                        : "var(--accent-subtle)",
                      cursor: "pointer",
                      display: "flex",
                      gap: 12,
                      alignItems: "flex-start",
                      transition: "background 0.15s ease",
                      position: "relative",
                      color: "inherit",
                      outline: "none",
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = item.read
                        ? "var(--bg-elevated)"
                        : isUrgent
                        ? "rgba(245, 158, 11, 0.2)"
                        : "rgba(54, 200, 25, 0.2)";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = item.read
                        ? "transparent"
                        : isUrgent
                        ? "var(--warning-subtle)"
                        : "var(--accent-subtle)";
                    }}
                  >
                    {/* Icon container */}
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "var(--radius-md)",
                        background: isUrgent ? "rgba(245, 158, 11, 0.15)" : "var(--bg-elevated)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        marginTop: 2,
                      }}
                    >
                      {getTypeIcon(item.type, item.priority)}
                    </div>

                    {/* Text Details */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 6,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: item.read ? 600 : 700,
                            color: "var(--text-primary)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {item.title}
                        </span>
                        <span style={{ fontSize: 11, color: "var(--text-muted)", flexShrink: 0 }}>
                          {formatRelativeTime(item.timestamp)}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          marginTop: 3,
                          lineHeight: 1.4,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {item.message}
                      </div>

                      {/* Action Button & Mark Read */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginTop: 8,
                          gap: 8,
                        }}
                      >
                        {item.actionLabel && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              fontSize: 11,
                              fontWeight: 700,
                              color: isUrgent ? "var(--warning)" : "var(--accent)",
                              background: isUrgent ? "rgba(245, 158, 11, 0.12)" : "var(--accent-subtle)",
                              padding: "3px 8px",
                              borderRadius: "var(--radius-sm)",
                              transition: "var(--transition)",
                            }}
                          >
                            <span>{item.actionLabel}</span>
                            <ExternalLink size={11} />
                          </span>
                        )}

                        {!item.read && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMarkAsRead(item.id, e);
                            }}
                            title={locale === "am" ? "እንደተነበበ ምልክት አድርግ" : "Mark as read"}
                            style={{
                              border: "1px solid var(--border-subtle)",
                              background: "var(--bg-card)",
                              cursor: "pointer",
                              padding: "3px 8px",
                              color: "var(--text-secondary)",
                              fontSize: 11,
                              fontWeight: 600,
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              marginLeft: "auto",
                              borderRadius: "var(--radius-sm)",
                              transition: "all 0.15s ease",
                            }}
                            onMouseEnter={(e) => {
                              e.stopPropagation();
                              (e.currentTarget as HTMLElement).style.color = "var(--text-primary)";
                              (e.currentTarget as HTMLElement).style.borderColor = "var(--border)";
                              (e.currentTarget as HTMLElement).style.background = "var(--bg-surface)";
                            }}
                            onMouseLeave={(e) => {
                              e.stopPropagation();
                              (e.currentTarget as HTMLElement).style.color = "var(--text-secondary)";
                              (e.currentTarget as HTMLElement).style.borderColor = "var(--border-subtle)";
                              (e.currentTarget as HTMLElement).style.background = "var(--bg-card)";
                            }}
                          >
                            <Check size={12} />
                            <span>{locale === "am" ? "አንብብ" : "Read"}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Unread indicator dot */}
                    {!item.read && (
                      <span
                        style={{
                          position: "absolute",
                          right: 12,
                          top: 12,
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: isUrgent ? "var(--danger)" : "var(--accent)",
                        }}
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Actions */}
          <div
            style={{
              padding: "10px 16px",
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "var(--bg-card)",
              fontSize: 12,
            }}
          >
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0}
              className="btn btn-ghost btn-sm"
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: unreadCount === 0 ? "var(--text-muted)" : "var(--text-primary)",
                padding: "4px 8px",
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <CheckCheck size={13} />
              <span>{locale === "am" ? "ሁሉንም አንብብ" : "Mark all as read"}</span>
            </button>

            {notifications.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="btn btn-ghost btn-sm"
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "var(--text-muted)",
                  padding: "4px 8px",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Trash2 size={12} />
                <span>{locale === "am" ? "አጽዳ" : "Clear all"}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
