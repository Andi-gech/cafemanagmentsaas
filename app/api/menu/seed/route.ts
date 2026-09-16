import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { seedSampleMenuItems } from "@/lib/features/sample-menu";

export const dynamic = "force-dynamic";

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Empty body is valid
    }

    const clearExisting = body.clearExisting !== false;

    const items = await seedSampleMenuItems(org.id, { clearExisting });

    return NextResponse.json({
      success: true,
      count: items.length,
      message: `Successfully seeded ${items.length} authentic Ethiopian menu items.`,
      items,
    });
  } catch (err: any) {
    console.error("Error seeding sample menu items:", err);
    return NextResponse.json({ error: err.message || "Failed to seed sample menu" }, { status: 500 });
  }
}

export const POST = withApiLogging(_POST);
