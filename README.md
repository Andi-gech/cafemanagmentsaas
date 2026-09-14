# Next.js Multi-Tenant B2B SaaS Starter

A production-ready, open-source multi-tenant SaaS starter boilerplate built with **Next.js 15 (App Router)**, **React 19**, **Better-Auth**, and **MongoDB**.

Includes out-of-the-box support for multi-organization workspaces, team management with role-based access control (RBAC), custom company branding/theming, and secure server-enforced tenant isolation.

> 📖 **Full Architecture & Integration Guide**: For in-depth documentation on our Data Access Layer (DAL), Sovereign URL routing, RBAC rules, payment webhook integrations, and adding new tenant pages, see [`docs/ARCHITECTURE_AND_INTEGRATION.md`](file:///c:/Users/HP/Desktop/saas-starter/docs/ARCHITECTURE_AND_INTEGRATION.md).

---

## Features

- **Multi-Tenant Architecture**: Dedicated tenant routing (`/w/[slug]`) and organization switching with strict server-side boundary enforcement.
- **Better-Auth Integration**: Email/password authentication, social providers (Google, GitHub), and native multi-organization plugin support.
- **Team & Member Management**: Role hierarchy (`owner`, `admin`, `member`), seat allocation limit checks, and one-click shareable invitation links.
- **Custom Branding Engine**: Dynamic workspace logos, taglines, and live theme color propagation across navigation, badges, and controls.
- **Modular Component Architecture**: Decoupled, single-responsibility components under `components/organization/`.
- **Security-First Data Access Layer (DAL)**: Memoized `requireOrgAccess()` guard protecting against IDOR and cross-tenant data leakage.
- **Input Validation with Zod**: Strict runtime schema validation protecting all critical API routes against NoSQL injection.
- **Optimized Edge Middleware**: Zero-latency, lightweight cookie routing with no self-referential HTTP fetch loops.
- **Database Optimization**: Built-in script for creating unique compound indexes and TTL expiration on invites and sessions.

---

## Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router, Server Components)
- **UI & Styling**: React 19, Vanilla CSS variables, [Lucide Icons](https://lucide.dev/)
- **Authentication**: [Better-Auth](https://better-auth.com/)
- **Database**: [MongoDB](https://www.mongodb.com/) (Official Native Driver with Singleton Pooling)
- **Validation**: [Zod](https://zod.dev/)

---

## Project Structure

```
├── app/
│   ├── (admin)/               # Super admin oversight portal
│   ├── (auth)/                # Sign-in & sign-up flows
│   ├── (dashboard)/           # Protected workspace dashboard
│   │   ├── organization/      # Organization settings & workspace management
│   │   ├── billing/           # Subscription plans & upgrades
│   │   └── layout.tsx         # App shell & live branding provider
│   ├── api/                   # REST API routes (tenant-guarded)
│   ├── w/[slug]/              # Public tenant ingress & custom portals
│   └── middleware.ts          # Edge routing guard
├── components/
│   ├── organization/          # Modular organization feature slices
│   │   ├── branding-settings.tsx
│   │   ├── invite-manager.tsx
│   │   ├── member-management.tsx
│   │   ├── workspace-auth-links.tsx
│   │   └── workspace-management.tsx
│   ├── branding-provider.tsx  # Dynamic CSS theme injector
│   └── sidebar.tsx            # Navigation shell
├── lib/
│   ├── auth.ts                # Better-Auth server configuration
│   ├── mongodb.ts             # Connection pool singleton
│   ├── tenant.ts              # Data Access Layer & requireOrgAccess guard
│   ├── subscriptions.ts       # Subscription tier limits & checks
│   └── validations/           # Zod schemas for input and env safety
└── scripts/
    ├── init-indexes.mjs       # MongoDB performance & TTL index initialization
    └── clear-db.mjs           # Local development cleanup utility
```

---

## Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/your-username/saas-starter.git
cd saas-starter
```

### 2. Install dependencies
```bash
npm install
```

### 3. One-Command Setup & Customization
Run the interactive setup wizard to configure your application name, theme colors, subscription pricing, secrets, and database in one step:
```bash
npm run setup
```
Or pass flags directly for non-interactive automated deployment:
```bash
npm run setup -- --name="Acme Platform" --color="#10b981" --monthly=39 --yearly=390 --yes
```

### 4. One-Command Multi-Tenant Feature Generator
Need to add a new business feature (e.g. `projects`, `leads`, `tickets`, `documents`)? Generate the full stack—DAL model, tenant-guarded APIs, and sovereign workspace UI—with a single command:
```bash
npm run make:feature <name>
```
*Example:*
```bash
npm run make:feature leads
```
This automatically scaffolds:
- `lib/features/leads.ts` (Strictly scoped tenant queries)
- `app/api/leads/route.ts` & `app/api/leads/[id]/route.ts` (Guarded with `requireOrgAccess`)
- `app/w/[orgSlug]/(workspace)/leads/page.tsx` (Complete responsive workspace UI with modal and delete actions)

### 5. Start the Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to view the application.

---

## Security Architecture

1. **Baseline Registration**: All newly registered users are provisioned with the base trial tier. Upgrades must occur through verified payment webhooks.
2. **Tenant Access Guard**: Always use `requireOrgAccess(req, { requiredRole?: [...] })` in API handlers rather than querying the database directly.
3. **NoSQL Injection Prevention**: All incoming API payloads are parsed through Zod schemas before being passed into MongoDB queries.

---

## License

MIT License. Free for personal and commercial use.
