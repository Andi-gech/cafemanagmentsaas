import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { linkTenantToSalesCode } from "@/lib/features/sales";

export async function POST(req: NextRequest) {
  try {
    const { email, code } = await req.json();
    if (!email || !code) {
      return NextResponse.json({ error: "Missing email or code" }, { status: 400 });
    }

    const db = await getDb();
    
    // Find user by email
    const user = await db.collection("user").findOne({ email });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Try to find if they created an organization. 
    // In free flow they might not have an org yet until they hit dashboard, 
    // so we can just store the link against the user for now.
    await db.collection("user_sales_links").insertOne({
      userId: user._id.toString(),
      email: user.email,
      code,
      createdAt: new Date(),
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
