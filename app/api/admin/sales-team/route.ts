import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { validateSuperAdminSession } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await validateSuperAdminSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = await getDb();
    
    // Find all users with role 'sales'
    const salesUsers = await db.collection("user").find({ role: "sales" }).toArray();
    
    // For each, get their codes and how many tenants they referred
    const stats = await Promise.all(salesUsers.map(async (user) => {
      const codes = await db.collection("sales_codes").find({ salesUserId: user.id }).toArray();
      const codeStrings = codes.map(c => c.code);
      
      const tenants = await db.collection("tenant_sales_links")
        .find({ code: { $in: codeStrings } })
        .toArray();
        
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        codesGenerated: codes.length,
        tenantsReferred: tenants.length,
        activeCodes: codeStrings
      };
    }));
    
    return NextResponse.json({ salesTeam: stats });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
