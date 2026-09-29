import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";

export async function POST(req: NextRequest) {
  try {
    const { name, email, password } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Use better-auth directly to create user
    // Since auth.api.signUpEmail on server isn't straightforward without a fake Request context,
    // we can create the user using auth's internal logic if exposed, but the easiest way is just to let 
    // the client call authClient.signUp.email() and then call an endpoint to 'upgrade' the role.
    // However, to keep it atomic:
    
    // Instead of full bypass, let's just let the client sign up, then call this endpoint with email to set role to sales.
    const db = await getDb();
    
    // Check if user exists
    const existing = await db.collection("user").findOne({ email: email.toLowerCase() });
    
    if (existing) {
      // User already exists, just upgrade their role if it's currently 'user'
      await db.collection("user").updateOne({ _id: existing._id }, { $set: { role: "sales" } });
      return NextResponse.json({ success: true, message: "User role upgraded to sales" });
    } else {
      return NextResponse.json({ error: "User must sign up first via authClient" }, { status: 400 });
    }

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
