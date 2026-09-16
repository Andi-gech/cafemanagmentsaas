import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { SUBSCRIPTION_CONFIG, PlanId } from "@/config/subscriptions";
import { initializeChapaTransaction, getBaseAppUrl } from "@/lib/chapa";
import { encryptSecret } from "@/lib/signup-crypto";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { name, email, password, plan, billingCycle = "monthly" } = body;

    // 1. Validation
    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name (minimum 2 characters)" },
        { status: 400 }
      );
    }

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please provide a valid email address" },
        { status: 400 }
      );
    }

    if (!password || typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long" },
        { status: 400 }
      );
    }

    // Plan validation - must be a paid plan
    const VALID_PAID_PLANS: PlanId[] = ["starter", "cafe", "hotel", "monthly", "yearly"];
    if (!plan || !VALID_PAID_PLANS.includes(plan as PlanId)) {
      return NextResponse.json(
        { error: "Invalid plan selected for paid signup. Free plan does not require Chapa checkout." },
        { status: 400 }
      );
    }

    const planConfig = SUBSCRIPTION_CONFIG.plans[plan as PlanId];
    if (!planConfig || !planConfig.price || planConfig.price <= 0) {
      return NextResponse.json(
        { error: "Plan configuration or price not found" },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const db = await getDb();

    // 2. Prevent duplicate user registrations before initiating payment
    const existingUser = await db.collection("user").findOne({ email: cleanEmail });
    if (existingUser) {
      return NextResponse.json(
        {
          error: "An account with this email address already exists. Please sign in instead.",
          code: "USER_EXISTS",
        },
        { status: 409 }
      );
    }

    // Ensure TTL and index on pending_signups
    try {
      await db.collection("pending_signups").createIndex(
        { txRef: 1 },
        { unique: true, name: "unique_pending_signup_tx" }
      );
      await db.collection("pending_signups").createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0, name: "ttl_pending_signup_expiry" }
      );
    } catch {
      // index might already exist
    }

    // 3. Generate unique transaction reference and encrypt credentials
    const txRef = `SIGNUP-${randomUUID().slice(0, 8)}-${Date.now()}`;
    const encryptedPassword = encryptSecret(password);
    const resolvedCycle = plan === "yearly" ? "yearly" : billingCycle || "monthly";

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour TTL
    const now = new Date();

    await db.collection("pending_signups").insertOne({
      txRef,
      name: cleanName,
      email: cleanEmail,
      encryptedPassword,
      plan,
      billingCycle: resolvedCycle,
      amount: planConfig.price,
      currency: "ETB",
      status: "pending_payment",
      createdAt: now,
      expiresAt,
    });

    // 4. Initialize Chapa Checkout session
    const baseUrl = getBaseAppUrl();
    const returnUrl = `${baseUrl}/sign-up/verify?tx_ref=${encodeURIComponent(txRef)}`;
    const callbackUrl = `${baseUrl}/api/payments/chapa/webhook`;

    const nameParts = cleanName.split(" ");
    const firstName = nameParts[0] || "Customer";
    const lastName = nameParts.slice(1).join(" ") || "Account";

    const chapaResult = await initializeChapaTransaction({
      amount: planConfig.price,
      currency: "ETB",
      email: cleanEmail,
      firstName,
      lastName,
      txRef,
      returnUrl,
      callbackUrl,
      customization: {
        title: "CaféOS Sign-Up",
        description: `${planConfig.name} (${planConfig.price.toLocaleString()} ETB)`,
      },
      meta: {
        type: "SIGNUP_SUBSCRIPTION",
        txRef,
        plan,
        billingCycle: resolvedCycle,
        email: cleanEmail,
        name: cleanName,
        amount: planConfig.price,
      },
    });

    console.log(`[Chapa Signup] Created checkout session for ${cleanEmail} (${plan}, ${planConfig.price} ETB), txRef: ${txRef}`);

    return NextResponse.json({
      success: true,
      checkoutUrl: chapaResult.checkoutUrl,
      txRef,
      plan,
      amount: planConfig.price,
      currency: "ETB",
    });
  } catch (err: any) {
    console.error("Error creating Chapa signup checkout:", err);
    return NextResponse.json(
      { error: err.message || "Failed to initialize Chapa checkout. Please try again." },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
