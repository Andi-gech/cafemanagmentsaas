"use client";

/**
 * Audio Synthesizer Engine using native Web Audio API.
 * Produces crisp, beautiful acoustic cafe chimes with 0 external sound files or asset latency.
 */
let audioCtxInstance: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxInstance || audioCtxInstance.state === "closed") {
      audioCtxInstance = new AudioCtx();
    }
    if (audioCtxInstance.state === "suspended") {
      audioCtxInstance.resume().catch(() => {});
    }
    return audioCtxInstance;
  } catch {
    return null;
  }
}

export type NotificationType =
  | "SERVICE_CALL"
  | "NEW_ORDER"
  | "LOW_STOCK"
  | "RESERVATION"
  | "ROOM_BOOKING"
  | "MEMBER_JOINED"
  | "SECURITY"
  | "SYSTEM";

export type NotificationPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export interface NotificationItem {
  id: string;
  organizationId: string;
  userId?: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string; // ISO string
  read: boolean;
  priority: NotificationPriority;
  actionUrl?: string;
  actionLabel?: string;
  sourceId?: string;
  metadata?: Record<string, any>;
}

export interface NotificationPreferences {
  serviceCalls: boolean;
  newOrders: boolean;
  lowStock: boolean;
  reservations: boolean;
  roomBookings: boolean;
  memberJoined: boolean;
  securityAlerts: boolean;
  productUpdates: boolean;
  weeklyDigest: boolean;
  soundEnabled: boolean;
  browserPushEnabled: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  serviceCalls: true,
  newOrders: true,
  lowStock: true,
  reservations: true,
  roomBookings: true,
  memberJoined: true,
  securityAlerts: true,
  productUpdates: true,
  weeklyDigest: true,
  soundEnabled: true,
  browserPushEnabled: false,
};

export type ChimeType = "service_bell" | "order" | "warning" | "info";

export function playNotificationSound(type: ChimeType = "service_bell") {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    if (type === "service_bell") {
      // Pleasant brass service bell ping (Dual harmonic: 1046Hz C6 + 1568Hz G6)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(1046.5, now);
      osc1.frequency.exponentialRampToValueAtTime(1040, now + 0.6);

      osc2.type = "sine";
      osc2.frequency.setValueAtTime(1567.98, now);
      osc2.frequency.exponentialRampToValueAtTime(1560, now + 0.5);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.7);
      osc2.stop(now + 0.7);
    } else if (type === "order") {
      // Ascending pleasant two-tone kitchen chime (784Hz G5 -> 1046Hz C6)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(783.99, now);
      osc.frequency.setValueAtTime(1046.5, now + 0.15);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.setValueAtTime(0.25, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.6);
    } else if (type === "warning") {
      // Gentle warning double pulse (440Hz -> 370Hz)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(390, now + 0.35);

      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.4);
    } else {
      // Clean short ping (880Hz A5)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.35);
    }
  } catch {
    // Audio playback prevented by browser autoplay policy
  }
}

/**
 * Check Desktop Notification permission
 */
export function getDesktopNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

/**
 * Request Desktop Notification permission
 */
export async function requestDesktopNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return "denied";
  }
}

/**
 * Convert URL-safe base64 string to Uint8Array for PushManager applicationServerKey
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Check if the current browser session has an active Push subscription
 */
export async function isPushSubscribed(): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return false;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

/**
 * Subscribe client device to Web Push notifications
 */
export async function subscribeToPushNotifications(
  organizationId: string
): Promise<{ success: boolean; error?: string }> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return {
      success: false,
      error: "Push notifications are not supported in this browser.",
    };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { success: false, error: "Notification permission was denied." };
    }

    const reg = await navigator.serviceWorker.ready;
    if (!reg) {
      return { success: false, error: "Service Worker is not ready." };
    }

    // Retrieve VAPID Public Key from server API
    const keyRes = await fetch("/api/notifications/push/subscribe");
    if (!keyRes.ok) {
      return { success: false, error: "Failed to fetch push server key." };
    }
    const { publicKey } = await keyRes.json();
    if (!publicKey) {
      return { success: false, error: "Server VAPID public key is missing." };
    }

    const applicationServerKey = urlBase64ToUint8Array(publicKey);
    let subscription = await reg.pushManager.getSubscription();

    if (subscription) {
      // Unsubscribe existing to refresh key
      await subscription.unsubscribe().catch(() => {});
    }

    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as unknown as BufferSource,
    });

    const subJson = subscription.toJSON();
    const saveRes = await fetch("/api/notifications/push/subscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-organization-id": organizationId,
      },
      body: JSON.stringify({
        endpoint: subJson.endpoint,
        keys: subJson.keys,
      }),
    });

    if (!saveRes.ok) {
      const err = await saveRes.json().catch(() => ({}));
      return {
        success: false,
        error: err.error || "Failed to save push subscription on server.",
      };
    }

    return { success: true };
  } catch (err: any) {
    console.error("[WebPush Client] Subscription error:", err);
    return {
      success: false,
      error: err.message || "Failed to subscribe to push notifications.",
    };
  }
}

/**
 * Unsubscribe client device from Web Push notifications
 */
export async function unsubscribeFromPushNotifications(
  organizationId: string
): Promise<{ success: boolean }> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return { success: false };
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    const subscription = await reg.pushManager.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();
      await fetch("/api/notifications/push/subscribe", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": organizationId,
        },
        body: JSON.stringify({ endpoint }),
      }).catch(() => {});
    }
    return { success: true };
  } catch (err) {
    console.error("[WebPush Client] Unsubscribe error:", err);
    return { success: false };
  }
}

/**
 * Trigger a native system/desktop notification
 */
export async function showDesktopNotification(
  title: string,
  options?: {
    body?: string;
    icon?: string;
    tag?: string;
    actionUrl?: string;
    onClick?: () => void;
  }
) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    // Prefer Service Worker notification if available
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && "showNotification" in reg) {
        await reg.showNotification(title, {
          body: options?.body,
          icon: options?.icon || "/icons/icon-192x192.png",
          badge: "/icons/favicon-32x32.png",
          tag: options?.tag,
          data: {
            url: options?.actionUrl || "/dashboard",
          },
        });
        return;
      }
    }

    // Fallback to standard window Notification
    const notif = new Notification(title, {
      body: options?.body,
      icon: options?.icon || "/icons/icon-192x192.png",
      tag: options?.tag,
    });

    if (options?.onClick || options?.actionUrl) {
      notif.onclick = () => {
        window.focus();
        if (options.onClick) {
          options.onClick();
        } else if (options.actionUrl) {
          window.location.href = options.actionUrl;
        }
        notif.close();
      };
    }
  } catch {
    // Notifications blocked or browser background limitation
  }
}
