import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const db = await getDb();
  
  if (path.includes("reviews.php")) {
    const action = req.nextUrl.searchParams.get("action");
    if (action === "list") {
      return NextResponse.json([
        { id: 1, rating: 5, comment: "Excellent service!", is_hidden: false, created_at: new Date().toISOString() },
        { id: 2, rating: 4, comment: "Great food.", is_hidden: false, created_at: new Date().toISOString() },
      ]);
    }
    return NextResponse.json({ status: "success" });
  }

  if (path.includes("staff.php")) {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) return NextResponse.json({ status: "error", message: "Unauthorized" }, { status: 401 });
    
    // In a real app we'd decode JWT. For legacy adapter, assume the token is the orgId
    const orgId = authHeader.replace("Bearer ", "");
    const staff = await db.collection("org_staff").find({ orgId }).toArray();
    
    return NextResponse.json({
      status: "success",
      data: staff.map(s => ({
        id: s._id.toString(),
        name: s.name,
        role: s.role,
        image_url: null
      }))
    });
  }

  // orders.php, polling.php stub
  return NextResponse.json({ status: "success", data: [] });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const url = new URL(req.url);
  const action = url.searchParams.get("action");
  const db = await getDb();

  if (path.includes("auth.php")) {
    const body = await req.json();

    if (action === "login") {
      // Device Login: Use admin email/password.
      // But for legacy adapter, let's just find ANY org where this email is owner/manager.
      // Or just lookup user, find their org, return orgId as token.
      const user = await db.collection("user").findOne({ email: body.email });
      if (!user) return NextResponse.json({ status: "error", message: "User not found" }, { status: 404 });
      
      const member = await db.collection("member").findOne({ userId: user._id.toString() });
      if (!member) return NextResponse.json({ status: "error", message: "Org not found" }, { status: 404 });

      // Fetch org to get primaryColor
      const org = await db.collection("organization").findOne({ id: member.organizationId });
      
      return NextResponse.json({
        status: "success",
        jwt: member.organizationId, // use orgId as device token
        primaryColor: org?.metadata?.primaryColor || "#F26521"
      });
    }

    if (action === "pin_login") {
      const { pin, user_id } = body;
      const staff = await db.collection("org_staff").findOne({ _id: new ObjectId(user_id), pin });
      if (!staff) return NextResponse.json({ status: "error", message: "Invalid PIN" }, { status: 401 });
      
      // Fetch org for color
      const org = await db.collection("organization").findOne({ id: staff.orgId });
      
      return NextResponse.json({
        status: "success",
        token: `${staff.orgId}:${staff._id.toString()}`,
        user: {
          id: staff._id.toString(),
          name: staff.name,
          role: staff.role
        },
        primaryColor: org?.metadata?.primaryColor || "#F26521"
      });
    }
  }

  return NextResponse.json({ status: "success" });
}
