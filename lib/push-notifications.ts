import crypto from "crypto";
import { getDb } from "@/lib/mongodb";
import { getVapidPublicKey, getVapidPrivateKey, getVapidSubject } from "@/lib/vapid";

export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionDoc {
  endpoint: string;
  keys: PushSubscriptionKeys;
  userId?: string;
  organizationId: string;
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PushPayload {
  title: string;
  message: string;
  actionUrl?: string;
  priority?: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  type?: string;
  tag?: string;
  icon?: string;
}

/**
 * Encrypt payload using RFC 8291 aes128gcm Content-Encoding
 */
function encryptPayload(payloadStr: string, p256dhB64: string, authB64: string): Buffer {
  const clientPub = Buffer.from(p256dhB64, "base64url");
  const clientAuth = Buffer.from(authB64, "base64url");

  const serverEcdh = crypto.createECDH("prime256v1");
  const serverPub = serverEcdh.generateKeys();

  const sharedSecret = serverEcdh.computeSecret(clientPub);
  const authInfo = Buffer.from("WebPush: info\0", "utf8");

  const ikm = Buffer.from(
    crypto.hkdfSync(
      "sha256",
      sharedSecret,
      clientAuth,
      Buffer.concat([authInfo, clientPub, serverPub]),
      32
    )
  );

  const salt = crypto.randomBytes(16);
  const cek = Buffer.from(
    crypto.hkdfSync(
      "sha256",
      ikm,
      salt,
      Buffer.from("Content-Encoding: aes128gcm\0", "utf8"),
      16
    )
  );
  const nonce = Buffer.from(
    crypto.hkdfSync(
      "sha256",
      ikm,
      salt,
      Buffer.from("Content-Encoding: nonce\0", "utf8"),
      12
    )
  );

  // RFC 8291 section 4: The record is padded with 0x02 delimiter
  const padded = Buffer.concat([Buffer.from(payloadStr, "utf8"), Buffer.from([2])]);

  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const encrypted = Buffer.concat([cipher.update(padded), cipher.final(), cipher.getAuthTag()]);

  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096, 0);

  return Buffer.concat([
    salt,
    recordSize,
    Buffer.from([serverPub.length]),
    serverPub,
    encrypted,
  ]);
}

/**
 * Generate VAPID Authorization header (RFC 8292)
 */
function generateVapidHeader(endpoint: string): string {
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;
  const publicKey = getVapidPublicKey();
  const privateKeyB64 = getVapidPrivateKey();
  const subject = getVapidSubject();

  // DER PKCS#8 prefix for P-256 (prime256v1)
  const pkcs8Prefix = Buffer.from(
    "3041020100301306072a8648ce3d020106082a8648ce3d030107042730250201010420",
    "hex"
  );
  const privKeyDer = Buffer.concat([pkcs8Prefix, Buffer.from(privateKeyB64, "base64url")]);

  const privKeyObj = crypto.createPrivateKey({
    key: privKeyDer,
    format: "der",
    type: "pkcs8",
  });

  const header = Buffer.from(JSON.stringify({ alg: "ES256", typ: "JWT" })).toString("base64url");
  const claims = Buffer.from(
    JSON.stringify({
      aud: audience,
      exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60, // 12 hours
      sub: subject,
    })
  ).toString("base64url");

  const unsignedToken = `${header}.${claims}`;
  const signer = crypto.createSign("SHA256");
  signer.update(unsignedToken);
  const signature = signer.sign(
    { key: privKeyObj, dsaEncoding: "ieee-p1363" },
    "base64url"
  );

  const jwt = `${unsignedToken}.${signature}`;
  return `vapid t=${jwt}, k=${publicKey}`;
}

/**
 * Deliver a push notification payload to a single subscription
 */
export async function sendPushToSubscription(
  subscription: { endpoint: string; keys: PushSubscriptionKeys },
  payload: PushPayload
): Promise<{ success: boolean; status?: number; expired?: boolean }> {
  try {
    const payloadJson = JSON.stringify({
      title: payload.title,
      message: payload.message,
      body: payload.message,
      actionUrl: payload.actionUrl || "/dashboard",
      priority: payload.priority || "NORMAL",
      type: payload.type,
      tag: payload.tag || `cafeos-${Date.now()}`,
      icon: payload.icon || "/icons/icon-192x192.png",
      timestamp: Date.now(),
    });

    const body = encryptPayload(
      payloadJson,
      subscription.keys.p256dh,
      subscription.keys.auth
    );
    const vapidAuth = generateVapidHeader(subscription.endpoint);

    const urgency =
      payload.priority === "URGENT"
        ? "high"
        : payload.priority === "HIGH"
        ? "normal"
        : "low";

    const response = await fetch(subscription.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Encoding": "aes128gcm",
        TTL: "86400",
        Urgency: urgency,
        Authorization: vapidAuth,
      },
      body: new Uint8Array(body),
    });

    if (response.status === 201 || response.status === 200 || response.status === 202) {
      return { success: true, status: response.status };
    }

    // 404 Not Found or 410 Gone indicates the user revoked or expired the push token
    if (response.status === 404 || response.status === 410) {
      return { success: false, status: response.status, expired: true };
    }

    const errText = await response.text().catch(() => "");
    console.warn(`[WebPush] Push endpoint returned HTTP ${response.status}:`, errText.slice(0, 150));
    return { success: false, status: response.status };
  } catch (err: any) {
    console.error("[WebPush] Error sending push to endpoint:", err.message);
    return { success: false };
  }
}

/**
 * Broadcast push notification to all subscribed devices of an organization
 */
export async function sendPushNotificationToOrg(
  organizationId: string,
  payload: PushPayload,
  excludeUserId?: string
): Promise<{ sent: number; failed: number }> {
  try {
    const db = await getDb();
    const query: Record<string, any> = { organizationId };
    if (excludeUserId) {
      query.userId = { $ne: excludeUserId };
    }

    const subscriptions = await db
      .collection<PushSubscriptionDoc>("push_subscriptions")
      .find(query)
      .toArray();

    if (!subscriptions || subscriptions.length === 0) {
      return { sent: 0, failed: 0 };
    }

    let sent = 0;
    let failed = 0;
    const expiredEndpoints: string[] = [];

    await Promise.all(
      subscriptions.map(async (sub) => {
        const res = await sendPushToSubscription(sub, payload);
        if (res.success) {
          sent++;
        } else {
          failed++;
          if (res.expired) {
            expiredEndpoints.push(sub.endpoint);
          }
        }
      })
    );

    // Prune expired subscriptions from DB
    if (expiredEndpoints.length > 0) {
      await db
        .collection("push_subscriptions")
        .deleteMany({ endpoint: { $in: expiredEndpoints } });
    }

    return { sent, failed };
  } catch (err) {
    console.error("[WebPush] Error broadcasting org push notification:", err);
    return { sent: 0, failed: 0 };
  }
}

/**
 * Send push notification to a specific user
 */
export async function sendPushNotificationToUser(
  userId: string,
  organizationId: string,
  payload: PushPayload
): Promise<{ sent: number; failed: number }> {
  try {
    const db = await getDb();
    const subscriptions = await db
      .collection<PushSubscriptionDoc>("push_subscriptions")
      .find({ userId, organizationId })
      .toArray();

    if (!subscriptions || subscriptions.length === 0) {
      return { sent: 0, failed: 0 };
    }

    let sent = 0;
    let failed = 0;
    const expiredEndpoints: string[] = [];

    await Promise.all(
      subscriptions.map(async (sub) => {
        const res = await sendPushToSubscription(sub, payload);
        if (res.success) {
          sent++;
        } else {
          failed++;
          if (res.expired) {
            expiredEndpoints.push(sub.endpoint);
          }
        }
      })
    );

    if (expiredEndpoints.length > 0) {
      await db
        .collection("push_subscriptions")
        .deleteMany({ endpoint: { $in: expiredEndpoints } });
    }

    return { sent, failed };
  } catch (err) {
    console.error("[WebPush] Error sending user push notification:", err);
    return { sent: 0, failed: 0 };
  }
}
