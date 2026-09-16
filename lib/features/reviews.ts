import { getDb } from "@/lib/mongodb";
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";

export interface CustomerReview {
  id: string;
  organizationId: string;
  organizationSlug: string;
  tableNumber?: string | number;
  rating: number; // 1 to 5
  comment: string;
  customerName: string;
  customerPhone?: string;
  tags: string[];
  deviceFingerprint: string;
  digitalSignature: string;
  verifiedVisit: boolean;
  botScore: number;
  status: "PUBLISHED" | "FLAGGED" | "REMOVED";
  clientIp?: string;
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewSubmissionInput {
  organizationId: string;
  organizationSlug: string;
  tableNumber?: string | number;
  rating: number;
  comment?: string;
  customerName?: string;
  customerPhone?: string;
  tags?: string[];
  deviceFingerprint: string;
  digitalSignature: string;
  verifiedVisit?: boolean;
  botScore?: number;
  clientIp?: string;
  userAgent?: string;
}

export interface ReviewStats {
  averageRating: number;
  totalReviews: number;
  ratingDistribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  popularTags: { tag: string; count: number }[];
}

export interface PublicReviewsResult {
  stats: ReviewStats;
  reviews: Array<{
    id: string;
    rating: number;
    comment: string;
    customerName: string;
    tags: string[];
    tableNumber?: string | number;
    verifiedVisit: boolean;
    createdAt: string;
  }>;
}

// Cooldown windows
const DEVICE_COOLDOWN_HOURS = 12;
const IP_HOURLY_LIMIT = 5;

/**
 * Checks rate limits and persists a new customer review into MongoDB.
 */
export async function createCustomerReview(
  input: ReviewSubmissionInput
): Promise<{ success: boolean; review?: CustomerReview; error?: string }> {
  try {
    const db = await getDb();
    const col = db.collection<CustomerReview>("customer_reviews");

    // 1. Validate rating bounds
    const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5)));

    // 2. Enforce Device Fingerprint Rate Limit (1 review per device per 12 hours)
    const deviceCooldownDate = new Date(Date.now() - DEVICE_COOLDOWN_HOURS * 60 * 60 * 1000);
    const existingDeviceReview = await col.findOne({
      organizationSlug: input.organizationSlug.toLowerCase(),
      deviceFingerprint: input.deviceFingerprint,
      createdAt: { $gte: deviceCooldownDate },
    });

    if (existingDeviceReview) {
      return {
        success: false,
        error: "You have already submitted a review for this café recently. Thank you for your feedback!",
      };
    }

    // 3. Enforce IP Hourly Limit (Max 5 reviews per IP per hour to protect cafe Wi-Fi but block botnets)
    if (input.clientIp && input.clientIp !== "127.0.0.1") {
      const ipCooldownDate = new Date(Date.now() - 60 * 60 * 1000);
      const ipCount = await col.countDocuments({
        organizationSlug: input.organizationSlug.toLowerCase(),
        clientIp: input.clientIp,
        createdAt: { $gte: ipCooldownDate },
      });

      if (ipCount >= IP_HOURLY_LIMIT) {
        return {
          success: false,
          error: "Too many reviews submitted from this network recently. Please try again later.",
        };
      }
    }

    // 4. Sanitize strings
    const customerName = (input.customerName || "Guest Diner").trim().slice(0, 60);
    const comment = (input.comment || "").trim().slice(0, 1000);
    const tags = Array.isArray(input.tags)
      ? input.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 8)
      : [];

    const id = randomUUID();
    const now = new Date();

    const reviewDoc: CustomerReview = {
      id,
      organizationId: input.organizationId,
      organizationSlug: input.organizationSlug.toLowerCase(),
      tableNumber: input.tableNumber,
      rating,
      comment,
      customerName,
      customerPhone: input.customerPhone?.trim().slice(0, 25),
      tags,
      deviceFingerprint: input.deviceFingerprint,
      digitalSignature: input.digitalSignature,
      verifiedVisit: Boolean(input.verifiedVisit),
      botScore: input.botScore || 0,
      status: (input.botScore && input.botScore >= 0.8) ? "FLAGGED" : "PUBLISHED",
      clientIp: input.clientIp,
      userAgent: input.userAgent,
      createdAt: now,
      updatedAt: now,
    };

    await col.insertOne(reviewDoc as any);

    return { success: true, review: reviewDoc };
  } catch (err: any) {
    console.error("[CustomerReviews] Error creating review:", err);
    return { success: false, error: err.message || "Failed to submit review" };
  }
}

/**
 * Computes aggregate rating statistics and returns latest published reviews.
 */
export async function getPublicReviews(
  slug: string,
  options: { limit?: number; page?: number } = {}
): Promise<PublicReviewsResult> {
  const { limit = 20, page = 1 } = options;
  const db = await getDb();
  const col = db.collection<CustomerReview>("customer_reviews");

  const filter = {
    organizationSlug: slug.toLowerCase(),
    status: "PUBLISHED" as const,
  };

  // 1. Fetch paginated reviews
  const rawReviews = await col
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .toArray();

  // 2. Fetch total reviews and rating distribution
  const allRatings = await col
    .find(filter, { projection: { rating: 1, tags: 1 } })
    .toArray();

  const totalReviews = allRatings.length;
  let sumRating = 0;
  const ratingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const tagCounts: Record<string, number> = {};

  for (const r of allRatings) {
    const star = Math.min(5, Math.max(1, Math.round(r.rating || 5))) as 1 | 2 | 3 | 4 | 5;
    ratingDistribution[star] = (ratingDistribution[star] || 0) + 1;
    sumRating += star;

    if (Array.isArray(r.tags)) {
      for (const t of r.tags) {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      }
    }
  }

  const averageRating = totalReviews > 0 ? Number((sumRating / totalReviews).toFixed(1)) : 5.0;

  const popularTags = Object.entries(tagCounts)
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const reviews = rawReviews.map((r) => ({
    id: r.id || String((r as any)._id),
    rating: r.rating,
    comment: r.comment,
    customerName: r.customerName || "Guest Diner",
    tags: r.tags || [],
    tableNumber: r.tableNumber,
    verifiedVisit: r.verifiedVisit || false,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : new Date(r.createdAt).toISOString(),
  }));

  return {
    stats: {
      averageRating,
      totalReviews,
      ratingDistribution,
      popularTags,
    },
    reviews,
  };
}

/**
 * Tenant workspace review list with administrative filter capabilities.
 */
export async function getTenantReviews(
  orgId: string,
  options: { rating?: number; table?: string; status?: string; page?: number; limit?: number } = {}
) {
  const { rating, table, status = "all", page = 1, limit = 25 } = options;
  const db = await getDb();
  const col = db.collection<CustomerReview>("customer_reviews");

  const filter: any = {
    $or: [{ organizationId: orgId }],
  };
  if (ObjectId.isValid(orgId)) {
    filter.$or.push({ organizationId: new ObjectId(orgId) });
  }

  if (rating) {
    filter.rating = Number(rating);
  }
  if (table) {
    filter.tableNumber = table;
  }
  if (status !== "all") {
    filter.status = status;
  }

  const [reviews, totalCount] = await Promise.all([
    col
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    col.countDocuments(filter),
  ]);

  return {
    reviews,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit) || 1,
    },
  };
}
