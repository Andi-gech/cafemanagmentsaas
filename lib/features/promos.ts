import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export interface PromoCode {
  id: string;
  organizationId: string;
  code: string; // The promo code string (e.g. "SUMMER10")
  discount: string; // The discount amount (e.g. "10%" or "50")
  uses: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Get all promo codes for an organization
 */
export async function getPromoCodesByOrg(organizationId: string): Promise<PromoCode[]> {
  const db = await getDb();
  const query = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const list = await db.collection("promo_codes").find(query).sort({ createdAt: -1 }).toArray();

  return list.map((item: any) => ({
    id: String(item.id || item._id),
    organizationId: String(item.organizationId),
    code: item.code || "",
    discount: item.discount || "0",
    uses: Number(item.uses) || 0,
    isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
    createdAt: new Date(item.createdAt || Date.now()),
    updatedAt: new Date(item.updatedAt || Date.now()),
  }));
}

/**
 * Create a new promo code
 */
export async function createPromoCode(data: {
  organizationId: string;
  code: string;
  discount: string;
}): Promise<PromoCode> {
  const db = await getDb();
  
  // Ensure uppercase code
  const code = data.code.toUpperCase().trim();

  // Check if code already exists in this org
  const existing = await db.collection("promo_codes").findOne({
    $or: [
      { organizationId: data.organizationId },
      ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : []),
    ],
    code,
  });

  if (existing) {
    throw new Error("Promo code already exists for this organization");
  }

  const now = new Date();
  const newPromo = {
    organizationId: ObjectId.isValid(data.organizationId) ? new ObjectId(data.organizationId) : data.organizationId,
    code,
    discount: data.discount,
    uses: 0,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  const result = await db.collection("promo_codes").insertOne(newPromo);

  return {
    id: result.insertedId.toString(),
    organizationId: data.organizationId,
    code,
    discount: data.discount,
    uses: 0,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Update an existing promo code
 */
export async function updatePromoCode(
  promoId: string,
  data: Partial<Pick<PromoCode, "code" | "discount" | "isActive">>
): Promise<void> {
  const db = await getDb();
  
  const updateData: any = { updatedAt: new Date() };
  if (data.code !== undefined) updateData.code = data.code.toUpperCase().trim();
  if (data.discount !== undefined) updateData.discount = data.discount;
  if (data.isActive !== undefined) updateData.isActive = data.isActive;

  const objectId = ObjectId.isValid(promoId) ? new ObjectId(promoId) : promoId;

  await db.collection("promo_codes").updateOne(
    { _id: objectId },
    { $set: updateData }
  );
}

/**
 * Delete a promo code
 */
export async function deletePromoCode(promoId: string): Promise<void> {
  const db = await getDb();
  const objectId = ObjectId.isValid(promoId) ? new ObjectId(promoId) : promoId;
  await db.collection("promo_codes").deleteOne({ _id: objectId });
}

/**
 * Increment promo code uses
 */
export async function incrementPromoCodeUse(code: string, organizationId: string): Promise<void> {
  const db = await getDb();
  await db.collection("promo_codes").updateOne(
    {
      $or: [
        { organizationId },
        ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
      ],
      code: code.toUpperCase().trim()
    },
    { $inc: { uses: 1 } }
  );
}
