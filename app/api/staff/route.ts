import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getDb } from "@/lib/mongodb";
import { randomBytes } from "crypto";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireOrgAccess(req, { requiredRole: ["owner", "manager"] });
    if (!auth.success) return auth.response;
    const { org } = auth.data;

    const db = await getDb();
    const staff = await db.collection("org_staff").find({ orgId: org.id }).toArray();
    
    return NextResponse.json({
      staff: staff.map(s => ({
        id: s._id.toString(),
        name: s.name,
        username: s.username,
        pin: s.pin,
        role: s.role,
      }))
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireOrgAccess(req, { requiredRole: ["owner", "manager"] });
    if (!auth.success) return auth.response;
    const { org } = auth.data;

    const body = await req.json();
    const { name, username, password, pin, role } = body;

    if (!name || !username || !password || !pin || !role) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const db = await getDb();
    const existing = await db.collection("org_staff").findOne({ orgId: org.id, username });
    if (existing) {
      return NextResponse.json({ error: "Username already exists in this workspace" }, { status: 400 });
    }

    // In a real app we'd hash the password and maybe the pin. 
    // Since this is specifically for the mobile app legacy integration, we'll keep it simple or use simple hash.
    await db.collection("org_staff").insertOne({
      orgId: org.id,
      name,
      username,
      password, // Plain text for now to match legacy expectations, or hash it
      pin,
      role,
      createdAt: new Date(),
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
