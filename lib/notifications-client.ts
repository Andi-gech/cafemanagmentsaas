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
 * Trigger a native system/desktop notification
 */
export function showDesktopNotification(
  title: string,
  options?: {
    body?: string;
    icon?: string;
    tag?: string;
    onClick?: () => void;
  }
) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    const notif = new Notification(title, {
      body: options?.body,
      icon: options?.icon || "/favicon.ico",
      tag: options?.tag,
    });

    if (options?.onClick) {
      notif.onclick = () => {
        window.focus();
        options.onClick?.();
        notif.close();
      };
    }
  } catch {
    // Desktop notifications blocked or in background without active service worker
  }
}
