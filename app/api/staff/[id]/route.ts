import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireOrgAccess(req, { requiredRole: ["owner", "manager"] });
    if (!auth.success) return auth.response;
    const { org } = auth.data;
    const { id } = await params;

    const db = await getDb();
    await db.collection("org_staff").deleteOne({ 
      _id: new ObjectId(id),
      orgId: org.id 
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireOrgAccess(req, { requiredRole: ["owner", "manager"] });
    if (!auth.success) return auth.response;
    const { org } = auth.data;
    const { id } = await params;

    const body = await req.json();
    const updateData: any = {};
    if (body.pin) updateData.pin = body.pin;
    if (body.password) updateData.password = body.password;
    if (body.role) updateData.role = body.role;
    if (body.name) updateData.name = body.name;

    const db = await getDb();
    await db.collection("org_staff").updateOne(
      { _id: new ObjectId(id), orgId: org.id },
      { $set: updateData }
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
