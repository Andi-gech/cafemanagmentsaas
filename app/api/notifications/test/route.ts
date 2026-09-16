import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { createNotification } from "@/lib/features/notifications";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;

    const { org, session } = authResult.data;
    const body = await req.json().catch(() => ({}));
    const testType = body.type || "SERVICE_CALL";

    let title = "🛎️ Customer Service Call: Table #7";
    let message = "Guest requested Waiter Assistance (Service Bell)";
    let priority: "LOW" | "NORMAL" | "HIGH" | "URGENT" = "URGENT";
    let actionUrl = `/w/${org.slug}/pos`;
    let actionLabel = "Attend Table";

    if (testType === "LOW_STOCK") {
      title = "⚠️ Low Stock Alert: Premium Coffee Beans";
      message = "Current stock is 2.5 KG (Alert threshold: 5 KG)";
      priority = "HIGH";
      actionUrl = `/w/${org.slug}/inventory`;
      actionLabel = "Restock Inventory";
    } else if (testType === "NEW_ORDER") {
      title = "🍽️ New Kitchen Order #108";
      message = "Table 4 • 3 items • ETB 450 (Dine In)";
      priority = "NORMAL";
      actionUrl = `/w/${org.slug}/pos`;
      actionLabel = "View POS";
    } else if (testType === "SECURITY") {
      title = "🔒 Security Verification";
      message = "Test alert: Your security settings and notification channels are active";
      priority = "NORMAL";
      actionUrl = `/w/${org.slug}/settings?tab=security`;
      actionLabel = "Review Security";
    }

    const item = await createNotification({
      organizationId: org.id,
      userId: session.user.id,
      type: testType,
      title,
      message,
      priority,
      actionUrl,
      actionLabel,
      metadata: { isTest: true, createdBy: session.user.name },
    });

    return NextResponse.json({ success: true, notification: item });
  } catch (err: any) {
    console.error("Error in POST /api/notifications/test:", err);
    return NextResponse.json({ error: err.message || "Failed to trigger test notification" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
