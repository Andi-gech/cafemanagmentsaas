import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getPublicOrgBySlug } from "@/lib/tenant";
import { getMenuItemsByOrg } from "@/lib/features/menu";

export const dynamic = "force-dynamic";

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

    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category") as any;
    const fastingOnly = searchParams.get("fastingOnly") === "true";

    const items = await getMenuItemsByOrg(org.id, {
      ...(category ? { category } : {}),
      ...(fastingOnly ? { fastingOnly: true } : {}),
      inStockOnly: true, // Diners only see items in stock
    });

    return NextResponse.json(
      {
        restaurant: {
          id: org.id,
          name: org.name,
          slug: org.slug,
          logo: org.logo,
          branding: org.branding,
        },
        items,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (err: any) {
    console.error("Error fetching public menu:", err);
    return NextResponse.json({ error: "Failed to load menu" }, { status: 500 });
  }
}

export const GET = withApiLogging(_GET);
