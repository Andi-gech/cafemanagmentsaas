import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { validateSuperAdminSession } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";

async function _POST(request: NextRequest) {
  try {
    const adminSession = await validateSuperAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const { email } = body || {};

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const db = await getDb();
    const result = await db.collection("user").updateOne(
      { email: email.trim().toLowerCase() },
      { $set: { role: "admin", updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: `User with email ${email} not found` }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: `User ${email} has been granted Admin privileges by ${adminSession.user.email}.`,
    });
  } catch (err: any) {
    console.error("Error in admin promotion:", err);
    return NextResponse.json({ error: err.message || "Failed to set role" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
