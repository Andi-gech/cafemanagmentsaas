import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/tenant";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

async function _POST(req: NextRequest) {
  try {
    const authResult = await requireAuthUser(req);
    if (!authResult.success) {
      return authResult.response;
    }
    const { session } = authResult.data;
    const db = await getDb();

    const userConditions: any[] = [{ id: session.user.id }];
    if (ObjectId.isValid(session.user.id)) {
      userConditions.push({ _id: new ObjectId(session.user.id) });
    }

    await db.collection("user").updateOne(
      { $or: userConditions },
      {
        $set: {
          accountType: "founder",
          canCreateOrganization: true,
          founderActivatedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    return NextResponse.json({
      success: true,
      message: "Founder capabilities activated. You can now create your own organization workspace.",
    });
  } catch (err: any) {
    console.error("Error activating founder status:", err);
    return NextResponse.json(
      { error: err.message || "Failed to activate founder capabilities." },
      { status: 500 }
    );
  }
}

export const POST = withApiLogging(_POST);
