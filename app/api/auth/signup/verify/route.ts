import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { verifyChapaTransaction } from "@/lib/chapa";
import { decryptSecret } from "@/lib/signup-crypto";
import { createOrUpdateSubscription, recordInvoice, PlanType } from "@/lib/subscriptions";
import { auth } from "@/lib/auth";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";
import { sendInvoiceReceiptEmail, sendWelcomeEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { txRef } = body;

    if (!txRef || typeof txRef !== "string") {
      return NextResponse.json(
        { error: "Transaction reference is required" },
        { status: 400 }
      );
    }

    console.log(`[Chapa Signup Verify] Processing verification for txRef: ${txRef}`);

    // 1. Authoritative verification with Chapa API
    const verification = await verifyChapaTransaction(txRef);
    if (!verification.success || verification.status !== "success") {
      console.warn(`[Chapa Signup Verify] Verification failed or pending for ${txRef}:`, verification);
      return NextResponse.json(
        {
          error: "Payment was not confirmed by Chapa. Please verify payment status or try again.",
          status: verification.status || "unverified",
        },
        { status: 402 }
      );
    }

    const db = await getDb();

    // 2. Retrieve pending signup intent
    const pending = await db.collection("pending_signups").findOne({ txRef });
    if (!pending) {
      // Check if already completed
      const existingTx = await db.collection("chapa_transactions").findOne({ txRef });
      if (existingTx && existingTx.meta?.organizationSlug) {
        return NextResponse.json({
          success: true,
          message: "Account and workspace already active",
          organizationSlug: existingTx.meta.organizationSlug,
          plan: existingTx.meta.plan,
        });
      }

      return NextResponse.json(
        { error: "Pending signup session not found or expired. If you were charged, please contact support." },
        { status: 404 }
      );
    }

    let finalOrgSlug = "";
    let finalOrgId = "";
    let userId = "";
    let sessionToken = "";

    // Decrypt password
    let plainPassword = "";
    try {
      plainPassword = decryptSecret(pending.encryptedPassword);
    } catch (decErr) {
      console.error("[Chapa Signup Verify] Failed to decrypt password:", decErr);
    }

    // 3. Check if user already exists
    let existingUser = await db.collection("user").findOne({ email: pending.email });

    if (!existingUser) {
      // Create user through Better-Auth
      try {
        const authResponse = await auth.api.signUpEmail({
          body: {
            name: pending.name,
            email: pending.email,
            password: plainPassword,
          },
        });

        if (authResponse?.user) {
          userId = authResponse.user.id;
          sessionToken = authResponse.token || "";
        }
      } catch (authErr: any) {
        console.error("[Chapa Signup Verify] Error in auth.api.signUpEmail:", authErr);
        // Fallback: Check if user was inserted anyway
        existingUser = await db.collection("user").findOne({ email: pending.email });
        if (existingUser) {
          userId = existingUser.id || existingUser._id?.toString();
        } else {
          throw new Error("Failed to provision user account: " + (authErr.message || "Unknown error"));
        }
      }
    } else {
      userId = existingUser.id || existingUser._id?.toString();
    }

    // Establish official signed Better-Auth session with proper cookies
    let authCookiesHeaders: Headers | null = null;
    if (plainPassword) {
      try {
        const signInRes = await auth.api.signInEmail({
          body: {
            email: pending.email,
            password: plainPassword,
          },
          asResponse: true,
        });
        if (signInRes?.headers) {
          authCookiesHeaders = signInRes.headers;
        }
      } catch (signErr) {
        console.warn("[Chapa Signup Verify] Error establishing signIn session:", signErr);
      }
    }

    // Fallback: If sessionToken not set yet, ensure a database session exists
    if (!sessionToken && userId) {
      sessionToken = randomUUID();
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
      await db.collection("session").insertOne({
        id: randomUUID(),
        token: sessionToken,
        userId: ObjectId.isValid(userId) ? new ObjectId(userId) : userId,
        expiresAt,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);
    }

    // 4. Provision Organization if not already provisioned
    const existingMember = await db.collection("member").findOne({
      userId: ObjectId.isValid(userId) ? new ObjectId(userId) : userId,
      role: "owner",
    });

    if (existingMember && existingMember.organizationId) {
      finalOrgId = existingMember.organizationId;
      const org = await db.collection("organization").findOne({
        $or: [{ id: finalOrgId }, ...(ObjectId.isValid(finalOrgId) ? [{ _id: new ObjectId(finalOrgId) }] : [])],
      });
      finalOrgSlug = org?.slug || "";
    } else {
      finalOrgId = randomUUID();
      const baseSlug = pending.name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 16) || "cafe";

      finalOrgSlug = baseSlug;
      let attempts = 0;
      while (await db.collection("organization").findOne({ slug: finalOrgSlug })) {
        finalOrgSlug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;
        attempts++;
        if (attempts > 5) break;
      }

      const now = new Date();
      const newOrg = {
        _id: finalOrgId as any,
        id: finalOrgId,
        name: `${pending.name}'s Workspace`,
        slug: finalOrgSlug,
        logo: "",
        metadata: {
          themeColor: "#36c819",
          themeMode: "light",
          tagline: "",
        },
        createdAt: now,
      };

      await db.collection("organization").insertOne(newOrg as any);

      const memberId = randomUUID();
      await db.collection("member").insertOne({
        _id: memberId as any,
        id: memberId,
        organizationId: finalOrgId,
        userId: ObjectId.isValid(userId) ? new ObjectId(userId) : userId,
        role: "owner",
        createdAt: now,
      });

      // Elevate account to founder
      await db.collection("user").updateOne(
        { $or: [{ id: userId }, ...(ObjectId.isValid(userId) ? [{ _id: new ObjectId(userId) }] : [])] },
        { $set: { accountType: "founder", updatedAt: now } }
      );
    }

    // 5. Activate paid subscription
    const billingCycle = pending.billingCycle || (pending.plan === "yearly" ? "yearly" : "monthly");
    const endDate = new Date();
    if (billingCycle === "yearly") {
      endDate.setFullYear(endDate.getFullYear() + 1);
    } else {
      endDate.setMonth(endDate.getMonth() + 1);
    }

    const updatedSub = await createOrUpdateSubscription({
      organizationId: finalOrgId,
      userId,
      plan: pending.plan as PlanType,
      billingCycle,
      allowedAccess: true,
      customEndDate: endDate,
    });

    // 6. Record official paid invoice & Chapa transaction
    const invoice = await recordInvoice({
      organizationId: finalOrgId,
      userId,
      userEmail: pending.email,
      plan: pending.plan as PlanType,
      billingCycle,
      amount: verification.amount || pending.amount,
      currency: "ETB",
      periodStart: new Date(),
      periodEnd: updatedSub.endDate,
    });

    if (invoice?.id) {
      await db.collection("invoices").updateOne(
        { id: invoice.id },
        {
          $set: {
            txRef,
            paymentMethod: "CHAPA",
            chapaReference: verification.raw?.reference || txRef,
          },
        }
      );
    }

    // Mark pending signup as completed
    await db.collection("pending_signups").updateOne(
      { txRef },
      {
        $set: {
          status: "completed",
          completedAt: new Date(),
          organizationId: finalOrgId,
          organizationSlug: finalOrgSlug,
          userId,
        },
      }
    );

    // Ensure session sets active organization
    await db.collection("session").updateMany(
      { userId: ObjectId.isValid(userId) ? new ObjectId(userId) : userId },
      { $set: { activeOrganizationId: finalOrgId, updatedAt: new Date() } }
    );

    console.log(`[Chapa Signup Verify] Successfully activated ${pending.email} for org ${finalOrgSlug} on plan ${pending.plan}`);

    // Dispatch automated confirmation emails
    try {
      const origin = req.nextUrl.origin || process.env.BETTER_AUTH_URL || "https://cafemanagmentsaas.vercel.app";
      await sendInvoiceReceiptEmail({
        to: pending.email,
        name: pending.name,
        planName: pending.plan,
        amountETB: verification.amount || pending.amount,
        billingCycle,
        txRef,
        invoiceNumber: invoice?.id,
        periodEnd: updatedSub.endDate,
      });

      await sendWelcomeEmail({
        to: pending.email,
        name: pending.name,
        workspaceUrl: `${origin}/w/${finalOrgSlug}/dashboard`,
        isTrial: false,
      });
    } catch (emailErr) {
      console.warn("[Chapa Signup Verify] Non-blocking email dispatch warning:", emailErr);
    }

    // 7. Prepare response with session cookies
    const response = NextResponse.json({
      success: true,
      message: `Payment confirmed! Welcome to CaféOS on the ${pending.plan.toUpperCase()} plan.`,
      organizationSlug: finalOrgSlug,
      plan: pending.plan,
      email: pending.email,
    });

    // Transfer authentic signed session cookies from Better-Auth
    if (authCookiesHeaders) {
      try {
        const getSetCookieFn = (authCookiesHeaders as any).getSetCookie?.bind(authCookiesHeaders);
        const setCookies: string[] = typeof getSetCookieFn === "function"
          ? getSetCookieFn()
          : [authCookiesHeaders.get("set-cookie")].filter(Boolean) as string[];

        for (const cookieStr of setCookies) {
          if (cookieStr) {
            response.headers.append("set-cookie", cookieStr);
          }
        }
      } catch (cookieErr) {
        console.warn("[Chapa Signup Verify] Error appending auth cookies:", cookieErr);
      }
    } else if (sessionToken) {
      // Fallback unsigned cookie if signIn was not available
      response.cookies.set("better-auth.session_token", sessionToken, {
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    response.cookies.set("active_org_id", finalOrgId, {
      path: "/",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60,
    });

    return response;
  } catch (err: any) {
    console.error("[Chapa Signup Verify Error]:", err);
    return NextResponse.json(
      { error: err.message || "Failed to finalize subscription verification" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
