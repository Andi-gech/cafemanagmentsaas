import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import clientPromise, { getDb } from "@/lib/mongodb";
import { validateSuperAdminSession } from "@/lib/admin";
import { verifySmtpConnection, sendTestEmail } from "@/lib/email";
import { recordAdminAuditLog } from "@/lib/audit";

function maskString(val: string | undefined, visibleStart = 4, visibleEnd = 4): string {
  if (!val) return "Not Configured";
  if (val.length <= visibleStart + visibleEnd) return "********";
  return `${val.slice(0, visibleStart)}...${val.slice(-visibleEnd)}`;
}

async function _GET() {
  const session = await validateSuperAdminSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  // 1. Database Probe
  let dbStatus = {
    healthy: false,
    latencyMs: 0,
    dbName: "",
    collectionsCount: 0,
    error: null as string | null,
  };

  try {
    const start = performance.now();
    const client = await clientPromise;
    const db = client.db();
    await db.command({ ping: 1 });
    const latency = Math.round(performance.now() - start);

    const collections = await db.listCollections().toArray();

    dbStatus = {
      healthy: true,
      latencyMs: latency,
      dbName: db.databaseName,
      collectionsCount: collections.length,
      error: null,
    };
  } catch (err: any) {
    dbStatus = {
      healthy: false,
      latencyMs: 0,
      dbName: "",
      collectionsCount: 0,
      error: err.message || "Failed to reach MongoDB server",
    };
  }

  // 2. SMTP Mailer Probe
  const smtpProbe = await verifySmtpConnection();

  // 3. Environment Variables Audit
  const envChecklist = [
    {
      key: "MONGODB_URI",
      label: "MongoDB Connection String",
      configured: Boolean(process.env.MONGODB_URI),
      required: true,
      maskedValue: maskString(process.env.MONGODB_URI, 14, 10),
      description: "Primary database connection for multi-tenant data",
    },
    {
      key: "BETTER_AUTH_SECRET",
      label: "Better Auth Secret",
      configured: Boolean(process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_SECRET.length >= 16),
      required: true,
      maskedValue: maskString(process.env.BETTER_AUTH_SECRET, 4, 4),
      description: "JWT signing and session cryptographic secret",
    },
    {
      key: "BETTER_AUTH_URL",
      label: "Better Auth Canonical URL",
      configured: Boolean(process.env.BETTER_AUTH_URL),
      required: true,
      maskedValue: process.env.BETTER_AUTH_URL || "Not set",
      description: "Root URL used for auth redirects & webhooks",
    },
    {
      key: "SUPER_ADMIN_EMAILS",
      label: "Super Admin Whitelist",
      configured: Boolean(process.env.SUPER_ADMIN_EMAILS),
      required: true,
      maskedValue: process.env.SUPER_ADMIN_EMAILS
        ? `${process.env.SUPER_ADMIN_EMAILS.split(",").length} admin(s) specified`
        : "Not set",
      description: "Authorized email addresses with root superadmin access",
    },
    {
      key: "CHAPA_SECRET_KEY",
      label: "Chapa Secret Key",
      configured: Boolean(process.env.CHAPA_SECRET_KEY),
      required: true,
      maskedValue: maskString(process.env.CHAPA_SECRET_KEY, 7, 4),
      description: "Chapa payment gateway server-to-server API key",
    },
    {
      key: "CHAPA_WEBHOOK_SECRET",
      label: "Chapa Webhook Secret",
      configured: Boolean(process.env.CHAPA_WEBHOOK_SECRET),
      required: false,
      maskedValue: maskString(process.env.CHAPA_WEBHOOK_SECRET, 4, 4),
      description: "HMAC signature secret for tamper-proof webhook verification",
    },
    {
      key: "SMTP_CONFIG",
      label: "SMTP Mail Credentials",
      configured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
      required: true,
      maskedValue: process.env.SMTP_HOST
        ? `${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587} (${maskString(process.env.SMTP_USER, 3, 7)})`
        : "Not set",
      description: "Nodemailer transactional email delivery credentials",
    },
    {
      key: "VAPID_KEYS",
      label: "Web Push (VAPID)",
      configured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
      required: false,
      maskedValue: maskString(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, 8, 8),
      description: "Service Worker push notification infrastructure",
    },
    {
      key: "GOOGLE_OAUTH",
      label: "Google OAuth (Social Login)",
      configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      required: false,
      maskedValue: maskString(process.env.GOOGLE_CLIENT_ID, 6, 12),
      description: "Optional single sign-on authentication provider",
    },
  ];

  // 4. Runtime Metrics
  const mem = process.memoryUsage();
  const runtime = {
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    memory: {
      rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
      heapTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
    },
  };

  return NextResponse.json({
    db: dbStatus,
    smtp: {
      healthy: smtpProbe.success,
      message: smtpProbe.message,
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: process.env.SMTP_PORT || "587",
      from: process.env.SMTP_FROM || `"CaféOS Suite" <${process.env.SMTP_USER || "mailer"}>`,
    },
    envChecklist,
    runtime,
  });
}

async function _POST(req: NextRequest) {
  const session = await validateSuperAdminSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { action, email } = body;

    if (action === "send_test_email") {
      if (!email || !email.includes("@")) {
        return NextResponse.json({ error: "A valid recipient email address is required" }, { status: 400 });
      }

      const res = await sendTestEmail({ to: email });

      if (!res.success) {
        return NextResponse.json(
          { error: res.error || "Failed to deliver test email via SMTP transporter" },
          { status: 500 }
        );
      }

      // Record audit log
      await recordAdminAuditLog({
        adminId: session.user.id,
        adminEmail: session.user.email,
        action: "SYSTEM_TEST_EMAIL_SENT",
        category: "system",
        targetType: "system",
        metadata: {
          recipient: email,
          smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
        },
      });

      return NextResponse.json({
        success: true,
        message: `Diagnostic test email dispatched successfully to ${email}. Check inbox or spam folder.`,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to process diagnostics request" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
