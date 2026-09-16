import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { organization, admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { client } from "@/lib/mongodb";

import {
  sendWelcomeEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendInvitationEmail,
} from "@/lib/email";
import { recordSystemActivity } from "@/lib/system-logger";

const db = client.db();

const socialProviders: Record<string, unknown> = {};

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    mapProfileToUser: (profile: any) => ({
      emailVerified: true,
    }),
  };
}

export const auth = betterAuth({
  database: mongodbAdapter(db),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || "https://cafemanagmentsaas.vercel.app",
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url, token }) => {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        url,
        token,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url, token }) => {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        url,
        token,
      });
    },
  },
  databaseHooks: {
    account: {
      create: {
        after: async (account: any) => {
          if (account.providerId === "google") {
            try {
              const { ObjectId } = await import("mongodb");
              const filter = ObjectId.isValid(account.userId)
                ? { $or: [{ _id: new ObjectId(account.userId) }, { id: account.userId }] }
                : { id: account.userId };
              await db.collection("user").updateOne(filter, {
                $set: { emailVerified: true },
              });
            } catch (err) {
              console.error("[Auth Hook] Error verifying google user account:", err);
            }
          }
        },
      },
    },
    session: {
      create: {
        before: async (session: any) => {
          try {
            const { ObjectId } = await import("mongodb");
            const userCondition: any[] = [{ userId: session.userId }];
            if (ObjectId.isValid(session.userId)) {
              userCondition.push({ userId: new ObjectId(session.userId) });
            }
            const googleAccount = await db.collection("account").findOne({
              providerId: "google",
              $or: userCondition,
            });
            if (googleAccount) {
              const filter = ObjectId.isValid(session.userId)
                ? { $or: [{ _id: new ObjectId(session.userId) }, { id: session.userId }] }
                : { id: session.userId };
              await db.collection("user").updateOne(filter, {
                $set: { emailVerified: true },
              });
            }
          } catch (err) {
            console.error("[Session Hook] Error verifying social session user:", err);
          }

          // Record session creation / sign-in activity with real user identity
          (async () => {
            try {
              let userEmail = session.user?.email;
              let userName = session.user?.name;
              let userRole = (session.user as any)?.role || "user";

              if (!userEmail && session.userId) {
                const u = await db.collection("user").findOne({
                  $or: [
                    { _id: session.userId as any },
                    { id: session.userId },
                  ],
                });
                if (u) {
                  userEmail = u.email;
                  userName = u.name;
                  userRole = u.role || userRole;
                }
              }

              await recordSystemActivity({
                userId: session.userId,
                userEmail: userEmail || "user@platform.local",
                userName: userName || "User",
                userRole: userRole,
                module: "AUTH",
                action: "USER_SIGN_IN",
                method: "POST",
                path: "/api/auth/sign-in",
                statusCode: 200,
                status: "SUCCESS",
                ip: session.ipAddress || "127.0.0.1",
                userAgent: session.userAgent || undefined,
                details: {
                  sessionId: session.id,
                  expiresAt: session.expiresAt,
                },
              });
            } catch (logErr) {
              console.error("[Session Hook] Error recording sign-in activity:", logErr);
            }
          })();

          return { data: session };
        },
      },
    },
    user: {
      create: {
        after: async (user) => {
          try {
            await sendWelcomeEmail({
              to: user.email,
              name: user.name,
              isTrial: true,
            });
          } catch (err) {
            console.error("[Auth Hook] Failed to send welcome email:", err);
          }

          // Record user registration activity
          recordSystemActivity({
            userId: user.id,
            userEmail: user.email,
            userName: user.name,
            userRole: (user as any).role || "user",
            module: "AUTH",
            action: "USER_SIGN_UP",
            method: "POST",
            path: "/api/auth/sign-up",
            statusCode: 201,
            status: "SUCCESS",
            details: {
              email: user.email,
              name: user.name,
            },
          }).catch(() => {});
        },
      },
    },
  },
  socialProviders,
  plugins: [
    organization({
      sendInvitationEmail: async (data) => {
        const origin = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "https://cafemanagmentsaas.vercel.app";
        const inviterUser = (data.inviter as any)?.user || data.inviter;
        await sendInvitationEmail({
          to: data.email,
          inviterName: inviterUser?.name,
          inviterEmail: inviterUser?.email,
          orgName: data.organization.name,
          orgLogo: data.organization.logo || undefined,
          role: data.role,
          inviteUrl: `${origin}/invite/${data.id}`,
        });

        // Record member invitation activity
        recordSystemActivity({
          userId: inviterUser?.id || "system",
          userEmail: inviterUser?.email || "unknown",
          userName: inviterUser?.name || "System",
          userRole: inviterUser?.role || "admin",
          organizationId: data.organization.id,
          organizationName: data.organization.name,
          organizationSlug: data.organization.slug,
          module: "MEMBERS_RBAC",
          action: "MEMBER_INVITATION_DISPATCHED",
          method: "POST",
          path: "/api/organization/invite",
          statusCode: 200,
          status: "SUCCESS",
          details: {
            inviteeEmail: data.email,
            role: data.role,
            inviteId: data.id,
          },
        }).catch(() => {});
      },
    }),
    admin({
      defaultRole: "user",
      adminRole: "admin",
    }),
    nextCookies(),
  ],
});

export const getAuth = () => auth;
