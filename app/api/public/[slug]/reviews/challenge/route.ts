import { NextRequest, NextResponse } from "next/server";
import { generateReviewChallenge } from "@/lib/review-auth";
import { extractClientIp } from "@/lib/system-logger";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    if (!slug) {
      return NextResponse.json({ error: "Missing restaurant identifier" }, { status: 400 });
    }

    const clientIp = extractClientIp(request.headers);
    const challenge = generateReviewChallenge(slug, clientIp);

    return NextResponse.json({
      success: true,
      challengeToken: challenge.challengeToken,
      timestamp: challenge.timestamp,
      nonce: challenge.nonce,
    });
  } catch (err: any) {
    console.error("[ReviewChallenge API] Error generating challenge:", err);
    return NextResponse.json(
      { error: err.message || "Failed to generate security challenge" },
      { status: 500 }
    );
  }
}
