import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

async function _GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const orgId = searchParams.get("orgId");

    const db = await getDb();
    const now = new Date();

    const targetConditions: any[] = [{ target: "all" }];
    if (orgId) {
      targetConditions.push({ target: orgId });
    }

    const query = {
      active: true,
      $or: targetConditions,
      startsAt: { $lte: now },
      $and: [
        {
          $or: [
            { expiresAt: { $exists: false } },
            { expiresAt: null },
            { expiresAt: { $gte: now } },
          ],
        },
      ],
    };

    const broadcasts = await db
      .collection("system_broadcasts")
      .find(query)
      .sort({ createdAt: -1 })
      .limit(3)
      .toArray();

    return NextResponse.json({
      broadcasts: broadcasts.map((b: any) => ({
        id: b.id || b._id?.toString(),
        title: b.title,
        message: b.message,
        type: b.type || "info",
        dismissible: b.dismissible !== false,
        createdAt: b.createdAt,
      })),
    });
  } catch (error) {
    return NextResponse.json({ broadcasts: [] });
  }
}

export const GET = withApiLogging(_GET);
