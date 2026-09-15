import nodemailer, { type Transporter } from "nodemailer";

/**
 * Global SMTP Transporter configuration
 */
const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
const smtpPort = Number(process.env.SMTP_PORT) || 587;
const smtpSecure = process.env.SMTP_SECURE === "true";
const smtpUser = process.env.SMTP_USER || "newtoktoklast@gmail.com";
// Support app password with or without spaces
const smtpPass = (process.env.SMTP_PASS || "fodywhthqillfgif").replace(/\s+/g, "");
const defaultFrom = process.env.SMTP_FROM || `"CaféOS Suite" <${smtpUser}>`;

let transporterInstance: Transporter | null = null;

export function getEmailTransporter(): Transporter {
  if (!transporterInstance) {
    transporterInstance = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      tls: {
        rejectUnauthorized: false,
      },
    });
  }
  return transporterInstance;
}

/**
 * Diagnostic utility to verify SMTP socket connectivity
 */
export async function verifySmtpConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const transporter = getEmailTransporter();
    await transporter.verify();
    return { success: true, message: `SMTP connection established successfully with ${smtpHost}:${smtpPort} as ${smtpUser}` };
  } catch (err: any) {
    console.error("[Nodemailer] SMTP Verification failed:", err);
    return { success: false, message: err.message || "Failed to establish SMTP connection" };
  }
}

/**
 * Base email layout with premium branding, responsive container, and high contrast styling
 */
function renderEmailShell({
  title,
  preheader,
  contentHtml,
  footerNote,
}: {
  title: string;
  preheader: string;
  contentHtml: string;
  footerNote?: string;
}): string {
  const currentYear = new Date().getFullYear();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "https://cafemanagmentsaas.vercel.app";

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <title>${title}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #0b1118;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #e2e8f0;
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      table-layout: fixed;
      background-color: #0b1118;
      padding-top: 36px;
      padding-bottom: 48px;
    }
    .main {
      background-color: #111a24;
      margin: 0 auto;
      width: 100%;
      max-width: 580px;
      border-spacing: 0;
      border-radius: 16px;
      border: 1px solid #1e293b;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      padding: 32px 36px;
      text-align: left;
    }
    .header-logo {
      display: inline-block;
      width: 40px;
      height: 40px;
      line-height: 40px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.2);
      color: #ffffff;
      font-weight: 800;
      font-size: 22px;
      text-align: center;
      margin-right: 12px;
      vertical-align: middle;
    }
    .header-title {
      display: inline-block;
      vertical-align: middle;
      color: #ffffff;
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.5px;
      margin: 0;
    }
    .body-content {
      padding: 36px 36px 28px 36px;
      color: #cbd5e1;
      font-size: 15px;
      line-height: 1.65;
    }
    h1, h2, h3 {
      color: #f8fafc;
      margin-top: 0;
      font-weight: 700;
    }
    .btn {
      display: inline-block;
      background: #10b981;
      color: #ffffff !important;
      text-decoration: none;
      font-weight: 700;
      font-size: 15px;
      padding: 14px 28px;
      border-radius: 10px;
      box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
      margin: 20px 0;
      text-align: center;
    }
    .btn:hover {
      background: #059669;
    }
    .info-card {
      background: #1a2432;
      border: 1px solid #283548;
      border-radius: 12px;
      padding: 18px 20px;
      margin: 20px 0;
    }
    .footer {
      padding: 24px 36px 36px 36px;
      text-align: center;
      font-size: 12px;
      color: #64748b;
      line-height: 1.6;
      border-top: 1px solid #1e293b;
    }
    .footer a {
      color: #10b981;
      text-decoration: none;
    }
    .preheader {
      display: none;
      font-size: 1px;
      line-height: 1px;
      max-height: 0px;
      max-width: 0px;
      opacity: 0;
      overflow: hidden;
    }
  </style>
</head>
<body>
  <span class="preheader">${preheader}</span>
  <table class="wrapper" role="presentation" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center">
        <table class="main" role="presentation" cellpadding="0" cellspacing="0">
          <tr>
            <td class="header">
              <span class="header-logo">C</span>
              <h2 class="header-title">CaféOS Suite</h2>
            </td>
          </tr>
          <tr>
            <td class="body-content">
              ${contentHtml}
            </td>
          </tr>
          <tr>
            <td class="footer">
              ${footerNote ? `<p style="margin-bottom: 12px;">${footerNote}</p>` : ""}
              <p style="margin: 0 0 6px 0;">
                CaféOS Hospitality & Point-of-Sale Infrastructure
              </p>
              <p style="margin: 0;">
                © ${currentYear} CaféOS. All rights reserved. • <a href="${appUrl}">Visit Portal</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

/**
 * 1. User Registration / Welcome Email
 */
export async function sendWelcomeEmail({
  to,
  name,
  workspaceUrl,
  isTrial = true,
}: {
  to: string;
  name?: string;
  workspaceUrl?: string;
  isTrial?: boolean;
}): Promise<boolean> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://cafemanagmentsaas.vercel.app";
  const targetUrl = workspaceUrl || `${appUrl}/dashboard`;
  const recipientName = name ? name.trim() : "Partner";

  const contentHtml = `
    <h2 style="font-size: 22px; margin-bottom: 12px;">Welcome to CaféOS, ${recipientName}! ☕</h2>
    <p>
      Thank you for registering. Your workspace has been initialized and is ready for service.
      ${isTrial ? "Your <strong>7-Day Free Trial</strong> is now active with full access to point-of-sale registers, kitchen displays, and live tables." : "Your hospitality workspace is now active."}
    </p>

    <div class="info-card">
      <div style="font-weight: 700; color: #10b981; margin-bottom: 8px;">🚀 Quick Start Checklist:</div>
      <ul style="margin: 0; padding-left: 20px; color: #cbd5e1; line-height: 1.8;">
        <li>Set up your restaurant or café menu items and prices</li>
        <li>Configure your floor plan tables and dining rooms</li>
        <li>Invite your cashiers, waitstaff, and kitchen cooks</li>
        <li>Launch the speed register POS or kitchen KDS screen</li>
      </ul>
    </div>

    <div style="text-align: center; margin: 30px 0;">
      <a href="${targetUrl}" class="btn">Launch Your Workspace Dashboard →</a>
    </div>

    <p style="font-size: 13px; color: #94a3b8;">
      If the button above does not work, copy and paste this link into your browser:<br>
      <a href="${targetUrl}" style="color: #10b981; word-break: break-all;">${targetUrl}</a>
    </p>
  `;

  try {
    const transporter = getEmailTransporter();
    await transporter.sendMail({
      from: defaultFrom,
      to,
      subject: `Welcome to CaféOS – Your Workspace is Ready!`,
      html: renderEmailShell({
        title: "Welcome to CaféOS",
        preheader: "Your restaurant and cafe management workspace is ready to go.",
        contentHtml,
      }),
      text: `Welcome to CaféOS, ${recipientName}!\n\nYour workspace is ready. Launch your dashboard here: ${targetUrl}`,
    });
    console.log(`[Nodemailer] Welcome email delivered to ${to}`);
    return true;
  } catch (err) {
    console.error(`[Nodemailer] Error sending welcome email to ${to}:`, err);
    return false;
  }
}

/**
 * 2. Account Email Verification
 */
export async function sendVerificationEmail({
  to,
  name,
  url,
  token,
}: {
  to: string;
  name?: string;
  url: string;
  token?: string;
}): Promise<boolean> {
  const recipientName = name ? name.trim() : "Valued User";

  const contentHtml = `
    <h2 style="font-size: 22px; margin-bottom: 12px;">Verify Your Email Address</h2>
    <p>
      Hello ${recipientName}, please confirm your email address to secure your account and activate automated notification services.
    </p>

    <div style="text-align: center; margin: 32px 0;">
      <a href="${url}" class="btn">Verify Email Address →</a>
    </div>

    ${
      token
        ? `
    <div class="info-card" style="text-align: center;">
      <span style="font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">Verification Security Token</span>
      <div style="font-family: monospace; font-size: 22px; font-weight: 800; color: #10b981; letter-spacing: 3px; margin-top: 6px;">
        ${token}
      </div>
    </div>`
        : ""
    }

    <p style="font-size: 13px; color: #94a3b8;">
      This verification link will expire in 24 hours. If you did not create a CaféOS account, you can safely disregard this message.
    </p>
    <p style="font-size: 13px; color: #94a3b8;">
      Direct link: <a href="${url}" style="color: #10b981; word-break: break-all;">${url}</a>
    </p>
  `;

  try {
    const transporter = getEmailTransporter();
    await transporter.sendMail({
      from: defaultFrom,
      to,
      subject: `Verify your CaféOS account email`,
      html: renderEmailShell({
        title: "Verify Your Email",
        preheader: "Confirm your email address for your CaféOS account.",
        contentHtml,
        footerNote: "Security notice: Never share verification links with unauthorized individuals.",
      }),
      text: `Hello ${recipientName},\n\nPlease verify your email address by visiting this link:\n${url}\n\nThis link will expire in 24 hours.`,
    });
    console.log(`[Nodemailer] Verification email sent to ${to}`);
    return true;
  } catch (err) {
    console.error(`[Nodemailer] Error sending verification email to ${to}:`, err);
    return false;
  }
}

/**
 * 3. Team / Organization Invitation
 */
export async function sendInvitationEmail({
  to,
  inviterName,
  inviterEmail,
  orgName,
  orgLogo,
  role,
  inviteUrl,
  expiresAt,
}: {
  to: string;
  inviterName?: string;
  inviterEmail?: string;
  orgName: string;
  orgLogo?: string;
  role: string;
  inviteUrl: string;
  expiresAt?: Date | string;
}): Promise<boolean> {
  const inviterDisplay = inviterName || inviterEmail || "A team administrator";
  const formattedRole = role.charAt(0).toUpperCase() + role.slice(1);
  const expirationText = expiresAt ? new Date(expiresAt).toLocaleDateString() : "in 7 days";

  const contentHtml = `
    <div style="text-align: center; margin-bottom: 24px;">
      ${
        orgLogo
          ? `<img src="${orgLogo}" alt="${orgName}" style="width: 56px; height: 56px; border-radius: 12px; object-fit: cover; margin-bottom: 12px; border: 1px solid #283548;">`
          : `<div style="width: 56px; height: 56px; border-radius: 12px; background: #10b981; color: #fff; font-size: 26px; font-weight: 800; line-height: 56px; margin: 0 auto 12px auto; text-align: center;">${orgName[0].toUpperCase()}</div>`
      }
      <h2 style="font-size: 22px; margin-bottom: 6px;">Join ${orgName} on CaféOS</h2>
      <span style="display: inline-block; background: rgba(16, 185, 129, 0.15); color: #10b981; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 700; text-transform: uppercase;">
        ${formattedRole} Role
      </span>
    </div>

    <p>
      <strong>${inviterDisplay}</strong> has invited you to join <strong>${orgName}</strong> as an authorized <strong>${formattedRole}</strong>.
    </p>

    <div class="info-card">
      <div style="font-weight: 600; color: #f8fafc; margin-bottom: 6px;">With this invitation you can:</div>
      <ul style="margin: 0; padding-left: 20px; color: #cbd5e1; line-height: 1.7; font-size: 14px;">
        <li>Collaborate with live Point-of-Sale cashiers and orders</li>
        <li>Access table statuses, orders, and receipts</li>
        <li>Help manage operations seamlessly on mobile or desktop</li>
      </ul>
    </div>

    <div style="text-align: center; margin: 30px 0;">
      <a href="${inviteUrl}" class="btn">Accept Invitation & Join Team →</a>
    </div>

    <p style="font-size: 13px; color: #94a3b8; text-align: center;">
      This invitation expires <strong>${expirationText}</strong>.
    </p>
    <p style="font-size: 12px; color: #64748b; word-break: break-all;">
      Or visit: <a href="${inviteUrl}" style="color: #10b981;">${inviteUrl}</a>
    </p>
  `;

  try {
    const transporter = getEmailTransporter();
    await transporter.sendMail({
      from: defaultFrom,
      to,
      subject: `Invitation: Join ${orgName} on CaféOS`,
      html: renderEmailShell({
        title: `Join ${orgName} on CaféOS`,
        preheader: `${inviterDisplay} has invited you to collaborate in ${orgName}.`,
        contentHtml,
        footerNote: `This invitation was designated exclusively for ${to}.`,
      }),
      text: `${inviterDisplay} invited you to join ${orgName} as ${formattedRole} on CaféOS.\n\nAccept your invitation here:\n${inviteUrl}\n\nExpires: ${expirationText}`,
    });
    console.log(`[Nodemailer] Workspace invitation sent to ${to} for ${orgName}`);
    return true;
  } catch (err) {
    console.error(`[Nodemailer] Error sending invitation to ${to}:`, err);
    return false;
  }
}

/**
 * 4. Password Reset Email
 */
export async function sendPasswordResetEmail({
  to,
  name,
  url,
  token,
}: {
  to: string;
  name?: string;
  url: string;
  token?: string;
}): Promise<boolean> {
  const recipientName = name ? name.trim() : "User";

  const contentHtml = `
    <h2 style="font-size: 22px; margin-bottom: 12px;">Reset Your Password</h2>
    <p>
      Hello ${recipientName}, we received a request to reset the password for your CaféOS account.
    </p>
    <p>
      Click the button below to choose a new, secure password.
    </p>

    <div style="text-align: center; margin: 32px 0;">
      <a href="${url}" class="btn">Reset My Password →</a>
    </div>

    <div class="info-card">
      <div style="font-size: 13px; color: #94a3b8; line-height: 1.6;">
        ⚠️ <strong>Important Security Information:</strong><br>
        • This password reset link is valid for <strong>1 hour</strong> only.<br>
        • If you did not request a password reset, you can safely ignore this email. Your current password will remain unchanged.
      </div>
    </div>

    <p style="font-size: 12px; color: #64748b;">
      Direct link: <a href="${url}" style="color: #10b981; word-break: break-all;">${url}</a>
    </p>
  `;

  try {
    const transporter = getEmailTransporter();
    await transporter.sendMail({
      from: defaultFrom,
      to,
      subject: `Reset your CaféOS account password`,
      html: renderEmailShell({
        title: "Reset Password",
        preheader: "Instructions to reset your CaféOS account password.",
        contentHtml,
        footerNote: "Never share your password or reset link with anyone.",
      }),
      text: `Hello ${recipientName},\n\nReset your CaféOS account password using this link:\n${url}\n\nThis link is valid for 1 hour.`,
    });
    console.log(`[Nodemailer] Password reset email sent to ${to}`);
    return true;
  } catch (err) {
    console.error(`[Nodemailer] Error sending password reset email to ${to}:`, err);
    return false;
  }
}

/**
 * 5. Subscription & Payment Receipt Email
 */
export async function sendInvoiceReceiptEmail({
  to,
  name,
  planName,
  amountETB,
  billingCycle,
  txRef,
  invoiceNumber,
  periodEnd,
}: {
  to: string;
  name?: string;
  planName: string;
  amountETB: number;
  billingCycle: string;
  txRef: string;
  invoiceNumber?: string;
  periodEnd?: Date | string;
}): Promise<boolean> {
  const recipientName = name ? name.trim() : "Valued Partner";
  const formattedAmount = Number(amountETB || 0).toLocaleString("en-US");
  const formattedEnd = periodEnd ? new Date(periodEnd).toLocaleDateString() : "Next billing cycle";

  const contentHtml = `
    <h2 style="font-size: 22px; margin-bottom: 8px;">Payment Received & Confirmed! 💳</h2>
    <p>
      Hello ${recipientName}, thank you for your payment. Your subscription has been successfully settled and renewed.
    </p>

    <div class="info-card">
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Plan Tier:</td>
          <td style="padding: 6px 0; color: #f8fafc; font-weight: 700; text-align: right; text-transform: capitalize;">${planName}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Billing Cadence:</td>
          <td style="padding: 6px 0; color: #f8fafc; font-weight: 600; text-align: right; text-transform: capitalize;">${billingCycle}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Amount Paid:</td>
          <td style="padding: 6px 0; color: #10b981; font-weight: 800; text-align: right; font-size: 16px;">${formattedAmount} ETB</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Transaction Ref:</td>
          <td style="padding: 6px 0; color: #f8fafc; font-family: monospace; text-align: right; font-size: 12px;">${txRef}</td>
        </tr>
        ${
          invoiceNumber
            ? `
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Invoice Number:</td>
          <td style="padding: 6px 0; color: #f8fafc; font-family: monospace; text-align: right;">${invoiceNumber}</td>
        </tr>`
            : ""
        }
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Coverage Valid Until:</td>
          <td style="padding: 6px 0; color: #f8fafc; text-align: right;">${formattedEnd}</td>
        </tr>
      </table>
    </div>

    <div style="text-align: center; margin: 26px 0;">
      <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://cafemanagmentsaas.vercel.app"}/dashboard" class="btn">Access Your Workspace Dashboard →</a>
    </div>

    <p style="font-size: 13px; color: #94a3b8;">
      A permanent record of this transaction has been filed in your workspace Settings under <em>Billing & Invoices</em>.
    </p>
  `;

  try {
    const transporter = getEmailTransporter();
    await transporter.sendMail({
      from: defaultFrom,
      to,
      subject: `Payment Receipt: ${formattedAmount} ETB for CaféOS ${planName.toUpperCase()} Plan`,
      html: renderEmailShell({
        title: "Payment Receipt",
        preheader: `Payment confirmed for CaféOS ${planName} plan (${formattedAmount} ETB).`,
        contentHtml,
        footerNote: "Settled securely via Chapa Financial Technologies.",
      }),
      text: `Payment Receipt\n\nPlan: ${planName}\nAmount: ${formattedAmount} ETB\nRef: ${txRef}\nValid Until: ${formattedEnd}`,
    });
    console.log(`[Nodemailer] Invoice receipt email sent to ${to}`);
    return true;
  } catch (err) {
    console.error(`[Nodemailer] Error sending receipt email to ${to}:`, err);
    return false;
  }
}

/**
 * 6. Customer Reservation Confirmation Email
 */
export async function sendReservationConfirmationEmail({
  to,
  guestName,
  orgName,
  date,
  time,
  partySize,
  tableNumber,
  roomNumber,
  notes,
}: {
  to: string;
  guestName: string;
  orgName: string;
  date: string;
  time: string;
  partySize: number;
  tableNumber?: number | string;
  roomNumber?: string;
  notes?: string;
}): Promise<boolean> {
  const contentHtml = `
    <h2 style="font-size: 22px; margin-bottom: 8px;">Reservation Confirmed! 🎉</h2>
    <p>
      Dear <strong>${guestName}</strong>, your reservation at <strong>${orgName}</strong> has been confirmed. We look forward to hosting you!
    </p>

    <div class="info-card">
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Venue:</td>
          <td style="padding: 6px 0; color: #f8fafc; font-weight: 700; text-align: right;">${orgName}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Date & Time:</td>
          <td style="padding: 6px 0; color: #10b981; font-weight: 700; text-align: right;">${date} at ${time}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Party Size:</td>
          <td style="padding: 6px 0; color: #f8fafc; font-weight: 600; text-align: right;">${partySize} Guest${partySize !== 1 ? "s" : ""}</td>
        </tr>
        ${
          tableNumber
            ? `
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Table:</td>
          <td style="padding: 6px 0; color: #f8fafc; text-align: right;">Table #${tableNumber}</td>
        </tr>`
            : ""
        }
        ${
          roomNumber
            ? `
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Room / Suite:</td>
          <td style="padding: 6px 0; color: #f8fafc; text-align: right;">${roomNumber}</td>
        </tr>`
            : ""
        }
        ${
          notes
            ? `
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Special Notes:</td>
          <td style="padding: 6px 0; color: #cbd5e1; text-align: right; font-style: italic;">"${notes}"</td>
        </tr>`
            : ""
        }
      </table>
    </div>

    <p style="font-size: 13px; color: #94a3b8;">
      If you need to adjust or cancel your reservation, please contact the venue directly.
    </p>
  `;

  try {
    const transporter = getEmailTransporter();
    await transporter.sendMail({
      from: defaultFrom,
      to,
      subject: `Reservation Confirmed at ${orgName} (${date} at ${time})`,
      html: renderEmailShell({
        title: "Reservation Confirmation",
        preheader: `Your reservation at ${orgName} is confirmed for ${date} at ${time}.`,
        contentHtml,
      }),
      text: `Reservation Confirmed at ${orgName}\n\nGuest: ${guestName}\nDate: ${date} at ${time}\nGuests: ${partySize}`,
    });
    console.log(`[Nodemailer] Reservation confirmation sent to ${to}`);
    return true;
  } catch (err) {
    console.error(`[Nodemailer] Error sending reservation email to ${to}:`, err);
    return false;
  }
}

/**
 * 7. Quick System Test Email
 */
export async function sendTestEmail({ to }: { to: string }): Promise<{ success: boolean; error?: string }> {
  const contentHtml = `
    <h2 style="font-size: 22px; margin-bottom: 8px;">SMTP Diagnostic Test ✅</h2>
    <p>
      This is a live test email confirming that your <strong>Nodemailer Gmail SMTP</strong> integration is operating successfully.
    </p>
    <div class="info-card">
      <div style="font-size: 13px; color: #94a3b8;">
        <strong>Sender:</strong> ${defaultFrom}<br>
        <strong>Recipient:</strong> ${to}<br>
        <strong>Host:</strong> ${smtpHost}:${smtpPort} (Secure: ${smtpSecure})<br>
        <strong>Timestamp:</strong> ${new Date().toISOString()}
      </div>
    </div>
  `;

  try {
    const transporter = getEmailTransporter();
    await transporter.sendMail({
      from: defaultFrom,
      to,
      subject: `CaféOS SMTP Diagnostic Test – Success!`,
      html: renderEmailShell({
        title: "SMTP Test Email",
        preheader: "Live SMTP diagnostic test email for CaféOS.",
        contentHtml,
      }),
      text: `CaféOS SMTP Diagnostic Test succeeded!\nSent to: ${to}\nTimestamp: ${new Date().toISOString()}`,
    });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Unknown error" };
  }
}

/**
 * 8. Emergency Subscription Extension Notification
 */
export async function sendEmergencyExtensionEmail({
  to,
  name,
  orgName,
  days,
  newEndDate,
  reason,
}: {
  to: string;
  name?: string;
  orgName: string;
  days: number;
  newEndDate: Date | string;
  reason?: string;
}): Promise<boolean> {
  const recipientName = name ? name.trim() : "Valued Partner";
  const formattedEnd = new Date(newEndDate).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const contentHtml = `
    <h2 style="font-size: 22px; margin-bottom: 8px;">Service Extension Granted 🛡️</h2>
    <p>
      Hello ${recipientName}, an emergency operational extension of <strong>${days} days</strong> has been applied to your workspace <strong>${orgName}</strong>.
    </p>

    <div class="info-card">
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Workspace:</td>
          <td style="padding: 6px 0; color: #f8fafc; font-weight: 700; text-align: right;">${orgName}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Extension Duration:</td>
          <td style="padding: 6px 0; color: #10b981; font-weight: 700; text-align: right;">+${days} Days</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Active Coverage Until:</td>
          <td style="padding: 6px 0; color: #f8fafc; font-weight: 700; text-align: right;">${formattedEnd}</td>
        </tr>
        ${
          reason
            ? `
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Reason / Reference:</td>
          <td style="padding: 6px 0; color: #cbd5e1; text-align: right; font-style: italic;">"${reason}"</td>
        </tr>`
            : ""
        }
      </table>
    </div>

    <p style="font-size: 14px; color: #cbd5e1; line-height: 1.6;">
      All your cash registers, kitchen displays (KDS), waiter tablets, and ordering menus will remain <strong>100% active and online without interruption</strong>.
    </p>

    <div style="text-align: center; margin: 28px 0;">
      <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://cafemanagmentsaas.vercel.app"}/dashboard" class="btn">
        Open Workspace Dashboard →
      </a>
    </div>

    <p style="font-size: 13px; color: #94a3b8;">
      Please settle your outstanding subscription through your workspace Billing settings before ${formattedEnd} to ensure permanent service continuation.
    </p>
  `;

  try {
    const transporter = getEmailTransporter();
    await transporter.sendMail({
      from: defaultFrom,
      to,
      subject: `Emergency Extension: +${days} Days Granted for ${orgName} on CaféOS`,
      html: renderEmailShell({
        title: "Service Extension Granted",
        preheader: `An emergency ${days}-day extension has been applied to ${orgName}.`,
        contentHtml,
        footerNote: "This action was authorized by CaféOS Super Administration.",
      }),
      text: `Hello ${recipientName},\n\nAn emergency extension of +${days} days has been applied to ${orgName}.\nActive coverage until: ${formattedEnd}\nReason: ${reason || "Service continuity"}`,
    });
    console.log(`[Nodemailer] Emergency extension notice delivered to ${to}`);
    return true;
  } catch (err) {
    console.error(`[Nodemailer] Error sending emergency extension notice to ${to}:`, err);
    return false;
  }
}

