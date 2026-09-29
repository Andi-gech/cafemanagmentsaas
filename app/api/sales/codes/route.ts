import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/tenant";
import { generateSalesCode, getSalesCodes } from "@/lib/features/sales";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuthUser(req);
  if (!auth.success) return auth.response;
  
  if (auth.data.session.user.role !== "sales" && auth.data.session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized. Sales role required." }, { status: 403 });
  }

  const codes = await getSalesCodes(auth.data.session.user.id);
  return NextResponse.json({ codes });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthUser(req);
  if (!auth.success) return auth.response;
  
  if (auth.data.session.user.role !== "sales" && auth.data.session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized. Sales role required." }, { status: 403 });
  }

  const newCode = await generateSalesCode(auth.data.session.user.id);
  return NextResponse.json({ success: true, code: newCode });
}
