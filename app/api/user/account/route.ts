import { withApiLogging } from "@/lib/api-logger";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { updateProfileSchema } from "@/lib/validations/user";
import { requireAuthUser } from "@/lib/tenant";

export const dynamic = "force-dynamic";

async function _GET(req: NextRequest) {
  try {
    const authResult = await requireAuthUser(req);
    if (!authResult.success) {
      return authResult.response;
    }
    const { session } = authResult.data;

    const db = await getDb();
    const userId = session.user.id;
    const userAccountConditions: any[] = [{ userId }];
    if (ObjectId.isValid(userId)) {
      userAccountConditions.push({ userId: new ObjectId(userId) });
    }

    const accounts = await db
      .collection("account")
      .find({ $or: userAccountConditions })
      .project({ providerId: 1, password: 1 })
      .toArray();

    const providers = accounts.map((a) => a.providerId);
    if (providers.includes("google") && !(session.user as any).emailVerified) {
      const uFilter = ObjectId.isValid(userId)
        ? { $or: [{ _id: new ObjectId(userId) }, { id: userId }] }
        : { id: userId };
      await db.collection("user").updateOne(uFilter, { $set: { emailVerified: true } }).catch(() => {});
    }
    const hasPassword = accounts.some(
      (a) => a.providerId === "credential" && Boolean(a.password)
    );

    return NextResponse.json({
      user: {
        id: userId,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      },
      providers,
      hasPassword,
    });
  } catch (err: any) {
    console.error("Error fetching user account details:", err);
    return NextResponse.json({ error: "Failed to fetch account info" }, { status: 500 });
  }
}

async function _PATCH(req: NextRequest) {
  try {
    const authResult = await requireAuthUser(req);
    if (!authResult.success) {
      return authResult.response;
    }
    const { session } = authResult.data;

    const rawBody = await req.json().catch(() => ({}));
    const parseResult = updateProfileSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, image } = parseResult.data;
    const db = await getDb();
    const userId = session.user.id;

    const userConditions: any[] = [{ id: userId }];
    if (ObjectId.isValid(userId)) {
      userConditions.push({ _id: new ObjectId(userId) });
    }

    const updateDoc: any = {
      name,
      updatedAt: new Date(),
    };
    if (image !== undefined && image !== "") {
      updateDoc.image = image;
    }

    await db.collection("user").updateOne(
      { $or: userConditions },
      { $set: updateDoc }
    );

    // Touch all active sessions for this user so Better Auth client session revalidates
    const userSessionConditions: any[] = [{ userId }];
    if (ObjectId.isValid(userId)) {
      userSessionConditions.push({ userId: new ObjectId(userId) });
    }
    await db.collection("session").updateMany(
      { $or: userSessionConditions },
      { $set: { updatedAt: new Date() } }
    );

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: userId,
        name,
        email: session.user.email,
        image: image || session.user.image,
      },
    });
  } catch (err: any) {
    console.error("Error updating user profile:", err);
    return NextResponse.json({ error: err.message || "Failed to update profile" }, { status: 500 });
  }
}

async function _DELETE(req: NextRequest) {
  try {
    const authResult = await requireAuthUser(req);
    if (!authResult.success) {
      return authResult.response;
    }
    const { session } = authResult.data;

    const body = await req.json().catch(() => ({}));
    const { confirmation, cascadeWorkspaces } = body || {};

    if (confirmation !== "DELETE") {
      return NextResponse.json(
        { error: 'Please type "DELETE" to confirm account deletion.' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const userId = session.user.id;

    const userConditions: any[] = [{ userId }];
    if (ObjectId.isValid(userId)) {
      userConditions.push({ userId: new ObjectId(userId) });
    }

    // 1. Check all organizations where user is the "owner"
    const ownedMemberships = await db
      .collection("member")
      .find({
        $and: [{ $or: userConditions }, { role: "owner" }],
      })
      .toArray();

    // 2. Succession Rule: Check if any owned workspace has other members
    for (const membership of ownedMemberships) {
      const orgId = membership.organizationId;
      const orgConditions: any[] = [{ organizationId: orgId }];
      if (ObjectId.isValid(orgId)) {
        orgConditions.push({ organizationId: new ObjectId(orgId) });
      }

      const otherMembersCount = await db.collection("member").countDocuments({
        $and: [
          { $or: orgConditions },
          { $nor: userConditions },
        ],
      });

      if (otherMembersCount > 0 && !cascadeWorkspaces) {
        // Fetch organization name
        const orgSearch: any[] = [{ id: orgId }];
        if (ObjectId.isValid(orgId)) {
          orgSearch.push({ _id: new ObjectId(orgId) });
        }
        const org = await db.collection("organization").findOne({ $or: orgSearch });
        const companyName = org?.name || "Workspace";

        return NextResponse.json(
          {
            error: `Cannot delete account: You are the primary owner of "${companyName}" which has ${otherMembersCount} active team member(s). Please transfer ownership, delete the organization first, or confirm complete workspace dissolution.`,
            code: "SUCCESSION_REQUIRED",
            organizationId: orgId,
            companyName,
            otherMembersCount,
          },
          { status: 400 }
        );
      }
    }

    // 3. For all solo owned organizations (0 other members), cascade delete them
    for (const membership of ownedMemberships) {
      const orgId = membership.organizationId;
      const orgConditions: any[] = [{ organizationId: orgId }];
      if (ObjectId.isValid(orgId)) {
        orgConditions.push({ organizationId: new ObjectId(orgId) });
      }

      const orgQuery: any[] = [{ id: orgId }];
      if (ObjectId.isValid(orgId)) {
        orgQuery.push({ _id: new ObjectId(orgId) });
      }

      await Promise.all([
        db.collection("organization").deleteMany({ $or: orgQuery }),
        db.collection("member").deleteMany({ $or: orgConditions }),
        db.collection("invitation").deleteMany({ $or: orgConditions }),
        db.collection("subscriptions").deleteMany({ $or: orgConditions }),
        db.collection("invoices").deleteMany({ $or: orgConditions }),
        db.collection("organization_customization").deleteMany({ $or: orgConditions }),
      ]);
    }

    // 4. Remove user from any other non-owned organizations where they are member/admin
    await db.collection("member").deleteMany({ $or: userConditions });

    // 5. Delete user credentials and sessions
    const userAccountConditions: any[] = [{ userId }];
    if (ObjectId.isValid(userId)) {
      userAccountConditions.push({ userId: new ObjectId(userId) });
    }

    const userIdConditions: any[] = [{ id: userId }];
    if (ObjectId.isValid(userId)) {
      userIdConditions.push({ _id: new ObjectId(userId) });
    }

    await Promise.all([
      db.collection("session").deleteMany({ $or: userAccountConditions }),
      db.collection("account").deleteMany({ $or: userAccountConditions }),
      db.collection("user").deleteOne({ $or: userIdConditions }),
    ]);

    const res = NextResponse.json({
      success: true,
      message: "Your account and all solo workspaces have been permanently deleted.",
    });

    // Wiping cookies
    res.cookies.delete("better-auth.session_token");
    res.cookies.delete("__Secure-better-auth.session_token");
    res.cookies.delete("better-auth.session_data");
    res.cookies.delete("active_org_id");

    return res;
  } catch (err: any) {
    console.error("Error deleting user account:", err);
    return NextResponse.json(
      { error: err.message || "Failed to delete account" },
      { status: 500 }
    );
  }
}

export const GET = withApiLogging(_GET);
export const PATCH = withApiLogging(_PATCH);
export const DELETE = withApiLogging(_DELETE);
