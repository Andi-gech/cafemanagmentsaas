import { getDb } from "@/lib/mongodb";
import crypto from "crypto";

const CHAPA_BASE_URL = "https://api.chapa.co/v1";

export function getChapaSecretKey(): string {
  const key = process.env.CHAPA_SECRET_KEY || "CHASECK_TEST-gFVzUEvX8t2gMphMHXxf4v75KOnyHIPE";
  return key.trim();
}

export function getChapaWebhookSecret(): string {
  return (process.env.CHAPA_WEBHOOK_SECRET || "chapa_webhook_secret_dev_hash").trim();
}

export function getBaseAppUrl(): string {
  // If explicitly specified in environment and not pointing to localhost
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL;
  if (configuredUrl && !configuredUrl.includes("localhost")) {
    return configuredUrl.replace(/\/$/, "");
  }

  // Vercel deployment variables
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/\/$/, "")}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`;
  }

  // Production Vercel domain for Chapa payment redirects
  return "https://cafemanagmentsaas.vercel.app";
}

export interface InitializeChapaOptions {
  amount: number | string;
  currency?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  txRef: string;
  callbackUrl?: string;
  returnUrl: string;
  customization?: {
    title?: string;
    description?: string;
    logo?: string;
  };
  meta?: Record<string, any>;
}

export interface ChapaInitResult {
  success: boolean;
  checkoutUrl: string;
  txRef: string;
  rawResponse?: any;
}

export interface ChapaVerifyResult {
  success: boolean;
  status: "success" | "pending" | "failed";
  amount?: number;
  currency?: string;
  paymentMethod?: string;
  txRef: string;
  raw?: any;
  error?: string;
}

/**
 * Validate and normalize email for Chapa API compliance
 */
function normalizeEmail(email?: string, fallbackPhone?: string): string {
  if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    const clean = email.trim().toLowerCase();
    // Do not pass fictional .example or non-MX .et to Chapa
    if (!clean.endsWith("@example.com") && !clean.endsWith("@cafeos.et")) {
      return clean;
    }
  }
  const cleanPhone = (fallbackPhone || "").replace(/\D/g, "");
  const fallbackDomain = process.env.SMTP_USER?.split("@")[1] || "gmail.com";
  if (cleanPhone.length >= 9) {
    return `customer${cleanPhone.slice(-9)}@${fallbackDomain}`;
  }
  return `customer${Date.now().toString().slice(-6)}@${fallbackDomain}`;
}

function sanitizeCustomization(cust?: { title?: string; description?: string; logo?: string }) {
  if (!cust) return undefined;
  const cleanTitle = (cust.title || "CafeOS")
    .replace(/[^a-zA-Z0-9\s._-]/g, "")
    .trim()
    .slice(0, 16);
  const cleanDesc = (cust.description || "Payment")
    .replace(/[^a-zA-Z0-9\s._-]/g, "")
    .trim()
    .slice(0, 50);
  return {
    title: cleanTitle || "CafeOS",
    description: cleanDesc || "Payment",
    ...(cust.logo ? { logo: cust.logo } : {}),
  };
}

/**
 * Initialize a hosted checkout transaction with Chapa
 */
export async function initializeChapaTransaction(
  options: InitializeChapaOptions
): Promise<ChapaInitResult> {
  const secretKey = getChapaSecretKey();
  if (!secretKey) {
    throw new Error("Chapa secret key is not configured");
  }

  const validEmail = normalizeEmail(options.email, options.phoneNumber);
  const numericAmount = Number(options.amount);
  if (isNaN(numericAmount) || numericAmount <= 0) {
    throw new Error("Invalid transaction amount for Chapa checkout");
  }

  const payload: Record<string, any> = {
    amount: numericAmount.toFixed(2),
    currency: options.currency || "ETB",
    email: validEmail,
    first_name: (options.firstName || "Guest").trim(),
    last_name: (options.lastName || "Customer").trim(),
    tx_ref: options.txRef,
    return_url: options.returnUrl,
  };

  if (options.phoneNumber) {
    payload.phone_number = options.phoneNumber.trim();
  }

  if (options.callbackUrl) {
    payload.callback_url = options.callbackUrl;
  }

  if (options.customization) {
    payload.customization = sanitizeCustomization(options.customization);
  }

  if (options.meta) {
    payload.meta = options.meta;
  }

  const response = await fetch(`${CHAPA_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  // Safely parse response — Chapa sometimes returns HTML on errors/outages
  const responseText = await response.text();
  let data: any = {};
  try {
    data = JSON.parse(responseText);
  } catch {
    console.error("Chapa returned non-JSON response:", responseText.slice(0, 200));
    throw new Error(
      `Chapa payment gateway returned an unexpected response (HTTP ${response.status}). ` +
      `This usually means Chapa is temporarily unavailable or the API key is invalid. Please try again shortly.`
    );
  }

  if (!response.ok || data.status !== "success" || !data.data?.checkout_url) {
    const errorMsg =
      typeof data.message === "object"
        ? JSON.stringify(data.message)
        : data.message || `Chapa initialization failed with HTTP ${response.status}`;
    console.error("Chapa Initialize Error:", errorMsg, "Payload:", payload);
    throw new Error(`Chapa payment gateway error: ${errorMsg}`);
  }

  // Record transaction in MongoDB
  try {
    await recordChapaTransaction({
      txRef: options.txRef,
      amount: numericAmount,
      currency: options.currency || "ETB",
      status: "INITIATED",
      checkoutUrl: data.data.checkout_url,
      email: validEmail,
      phoneNumber: options.phoneNumber,
      meta: options.meta || {},
      organizationId: options.meta?.organizationId || options.meta?.orgId,
      createdAt: new Date(),
    });
  } catch (dbErr) {
    console.warn("Failed to record chapa transaction in DB:", dbErr);
  }

  return {
    success: true,
    checkoutUrl: data.data.checkout_url,
    txRef: options.txRef,
    rawResponse: data,
  };
}

/**
 * Verify a transaction status directly with Chapa API
 */
export async function verifyChapaTransaction(txRef: string): Promise<ChapaVerifyResult> {
  const secretKey = getChapaSecretKey();
  if (!secretKey) {
    return {
      success: false,
      status: "failed",
      txRef,
      error: "Chapa secret key is not configured",
    };
  }

  try {
    const response = await fetch(`${CHAPA_BASE_URL}/transaction/verify/${encodeURIComponent(txRef)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.status !== "success") {
      return {
        success: false,
        status: "failed",
        txRef,
        raw: data,
        error: data.message || "Failed to verify transaction with Chapa",
      };
    }

    const txData = data.data || {};
    const isSuccess = txData.status === "success";

    const result: ChapaVerifyResult = {
      success: isSuccess,
      status: isSuccess ? "success" : "failed",
      amount: Number(txData.amount) || undefined,
      currency: txData.currency || "ETB",
      paymentMethod: txData.method || txData.type,
      txRef: txData.tx_ref || txRef,
      raw: txData,
    };

    // Update transaction record in MongoDB
    try {
      const db = await getDb();
      await db.collection("chapa_transactions").updateOne(
        { txRef },
        {
          $set: {
            status: isSuccess ? "SUCCESS" : "FAILED",
            verifiedAt: new Date(),
            verifiedData: txData,
            paymentMethod: txData.method,
          },
        }
      );
    } catch (e) {
      console.warn("Failed to update chapa transaction status in DB:", e);
    }

    return result;
  } catch (err: any) {
    console.error("Error verifying Chapa transaction:", err);
    return {
      success: false,
      status: "failed",
      txRef,
      error: err.message || "Network error verifying transaction",
    };
  }
}

/**
 * Validate webhook HMAC-SHA256 signature
 */
export function verifyChapaWebhookSignature(rawBody: string, signature?: string | null): boolean {
  if (!signature) return false;
  const secret = getChapaWebhookSecret();
  if (!secret) return true; // In dev if secret not set

  try {
    const expectedHash = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");
    return crypto.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(signature));
  } catch {
    return false;
  }
}

/**
 * Persist initiated Chapa transaction
 */
export async function recordChapaTransaction(doc: {
  txRef: string;
  amount: number;
  currency: string;
  status: string;
  checkoutUrl?: string;
  email?: string;
  phoneNumber?: string;
  meta: Record<string, any>;
  organizationId?: string;
  createdAt: Date;
}) {
  const db = await getDb();
  await db.collection("chapa_transactions").updateOne(
    { txRef: doc.txRef },
    { $set: doc },
    { upsert: true }
  );
}

/**
 * Get transaction by txRef
 */
export async function getChapaTransaction(txRef: string) {
  const db = await getDb();
  return await db.collection("chapa_transactions").findOne({ txRef });
}
