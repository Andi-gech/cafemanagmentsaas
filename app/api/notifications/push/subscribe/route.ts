import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getDb } from "@/lib/mongodb";
import { getVapidPublicKey } from "@/lib/vapid";

export const dynamic = "force-dynamic";

/**
 * GET: Retrieve VAPID Public Key for client pushManager subscription
 */
async function _GET() {
  const publicKey = getVapidPublicKey();
  return NextResponse.json({ publicKey });
}

/**
 * POST: Register or update a browser push subscription
 */
async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) {
      return authResult.response;
    }

    const { org, session } = authResult.data;
    const body = await req.json().catch(() => ({}));
    const { endpoint, keys } = body;

    if (!endpoint || typeof endpoint !== "string") {
      return NextResponse.json(
        { error: "Valid subscription endpoint is required" },
        { status: 400 }
      );
    }

    if (!keys || !keys.p256dh || !keys.auth) {
      return NextResponse.json(
        { error: "Subscription cryptographic keys (p256dh, auth) are required" },
        { status: 400 }
      );
    }

    const userAgent = req.headers.get("user-agent") || undefined;
    const db = await getDb();

    // Ensure unique index on endpoint
    try {
      await db
        .collection("push_subscriptions")
        .createIndex({ endpoint: 1 }, { unique: true });
    } catch {}

    const now = new Date();
    await db.collection("push_subscriptions").updateOne(
      { endpoint },
      {
        $set: {
          endpoint,
          keys: {
            p256dh: String(keys.p256dh).trim(),
            auth: String(keys.auth).trim(),
          },
          userId: session.user.id,
          organizationId: org.id,
          userAgent,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true }
    );

    return NextResponse.json({
      success: true,
      message: "Push notification subscription registered successfully",
    });
  } catch (err: any) {
    console.error("Error in POST /api/notifications/push/subscribe:", err);
    return NextResponse.json(
      { error: err.message || "Failed to register push subscription" },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Unsubscribe a browser endpoint
 */
async function _DELETE(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) {
      return authResult.response;
    }

    const body = await req.json().catch(() => ({}));
    const { endpoint } = body;

    if (!endpoint) {
      return NextResponse.json(
        { error: "Subscription endpoint is required" },
        { status: 400 }
      );
    }

    const db = await getDb();
    await db.collection("push_subscriptions").deleteOne({ endpoint });

    return NextResponse.json({
      success: true,
      message: "Push subscription revoked successfully",
    });
  } catch (err: any) {
    console.error("Error in DELETE /api/notifications/push/subscribe:", err);
    return NextResponse.json(
      { error: err.message || "Failed to unsubscribe" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
export const DELETE = withApiLogging(_DELETE);
