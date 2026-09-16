import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "id parameter is required" }, { status: 400 });
    }

    const db = await getDb();
    const inviteConditions: any[] = [{ id }];
    if (ObjectId.isValid(id)) {
      inviteConditions.push({ _id: new ObjectId(id) });
    }

    const invite = await db.collection("invitation").findOne({ $or: inviteConditions });
    if (!invite) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }

    const isExpired = invite.expiresAt ? new Date(invite.expiresAt) < new Date() : false;

    // Get organization details
    const orgConditions: any[] = [{ id: invite.organizationId }];
    if (ObjectId.isValid(invite.organizationId)) {
      orgConditions.push({ _id: new ObjectId(invite.organizationId) });
    }
    const org = await db.collection("organization").findOne({ $or: orgConditions });

    const meta = org?.metadata || {};
    const primaryColor = meta.themeColor || meta.primaryColor || "#36c819";
    const brandLogo = org?.logo || null;
    const brandName = org?.name || "Workspace";

    return NextResponse.json({
      invitation: {
        id: String(invite.id || invite._id),
        email: invite.email,
        role: invite.role || "member",
        status: invite.status,
        expiresAt: invite.expiresAt,
        isExpired,
      },
      organization: {
        name: brandName,
        logo: brandLogo,
        slug: org?.slug || null,
        primaryColor,
      },
    });
  } catch (err: any) {
    console.error("Error fetching invitation details:", err);
    return NextResponse.json({ error: err.message || "Failed to load invitation" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
