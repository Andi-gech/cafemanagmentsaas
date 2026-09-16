import { NextRequest, NextResponse } from "next/server";
import { getPublicOrgBySlug } from "@/lib/tenant";
import { withApiLogging } from "@/lib/api-logger";
import {
  getLuckySpinConfig,
  executeSpin,
} from "@/lib/features/lucky-spin";

/**
 * GET /api/public/[slug]/lucky-spin
 * Retrieves active prize segments and configuration for wheel rendering
 */
async function _GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const org = await getPublicOrgBySlug(slug);
    if (!org) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const config = await getLuckySpinConfig(org.id);
    if (!config.enabled) {
      return NextResponse.json({ enabled: false, message: "Lucky Spin is currently inactive" });
    }

    // Sanitize prizes for public display (strip probability weights)
    const publicPrizes = (config.prizes || [])
      .filter((p) => p.active)
      .map((p) => ({
        id: p.id,
        title: p.title,
        titleAm: p.titleAm,
        type: p.type,
        discountPercent: p.discountPercent,
        color: p.color,
        textColor: p.textColor,
        icon: p.icon,
        instructionsEn: p.instructionsEn,
        instructionsAm: p.instructionsAm,
      }));

    return NextResponse.json({
      enabled: true,
      minSpendETB: config.minSpendETB || 1500,
      prizes: publicPrizes,
      restaurantName: org.name,
    });
  } catch (err: any) {
    console.error("GET /api/public/[slug]/lucky-spin error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/public/[slug]/lucky-spin
 * Customer submits single-use SPIN-XXXX code to spin the wheel
 */
async function _POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const body = await req.json();
    const code = body.code;

    if (!code) {
      return NextResponse.json({ error: "Spin Code is required" }, { status: 400 });
    }

    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

    const result = await executeSpin({
      slug,
      code,
      clientIp,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      prize: result.prize,
      claim: result.claim,
    });
  } catch (err: any) {
    console.error("POST /api/public/[slug]/lucky-spin error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET, { action: "GET_PUBLIC_LUCKY_SPIN" });
export const POST = withApiLogging(_POST, { action: "POST_PUBLIC_LUCKY_SPIN" });
