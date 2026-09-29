import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomBytes } from "crypto";

export interface SalesCode {
  id: string;
  salesUserId: string;
  code: string;
  createdAt: Date;
}

export async function generateSalesCode(salesUserId: string): Promise<string> {
  const db = await getDb();
  const code = "SLS-" + randomBytes(3).toString("hex").toUpperCase();
  
  await db.collection("sales_codes").insertOne({
    salesUserId,
    code,
    createdAt: new Date(),
  });
  
  return code;
}

export async function getSalesCodes(salesUserId: string): Promise<SalesCode[]> {
  const db = await getDb();
  const codes = await db.collection("sales_codes").find({ salesUserId }).toArray();
  return codes.map(c => ({
    id: c._id.toString(),
    salesUserId: c.salesUserId,
    code: c.code,
    createdAt: c.createdAt,
  }));
}

export async function linkTenantToSalesCode(tenantId: string, code: string): Promise<void> {
  if (!code) return;
  const db = await getDb();
  const validCode = await db.collection("sales_codes").findOne({ code });
  if (validCode) {
    await db.collection("tenant_sales_links").insertOne({
      tenantId,
      salesUserId: validCode.salesUserId,
      code,
      createdAt: new Date(),
    });
  }
}
