import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { z } from "zod";
import { requireAuthUser } from "@/lib/tenant";

const setPasswordSchema = z.object({
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
});

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireAuthUser(req);
    if (!authResult.success) {
      return authResult.response;
    }

    const reqHeaders = await headers();
    const body = await req.json().catch(() => ({}));
    const parseResult = setPasswordSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: parseResult.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { newPassword } = parseResult.data;

    try {
      await auth.api.setPassword({
        body: { newPassword },
        headers: reqHeaders,
      });
      return NextResponse.json({
        success: true,
        message: "Password set successfully. You can now log in with your email and password.",
      });
    } catch (err: any) {
      if (err?.message?.includes("PASSWORD_ALREADY_SET") || err?.code === "PASSWORD_ALREADY_SET") {
        return NextResponse.json(
          { error: "A password is already set on this account. Please use the Change Password form." },
          { status: 400 }
        );
      }
      throw err;
    }
  } catch (err: any) {
    console.error("Error setting initial password:", err);
    return NextResponse.json(
      { error: err.message || "Failed to set password" },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
