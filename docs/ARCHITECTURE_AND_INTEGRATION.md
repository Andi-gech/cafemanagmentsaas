# Next.js Multi-Tenant SaaS Starter: Technical Architecture & Integration Guide

This document provides a comprehensive technical breakdown of the architecture, security invariants, data model, and step-by-step instructions for extending and integrating third-party services (payment gateways, custom domain models, and background workers) into this starter kit.

---

## 1. System Overview & Technology Stack

The platform is designed around **speed, security, and developer ergonomics** without third-party component library lock-in:

- **Framework**: Next.js 15 (App Router, React 19 Server & Client Components)
- **Authentication**: [Better-Auth](https://better-auth.com/) with native MongoDB adapter & Next.js cookie synchronization
- **Database**: MongoDB (Official Native Driver with cached singleton connection pool in `lib/mongodb.ts`)
- **Type Safety & Validation**: TypeScript 5 + [Zod](https://zod.dev/) for environment and API runtime schema validation
- **Styling Architecture**: Semantic Vanilla CSS Tokens (`globals.css` and `landing.css`). No bloated Tailwind or shadcn runtime overhead; custom design tokens dynamically adapt to each tenant's branding colors.

---

## 2. Core Domain Architecture & Data Model

### Entity Relationships

```
┌─────────────────┐       ┌─────────────────┐       ┌────────────────────────┐
│      User       │──────<│     Member      │>──────│      Organization      │
│  (Auth Account) │       │ (Tenant Scoped) │       │        (Tenant)        │
└─────────────────┘       └─────────────────┘       └────────────────────────┘
         │                         │                             │
         │                         │                             ├──────< [Subscriptions]
         │                         │                             ├──────< [Organization Customization]
         │                         │                             └──────< [Invitations]
         ▼                         ▼
   [Sessions]                [Roles: owner,
                              admin, member]
```

1. **User (`user`)**: The global authentication identity. Contains `email`, `name`, `password` (hashed), `role` (`"user"` or `"admin"`), and `banned` status.
2. **Organization (`organization`)**: The canonical **Tenant**. Contains `id`, `name`, `slug`, `logo`, and `createdAt`.
3. **Member (`member`)**: The tenant join record. Binds a `userId` to an `organizationId` with a specific role (`"owner" | "admin" | "member"`).
4. **Subscription (`subscriptions`)**: The tenant billing state. Always keyed by `organizationId`. Contains `plan` (`"free" | "monthly" | "yearly"`), `allowedAccess` (boolean), `startDate`, `endDate`, and `status`.
5. **Organization Customization (`organization_customization`)**: Tenant white-labeling data. Contains `name`, `logo`, `primaryColor`, `accentColor`, and `tagline`.
6. **Invitation (`invitation`)**: Pending team invitations. Contains `organizationId`, `email`, `role`, `status` (`"pending" | "accepted"`), and auto-expiring `expiresAt`.

---

## 3. The "Sovereign URL" Routing Pattern

Multi-tenancy uses **path-based routing** (`/w/[orgSlug]`):

```
app/
├── w/[orgSlug]/
│   ├── (workspace)/
│   │   ├── layout.tsx         # Resolves getTenantContext(), injects <TenantProvider>
│   │   ├── dashboard/page.tsx # Scoped tenant dashboard
│   │   ├── organization/      # Scoped team, branding & members
│   │   ├── billing/           # Scoped subscription upgrade/cancel
│   │   └── settings/          # User profile settings
│   ├── sign-in/               # Branded tenant sign-in
│   └── sign-up/               # Branded tenant sign-up
```

### Why the URL is the Authority
In multi-workspace applications, session cookies can lag behind user navigation. This starter strictly enforces the **Sovereign URL Invariant**:
- The URL slug (`/w/acme-corp`) is the **authoritative truth** for which workspace is active.
- `ScopedWorkspaceLayout` fetches `getTenantContext(orgSlug)` via the server-side Data Access Layer. If the user is unauthenticated or not a member of `orgSlug`, it fails closed immediately (`redirect('/w/${orgSlug}/sign-in')`).
- `<TenantProvider>` provides the active `tenantContext` to all client components (`useTenant()`).
- `<TenantProvider>` automatically and silently synchronizes the server `active_org_id` cookie via `/api/organization/set-active` in the background, keeping cookies and URLs in 100% lockstep.

---

## 4. Role-Based Access Control (RBAC) & DAL Security

### Role Hierarchy
| Role | Organization Scope | Privileges |
| :--- | :--- | :--- |
| **Super Admin** | Global Platform | Full access to `/admin` portal, tenant access toggling, plan overrides, user bans |
| **Owner** | Workspace Tenant | Legal owner. Change billing/plans, delete workspace, transfer ownership, manage roles |
| **Admin** | Workspace Tenant | Invite members, remove standard members, update branding/theme |
| **Member** | Workspace Tenant | Read workspace data, view dashboard, collaborate within quota |

### Involuntary Eviction & Ownership Rules
- Owners cannot leave their workspace without first transferring ownership to another member (`PATCH /api/organization/members`).
- Workspace Administrators cannot remove or demote other Administrators (only the Owner can manage Admin roles).
- The Workspace Owner can never be evicted.

### Securing Custom API Endpoints with `requireOrgAccess()`
Never write raw, unverified database queries inside API routes. Always wrap protected endpoints with the Data Access Layer guard:

```typescript
// app/api/projects/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { getDb } from "@/lib/mongodb";

export async function POST(req: NextRequest) {
  // 1. Authenticate user & verify active organization membership
  const authResult = await requireOrgAccess(req, {
    requiredRole: ["owner", "admin"], // Optional: restrict to specific roles
  });

  if (!authResult.success) {
    return authResult.response; // Returns 401 or 403 JSON automatically
  }

  const { session, org, membership } = authResult.data;
  const db = await getDb();

  // 2. Safely perform tenant-scoped operations
  const body = await req.json();
  const project = {
    name: body.name,
    organizationId: org.id, // Strictly tied to verified tenant
    createdBy: session.user.id,
    createdAt: new Date(),
  };

  await db.collection("projects").insertOne(project);

  return NextResponse.json({ success: true, project });
}
```

---

## 5. Subscription & Currency Customization

All billing definitions, prices, intervals, and quota limits live in a **single configuration file**:

👉 [`config/subscriptions.ts`](file:///c:/Users/HP/Desktop/saas-starter/config/subscriptions.ts)

```typescript
export const SUBSCRIPTION_CONFIG = {
  defaultCurrency: "USD",
  defaultCurrencySymbol: "$",
  plans: {
    free: {
      id: "free",
      name: "Free 7-Day Trial",
      price: 0,
      currency: "USD",
      currencySymbol: "$",
      interval: "7 days",
      maxOrganizations: 1,
      maxSeats: 5,
      description: "Full platform access for 7 days...",
      features: [...],
    },
    monthly: {
      id: "monthly",
      name: "1 Month Pro",
      price: 29,
      currency: "USD",
      currencySymbol: "$",
      interval: "month",
      maxOrganizations: Infinity,
      maxSeats: Infinity,
      description: "Flexible monthly subscription...",
      features: [...],
    },
    yearly: {
      id: "yearly",
      name: "Yearly Pro",
      price: 240,
      currency: "USD",
      currencySymbol: "$",
      interval: "year",
      maxOrganizations: Infinity,
      maxSeats: Infinity,
      description: "Best Value: Save over 30% annually...",
      features: [...],
    },
  },
};
```

### How to Change Currency or Prices
Changing `defaultCurrencySymbol: "€"` and updating `price: 25` in `config/subscriptions.ts` automatically updates:
1. The Landing Page pricing cards (`components/landing/pricing.tsx`).
2. The Sign-Up enrollment cards and submit button texts (`app/(auth)/sign-up/page.tsx`).
3. The Dashboard Billing page and invoices table (`app/(dashboard)/billing/page.tsx`).
4. The Workspace Quota upgrade paywall modal (`components/organization/workspace-management.tsx`).
5. The Sidebar subscription tier badges (`components/sidebar.tsx`).
6. The Super Admin subscription oversight tables (`app/(admin)/admin/tenants/page.tsx`).

---

## 6. How to Integrate Third-Party Payment Gateways (Stripe, LemonSqueezy, Chapa, Paddle)

The starter has been decoupled from proprietary payment SDKs to allow plug-and-play integration with any payment provider.

### The Recommended Webhook Integration Pattern

Create a webhook route at `app/api/webhooks/billing/route.ts`:

```typescript
// app/api/webhooks/billing/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createOrUpdateSubscription } from "@/lib/subscriptions";
import { getDb } from "@/lib/mongodb";

export async function POST(req: NextRequest) {
  const rawPayload = await req.text();
  const signature = req.headers.get("stripe-signature"); // or your provider's signature header

  // 1. Verify webhook signature using your provider's SDK
  // const event = stripe.webhooks.constructEvent(rawPayload, signature, process.env.STRIPE_WEBHOOK_SECRET!);

  const event = JSON.parse(rawPayload); // Example parsed payload

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    
    // Extract metadata passed during checkout initiation
    const organizationId = session.metadata?.organizationId;
    const userId = session.metadata?.userId;
    const plan = session.metadata?.plan || "monthly"; // "monthly" | "yearly"
    const billingCycle = plan === "yearly" ? "yearly" : "monthly";

    if (organizationId) {
      // 2. Activate or renew subscription
      await createOrUpdateSubscription({
        organizationId,
        userId,
        plan,
        billingCycle,
        allowedAccess: true,
      });

      // 3. (Optional) Record invoice in your database
      const db = await getDb();
      await db.collection("invoices").insertOne({
        organizationId,
        amount: session.amount_total,
        currency: session.currency,
        status: "paid",
        providerId: session.id,
        createdAt: new Date(),
      });
    }
  }

  if (event.type === "customer.subscription.deleted") {
    const session = event.data.object;
    const organizationId = session.metadata?.organizationId;

    if (organizationId) {
      // Suspend access upon cancellation / payment failure
      const { adminUpdateTenantAccess } = await import("@/lib/subscriptions");
      await adminUpdateTenantAccess({
        organizationId,
        allowedAccess: false,
        status: "cancelled",
      });
    }
  }

  return NextResponse.json({ received: true });
}
```

---

## 7. How to Create New Tenant-Scoped UI Pages

To add a new workspace section (for example, `/w/[orgSlug]/analytics`):

### Step 1: Create the Re-Exporting Workspace Route
Create `app/w/[orgSlug]/(workspace)/analytics/page.tsx`:
```typescript
"use client";

export { default } from "@/app/(dashboard)/analytics/page";
```

### Step 2: Implement the Dashboard Component
Create `app/(dashboard)/analytics/page.tsx`:
```typescript
"use client";

import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";

export default function AnalyticsPage() {
  const tenant = useTenant();
  const org = tenant?.org;

  return (
    <>
      <Header
        title={`${org?.name || "Workspace"} Analytics`}
        subtitle="Live telemetry and business intelligence"
      />
      <div className="page-content">
        <div className="card">
          <div className="card-body">
            <p>Active Tenant ID: <code>{org?.id}</code></p>
            <p>Your Role: <strong>{tenant?.membership?.role}</strong></p>
          </div>
        </div>
      </div>
    </>
  );
}
```

### Step 3: Add to Navigation
In `components/sidebar.tsx`, add your item to `navItems`:
```typescript
const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Organization", href: "/organization", icon: Users },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Billing", href: "/billing", icon: CreditCard },
  { label: "Settings", href: "/settings", icon: Settings },
];
```
Because `sidebar.tsx` automatically prefixes URLs with `/w/[activeSlug]`, clicking **Analytics** will navigate directly to `/w/[orgSlug]/analytics`.

---

## 8. Customizing Landing Page Content & Styling

The public marketing page has been decoupled from hardcoded templates:

1. **Content & Brand Config**: Edit [`config/site.ts`](file:///c:/Users/HP/Desktop/saas-starter/config/site.ts). Update name, navigation links, hero headings, feature bullet points, and social links in 30 seconds.
2. **Styles & Themes**: Edit [`app/landing.css`](file:///c:/Users/HP/Desktop/saas-starter/app/landing.css). Modify CSS variables (`--landing-primary`, `--landing-bg`, `--landing-hero-glow`) to restyle the entire landing experience without rewriting HTML.
3. **Modular Sections**: Built with isolated components in [`components/landing/`](file:///c:/Users/HP/Desktop/saas-starter/components/landing/):
   - `navbar.tsx`
   - `hero.tsx`
   - `features.tsx`
   - `pricing.tsx` (automatically synced with `SUBSCRIPTION_CONFIG`)
   - `footer.tsx`

---

## 9. Super Admin Portal & Bootstrap Guide

The starter includes an isolated Super Admin command center:
- **Overview**: `/admin`
- **Tenants & Workspaces Management**: `/admin/tenants`
- **Subscriptions & MRR/ARR Oversight**: `/admin/subscriptions`

### Security Guarantees:
- **Stealth Fail-Closed Shield**: Unauthorized users navigating to `/admin` receive an immediate `404 Not Found`, completely masking the existence of administrative endpoints.
- **Self-Lockout Invariant**: Super Admins cannot demote or ban their own account.
- **Organization-Centric Model**: 1 Workspace = 1 Tenant row, regardless of how many team members belong to that company.

### How to Bootstrap a Super Admin:
Add your email to `.env`:
```env
SUPER_ADMIN_EMAILS="your-email@example.com,co-founder@example.com"
```
Any user logging in with an email listed in `SUPER_ADMIN_EMAILS` is automatically granted Super Admin capabilities and can access `/admin`.

---

## 10. Production Deployment Checklist

1. **MongoDB Connection Pooling**:
   Ensure `MONGODB_URI` points to a MongoDB Atlas replica set or production cluster with connection pooling enabled (e.g. `maxPoolSize=50`).
2. **Database Indexes**:
   Execute the automated index creator once during deployment:
   ```bash
   npm run db:index
   ```
   This creates unique compound indexes preventing duplicate memberships and sets TTL timers on invitations.
3. **Environment Variables**:
   Verify the following in your production host (Vercel, AWS, Docker):
   ```env
   NODE_ENV="production"
   BETTER_AUTH_SECRET="<generate-using-openssl-rand-hex-32>"
   BETTER_AUTH_URL="https://yourdomain.com"
   MONGODB_URI="mongodb+srv://..."
   SUPER_ADMIN_EMAILS="admin@yourdomain.com"
   ```
4. **Build Verification**:
   Verify that your production bundle compiles cleanly:
   ```bash
   npm run build
   ```
   Output should confirm all 22+ static and dynamic routes compiled successfully with zero type or lint errors.
