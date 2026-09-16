import { NextRequest, NextResponse } from "next/server";
import { withApiLogging } from "@/lib/api-logger";
import { getPublicReviews, createCustomerReview } from "@/lib/features/reviews";
import { verifyReviewSubmission } from "@/lib/review-auth";
import { extractClientIp } from "@/lib/system-logger";
import { getPublicOrgBySlug } from "@/lib/tenant";

export const dynamic = "force-dynamic";

async function _GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    if (!slug) {
      return NextResponse.json({ error: "Missing restaurant slug" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));

    const result = await getPublicReviews(slug, { page, limit });

    return NextResponse.json({
      success: true,
      stats: result.stats,
      reviews: result.reviews,
    });
  } catch (err: any) {
    console.error("[CustomerReviews API] Error fetching reviews:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load customer reviews" },
      { status: 500 }
    );
  }
}

async function _POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    if (!slug) {
      return NextResponse.json({ error: "Missing restaurant slug" }, { status: 400 });
    }

    // 1. Resolve Organization ID from slug
    const org = await getPublicOrgBySlug(slug);
    if (!org) {
      return NextResponse.json({ error: "Café / restaurant not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const {
      challengeToken,
      deviceFingerprint,
      digitalSignature,
      rating,
      comment,
      customerName,
      customerPhone,
      tags,
      tableNumber,
      verifiedVisit,
      botScore,
    } = body;

    const clientIp = extractClientIp(request.headers);
    const userAgent = request.headers.get("user-agent") || undefined;

    // 2. Cryptographic Digital Signature & Bot Protection Verification
    const verification = verifyReviewSubmission({
      challengeToken,
      deviceFingerprint,
      digitalSignature,
      rating: Number(rating),
      slug,
      clientIp,
      botScore: Number(botScore) || 0,
    });

    if (!verification.valid) {
      return NextResponse.json(
        {
          error: verification.error || "Security verification failed. Review blocked by bot shield.",
          botDetected: true,
        },
        { status: 403 }
      );
    }

    // 3. Persist review into MongoDB with rate limiting
    const result = await createCustomerReview({
      organizationId: org.id,
      organizationSlug: slug,
      tableNumber: tableNumber ? String(tableNumber) : undefined,
      rating: Number(rating),
      comment: typeof comment === "string" ? comment : "",
      customerName: typeof customerName === "string" ? customerName : "Guest Diner",
      customerPhone: typeof customerPhone === "string" ? customerPhone : undefined,
      tags: Array.isArray(tags) ? tags : [],
      deviceFingerprint,
      digitalSignature,
      verifiedVisit: Boolean(verifiedVisit),
      botScore: (Number(botScore) || 0) + verification.botScorePenalty,
      clientIp,
      userAgent,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 429 });
    }

    // 4. Fetch updated summary stats
    const updated = await getPublicReviews(slug, { limit: 10, page: 1 });

    return NextResponse.json({
      success: true,
      message: "Thank you for reviewing! Your feedback has been verified and recorded.",
      review: result.review,
      stats: updated.stats,
    });
  } catch (err: any) {
    console.error("[CustomerReviews API] Error processing review submission:", err);
    return NextResponse.json(
      { error: err.message || "Failed to submit customer review" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET, { module: "SERVICE", action: "GET_PUBLIC_REVIEWS" });
export const POST = withApiLogging(_POST, { module: "SERVICE", action: "SUBMIT_CUSTOMER_REVIEW" });
