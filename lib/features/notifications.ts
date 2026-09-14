import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";
import {
  NotificationType,
  NotificationPriority,
  NotificationItem,
  NotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from "@/lib/notifications-client";

export type {
  NotificationType,
  NotificationPriority,
  NotificationItem,
  NotificationPreferences,
};
export { DEFAULT_NOTIFICATION_PREFERENCES };

/**
 * Fetch notification preferences for a user and organization
 */
export async function getNotificationPreferences(
  userId: string,
  organizationId: string
): Promise<NotificationPreferences> {
  try {
    const db = await getDb();
    const doc = await db.collection("notification_preferences").findOne({
      organizationId,
      userId,
    });

    if (doc?.preferences) {
      return { ...DEFAULT_NOTIFICATION_PREFERENCES, ...doc.preferences };
    }
  } catch (err) {
    console.error("Error fetching notification preferences:", err);
  }
  return { ...DEFAULT_NOTIFICATION_PREFERENCES };
}

/**
 * Save notification preferences for a user and organization
 */
export async function saveNotificationPreferences(
  userId: string,
  organizationId: string,
  preferences: Partial<NotificationPreferences>
): Promise<NotificationPreferences> {
  const db = await getDb();
  const current = await getNotificationPreferences(userId, organizationId);
  const updated: NotificationPreferences = {
    ...current,
    ...preferences,
  };

  await db.collection("notification_preferences").updateOne(
    { organizationId, userId },
    {
      $set: {
        organizationId,
        userId,
        preferences: updated,
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );

  return updated;
}

/**
 * Create a persistent notification (e.g. Member Joined, Security, System announcement)
 */
export async function createNotification(data: {
  organizationId: string;
  userId?: string;
  type: NotificationType;
  title: string;
  message: string;
  priority?: NotificationPriority;
  actionUrl?: string;
  actionLabel?: string;
  sourceId?: string;
  metadata?: Record<string, any>;
}): Promise<NotificationItem> {
  const db = await getDb();
  const id = randomUUID();
  const now = new Date();

  const doc = {
    _id: id,
    id,
    organizationId: data.organizationId,
    userId: data.userId || null,
    type: data.type,
    title: data.title,
    message: data.message,
    priority: data.priority || "NORMAL",
    actionUrl: data.actionUrl,
    actionLabel: data.actionLabel,
    sourceId: data.sourceId,
    metadata: data.metadata || {},
    readBy: [] as string[],
    dismissedBy: [] as string[],
    createdAt: now,
  };

  await db.collection("notifications").insertOne(doc as any);

  // Asynchronously dispatch Web Push notifications to subscribed devices
  try {
    const { sendPushNotificationToOrg, sendPushNotificationToUser } = await import("@/lib/push-notifications");
    const pushPayload = {
      title: data.title,
      message: data.message,
      actionUrl: data.actionUrl,
      priority: data.priority || "NORMAL",
      type: data.type,
      tag: `cafeos-${data.type.toLowerCase()}-${doc.id}`,
    };

    if (data.userId) {
      sendPushNotificationToUser(data.userId, data.organizationId, pushPayload).catch((e) =>
        console.warn("[WebPush] Failed sending user push:", e)
      );
    } else {
      sendPushNotificationToOrg(data.organizationId, pushPayload).catch((e) =>
        console.warn("[WebPush] Failed broadcasting org push:", e)
      );
    }
  } catch (pushErr) {
    console.warn("[WebPush] Push dispatch error:", pushErr);
  }

  return {
    id: doc.id,
    organizationId: doc.organizationId,
    userId: doc.userId || undefined,
    type: doc.type,
    title: doc.title,
    message: doc.message,
    timestamp: now.toISOString(),
    read: false,
    priority: doc.priority,
    actionUrl: doc.actionUrl,
    actionLabel: doc.actionLabel,
    sourceId: doc.sourceId,
    metadata: doc.metadata,
  };
}

/**
 * Get aggregated notifications for a user/organization:
 * Combines live operational signals (active service calls, low-stock items, recent orders)
 * with stored audit/system notifications.
 */
export async function getAggregatedNotifications(
  organizationId: string,
  userId: string,
  orgSlug?: string
): Promise<{
  notifications: NotificationItem[];
  unreadCount: number;
  preferences: NotificationPreferences;
}> {
  const db = await getDb();
  const prefs = await getNotificationPreferences(userId, organizationId);

  // Read state stored in user's read tracking record
  const stateDoc = await db.collection("notification_state").findOne({
    organizationId,
    userId,
  });
  const readIds = new Set<string>(stateDoc?.readIds || []);
  const dismissedIds = new Set<string>(stateDoc?.dismissedIds || []);

  const items: NotificationItem[] = [];
  const baseSlug = orgSlug || "workspace";

  // 1. Live Table Service Calls (URGENT)
  if (prefs.serviceCalls !== false) {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const query = {
        $and: [
          {
            $or: [
              { organizationId },
              ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
            ],
          },
          { status: { $in: ["PENDING", "ACKNOWLEDGED"] } },
          { createdAt: { $gte: todayStart } },
        ],
      };

      const calls = await db
        .collection("service_calls")
        .find(query)
        .sort({ createdAt: -1 })
        .limit(10)
        .toArray();

      for (const call of calls) {
        const id = `sc-${call.id || call._id.toString()}`;
        if (dismissedIds.has(id)) continue;

        const isAcknowledged = call.status === "ACKNOWLEDGED";
        const callTypeLabel = (call.type || "CALL_WAITER").replace(/_/g, " ");

        items.push({
          id,
          organizationId,
          type: "SERVICE_CALL",
          title: `Table #${call.tableNumber}: ${callTypeLabel}`,
          message: call.customNote
            ? `Note: ${call.customNote}`
            : `Guest at Table #${call.tableNumber} requested ${callTypeLabel.toLowerCase()}`,
          timestamp: new Date(call.createdAt || Date.now()).toISOString(),
          read: isAcknowledged || readIds.has(id),
          priority: isAcknowledged ? "NORMAL" : "URGENT",
          actionUrl: `/w/${baseSlug}/pos`,
          actionLabel: isAcknowledged ? "View in POS" : "Attend Table",
          sourceId: call.id || call._id.toString(),
          metadata: { tableNumber: call.tableNumber, status: call.status, callId: call.id || call._id.toString() },
        });
      }
    } catch (err) {
      console.error("Error aggregating service calls:", err);
    }
  }

  // 2. Low Stock Alerts (HIGH)
  if (prefs.lowStock !== false) {
    try {
      const query: any = {
        $and: [
          {
            $or: [
              { organizationId },
              ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
            ],
          },
          { minAlertThreshold: { $gt: 0 } },
          { $expr: { $lte: ["$currentStock", "$minAlertThreshold"] } },
        ],
      };

      const lowStockItems = await db
        .collection("inventory_items")
        .find(query)
        .limit(8)
        .toArray();

      for (const item of lowStockItems) {
        const id = `stock-${item.id || item._id.toString()}`;
        if (dismissedIds.has(id)) continue;

        const isZero = (item.currentStock || 0) <= 0;
        items.push({
          id,
          organizationId,
          type: "LOW_STOCK",
          title: isZero ? `Out of Stock: ${item.name}` : `Low Stock: ${item.name}`,
          message: `Current stock is ${item.currentStock} ${item.unit} (Alert threshold: ${item.minAlertThreshold} ${item.unit})`,
          timestamp: new Date(item.updatedAt || item.createdAt || Date.now()).toISOString(),
          read: readIds.has(id),
          priority: isZero ? "URGENT" : "HIGH",
          actionUrl: `/w/${baseSlug}/inventory`,
          actionLabel: "Restock Item",
          sourceId: item.id || item._id.toString(),
          metadata: { itemId: item.id || item._id.toString(), currentStock: item.currentStock, unit: item.unit },
        });
      }
    } catch (err) {
      console.error("Error aggregating low stock:", err);
    }
  }

  // 3. New / Active Orders
  if (prefs.newOrders !== false) {
    try {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const query: any = {
        $and: [
          {
            $or: [
              { organizationId },
              ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
            ],
          },
          { status: "ACTIVE" },
          { createdAt: { $gte: oneHourAgo } },
        ],
      };

      const orders = await db
        .collection("orders")
        .find(query)
        .sort({ createdAt: -1 })
        .limit(5)
        .toArray();

      for (const order of orders) {
        const id = `ord-${order.id || order._id.toString()}`;
        if (dismissedIds.has(id)) continue;

        const count = order.items?.length || 0;
        items.push({
          id,
          organizationId,
          type: "NEW_ORDER",
          title: `Active Order #${order.orderNumber || 1} • ${order.tableName || "Table"}`,
          message: `${count} item${count === 1 ? "" : "s"} • Total ETB ${(order.totalETB || 0).toLocaleString()}`,
          timestamp: new Date(order.createdAt || Date.now()).toISOString(),
          read: readIds.has(id),
          priority: "NORMAL",
          actionUrl: `/w/${baseSlug}/pos`,
          actionLabel: "View Order",
          sourceId: order.id || order._id.toString(),
          metadata: { orderId: order.id || order._id.toString(), orderNumber: order.orderNumber },
        });
      }
    } catch (err) {
      console.error("Error aggregating orders:", err);
    }
  }

  // 4. Confirmed Dining Reservations
  if (prefs.reservations !== false) {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const query: any = {
        $and: [
          {
            $or: [
              { organizationId },
              ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
            ],
          },
          { status: "CONFIRMED" },
          { createdAt: { $gte: todayStart } },
        ],
      };

      const reservations = await db
        .collection("reservations")
        .find(query)
        .sort({ createdAt: -1 })
        .limit(5)
        .toArray();

      for (const res of reservations) {
        const id = `res-${res.id || res._id.toString()}`;
        if (dismissedIds.has(id)) continue;

        items.push({
          id,
          organizationId,
          type: "RESERVATION",
          title: `Reservation: ${res.guestName}`,
          message: `Party of ${res.partySize || 1} for ${res.date} at ${res.time}${res.tableNumber ? ` (Table #${res.tableNumber})` : ""}`,
          timestamp: new Date(res.createdAt || Date.now()).toISOString(),
          read: readIds.has(id),
          priority: "NORMAL",
          actionUrl: `/w/${baseSlug}/tables`,
          actionLabel: "View Tables",
          sourceId: res.id || res._id.toString(),
        });
      }
    } catch (err) {
      console.error("Error aggregating reservations:", err);
    }
  }

  // 5. Stored Notifications (Team joins, security alerts, product updates)
  try {
    const query: any = {
      $and: [
        {
          $or: [
            { organizationId },
            ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
          ],
        },
        {
          $or: [
            { userId: null },
            { userId: undefined },
            { userId },
            ...(ObjectId.isValid(userId) ? [{ userId: new ObjectId(userId) }] : []),
          ],
        },
      ],
    };

    const storedList = await db
      .collection("notifications")
      .find(query)
      .sort({ createdAt: -1 })
      .limit(15)
      .toArray();

    for (const doc of storedList) {
      const id = doc.id || doc._id.toString();
      if (dismissedIds.has(id) || doc.dismissedBy?.includes(userId)) continue;

      const isRead = doc.readBy?.includes(userId) || readIds.has(id);

      items.push({
        id,
        organizationId: doc.organizationId,
        userId: doc.userId,
        type: doc.type || "SYSTEM",
        title: doc.title,
        message: doc.message,
        timestamp: new Date(doc.createdAt || Date.now()).toISOString(),
        read: isRead,
        priority: doc.priority || "NORMAL",
        actionUrl: doc.actionUrl,
        actionLabel: doc.actionLabel,
        sourceId: doc.sourceId,
        metadata: doc.metadata,
      });
    }
  } catch (err) {
    console.error("Error loading stored notifications:", err);
  }

  // Sort: URGENT unread first, then by timestamp descending
  items.sort((a, b) => {
    if (!a.read && b.read) return -1;
    if (a.read && !b.read) return 1;
    if (!a.read && !b.read) {
      if (a.priority === "URGENT" && b.priority !== "URGENT") return -1;
      if (a.priority !== "URGENT" && b.priority === "URGENT") return 1;
    }
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });

  const unreadCount = items.filter((item) => !item.read).length;

  return {
    notifications: items,
    unreadCount,
    preferences: prefs,
  };
}

/**
 * Mark a single notification as read
 */
export async function markNotificationRead(
  organizationId: string,
  userId: string,
  notificationId: string
): Promise<boolean> {
  const db = await getDb();

  // 1. Add to user notification_state
  await db.collection("notification_state").updateOne(
    { organizationId, userId },
    {
      $addToSet: { readIds: notificationId },
      $set: { updatedAt: new Date() },
    },
    { upsert: true }
  );

  // 2. If stored in notifications collection, also record in readBy
  if (!notificationId.startsWith("sc-") && !notificationId.startsWith("stock-") && !notificationId.startsWith("ord-") && !notificationId.startsWith("res-")) {
    await db.collection("notifications").updateOne(
      {
        $or: [
          { id: notificationId },
          ...(ObjectId.isValid(notificationId) ? [{ _id: new ObjectId(notificationId) }] : []),
        ],
      },
      { $addToSet: { readBy: userId } }
    ).catch(() => {});
  }

  return true;
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllNotificationsRead(
  organizationId: string,
  userId: string,
  notificationIds: string[]
): Promise<boolean> {
  const db = await getDb();

  await db.collection("notification_state").updateOne(
    { organizationId, userId },
    {
      $addToSet: { readIds: { $each: notificationIds } },
      $set: { updatedAt: new Date() },
    },
    { upsert: true }
  );

  // Update stored collection docs as well
  const storedIds = notificationIds.filter(
    (id) => !id.startsWith("sc-") && !id.startsWith("stock-") && !id.startsWith("ord-") && !id.startsWith("res-")
  );

  if (storedIds.length > 0) {
    const conditions = storedIds.map((id) => ({ id }));
    await db.collection("notifications").updateMany(
      { $or: conditions },
      { $addToSet: { readBy: userId } }
    ).catch(() => {});
  }

  return true;
}

/**
 * Clear/dismiss notifications for a user
 */
export async function clearNotifications(
  organizationId: string,
  userId: string,
  notificationIds: string[]
): Promise<boolean> {
  const db = await getDb();

  await db.collection("notification_state").updateOne(
    { organizationId, userId },
    {
      $addToSet: { dismissedIds: { $each: notificationIds } },
      $set: { updatedAt: new Date() },
    },
    { upsert: true }
  );

  return true;
}
