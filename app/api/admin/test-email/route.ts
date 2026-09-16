import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { verifySmtpConnection, sendTestEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

/**
 * GET: Verify SMTP socket connectivity and configuration
 */
async function _GET() {
  try {
    const check = await verifySmtpConnection();
    return NextResponse.json({
      status: check.success ? "connected" : "error",
      message: check.message,
      smtpUser: process.env.SMTP_USER || "newtoktoklast@gmail.com",
      smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
      smtpPort: process.env.SMTP_PORT || "587",
    });
  } catch (err: any) {
    return NextResponse.json(
      { status: "error", error: err.message || "Failed to verify SMTP connection" },
      { status: 500 }
    );
  }
}

/**
 * POST: Send a live test email to any specified recipient
 */
async function _POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const recipient = (body.to as string) || process.env.SMTP_USER || "newtoktoklast@gmail.com";

    const result = await sendTestEmail({ to: recipient });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Failed to dispatch test email" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Diagnostic test email dispatched successfully to ${recipient}!`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Error processing test email request" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
