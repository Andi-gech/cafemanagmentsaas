import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { requireOrgAccess } from "@/lib/tenant";
import { updateCustomizationSchema } from "@/lib/validations/organization";

async function _GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedOrgId = searchParams.get("organizationId");

    const authResult = await requireOrgAccess(req, {
      organizationId: requestedOrgId,
    });
    if (!authResult.success) {
      return authResult.response;
    }

    const { org } = authResult.data;
    const meta = org.metadata || {};
    const primaryColor = meta.themeColor || meta.primaryColor || "#36c819";
    const accentColor = meta.accentColor || meta.themeColor || "#10b981";

    return NextResponse.json({
      organization: {
        id: org.id || org._id?.toString(),
        name: org.name,
        slug: org.slug,
        logo: org.logo || "",
        themeColor: primaryColor,
        primaryColor,
        accentColor,
        secondaryColor: meta.secondaryColor || "",
        themeMode: meta.themeMode || "light",
        tagline: meta.tagline || "",
        managerPin: meta.managerPin || "",
        openingTime: meta.openingTime || "07:00",
        closingTime: meta.closingTime || "23:00",
        menuBgColor: meta.menuBgColor || "#080b14",
        menuBgColorLight: meta.menuBgColorLight || "#f8fafc",
        menuBgOpacity: typeof meta.menuBgOpacity === "number" ? meta.menuBgOpacity : 0,
        menuBgPattern: meta.menuBgPattern || "NONE",
        menuPatternCount: typeof meta.menuPatternCount === "number" ? meta.menuPatternCount : 0,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to fetch organization branding" },
      { status: 500 }
    );
  }
}

async function _POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parseResult = updateCustomizationSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const {
      organizationId,
      name,
      logo,
      themeColor,
      secondaryColor,
      themeMode,
      tagline,
      managerPin,
      openingTime,
      closingTime,
      menuBgColor,
      menuBgColorLight,
      menuBgOpacity,
      menuBgPattern,
      menuPatternCount,
    } = parseResult.data;

    const authResult = await requireOrgAccess(req, {
      organizationId,
      requiredRole: ["owner", "admin"],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { org } = authResult.data;
    const resolvedOrgId = org.id || org._id?.toString();

    const db = await getDb();
    const updateDoc: any = {};
    if (name) updateDoc.name = name.trim();
    if (logo !== undefined) updateDoc.logo = logo.trim();

    const existingMetadata = org.metadata || {};
    const chosenColor = themeColor || existingMetadata.themeColor || existingMetadata.primaryColor || "#36c819";

    updateDoc.metadata = {
      ...existingMetadata,
      themeColor: chosenColor,
      primaryColor: chosenColor,
      accentColor: chosenColor,
      secondaryColor: secondaryColor !== undefined ? secondaryColor : (existingMetadata.secondaryColor || ""),
      themeMode: themeMode || existingMetadata.themeMode || "light",
      tagline: tagline !== undefined ? tagline.trim() : existingMetadata.tagline || "",
      managerPin: managerPin !== undefined ? managerPin.trim() : existingMetadata.managerPin || "",
      openingTime: openingTime !== undefined ? openingTime.trim() : existingMetadata.openingTime || "07:00",
      closingTime: closingTime !== undefined ? closingTime.trim() : existingMetadata.closingTime || "23:00",
      menuBgColor: menuBgColor !== undefined ? menuBgColor : existingMetadata.menuBgColor || "#080b14",
      menuBgColorLight: menuBgColorLight !== undefined ? menuBgColorLight : existingMetadata.menuBgColorLight || "#f8fafc",
      menuBgOpacity: menuBgOpacity !== undefined ? menuBgOpacity : (typeof existingMetadata.menuBgOpacity === "number" ? existingMetadata.menuBgOpacity : 0),
      menuBgPattern: menuBgPattern !== undefined ? menuBgPattern : (existingMetadata.menuBgPattern || "NONE"),
      menuPatternCount: menuPatternCount !== undefined ? menuPatternCount : (typeof existingMetadata.menuPatternCount === "number" ? existingMetadata.menuPatternCount : 0),
      updatedAt: new Date(),
    };

    const targetConditions: any[] = [{ id: resolvedOrgId }];
    if (org._id) {
      targetConditions.push({ _id: org._id });
    }

    await db.collection("organization").updateOne(
      { $or: targetConditions },
      { $set: updateDoc }
    );

    const updated = await db.collection("organization").findOne({ $or: targetConditions });
    const updatedMeta = updated?.metadata || {};

    return NextResponse.json({
      success: true,
      message: "Organization customization saved successfully",
      organization: {
        id: updated?.id || updated?._id?.toString(),
        name: updated?.name,
        slug: updated?.slug,
        logo: updated?.logo || "",
        themeColor: updatedMeta.themeColor || chosenColor,
        primaryColor: updatedMeta.primaryColor || chosenColor,
        accentColor: updatedMeta.accentColor || chosenColor,
        secondaryColor: updatedMeta.secondaryColor || "",
        themeMode: updatedMeta.themeMode || "dark",
        tagline: updatedMeta.tagline || "",
        openingTime: updatedMeta.openingTime || "07:00",
        closingTime: updatedMeta.closingTime || "23:00",
        menuBgColor: updatedMeta.menuBgColor || "#080b14",
        menuBgColorLight: updatedMeta.menuBgColorLight || "#f8fafc",
        menuBgOpacity: typeof updatedMeta.menuBgOpacity === "number" ? updatedMeta.menuBgOpacity : 30,
        menuBgPattern: updatedMeta.menuBgPattern || "TIBEB",
        menuPatternCount: typeof updatedMeta.menuPatternCount === "number" ? updatedMeta.menuPatternCount : 30,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to update organization customization" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const POST = withApiLogging(_POST);
