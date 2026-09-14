# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Café Owners, Operators & General Managers**: Managing multi-branch locations, tracking gross margins and revenue analytics, monitoring real-time stock levels and ingredient waste, configuring supplier catalogs, and setting staff access roles.
- **Floor Managers & Inventory Supervisors**: Conducting routine stock counts, receiving supplier deliveries, logging waste/spoilage, and tracking low-inventory alerts.
- **Cashiers & Baristas**: High-volume register operations, sub-second order input, and check settlement.
- **Kitchen & Bar Prep Staff**: Paperless kitchen display ticketing, station routing, and tap-to-bump fulfillment.
- **Dine-in Guests**: Scanning table QR codes for live digital menus and frictionless self-checkout.

## Product Purpose

CaféOS is an all-in-one multi-tenant operating system designed for modern cafés, roasteries, quick-service eateries, and restaurant chains. It bridges front-of-house speed (POS, table management, QR checkout) with back-of-house control (real-time inventory, recipe-level stock deductions, waste logs, multi-branch analytics, and team RBAC). Success means eliminating stock leakage, speeding up rush-hour counter service, and providing operators with real-time operational clarity across all locations.

## Positioning

Unlike fragmented legacy point-of-sale systems that require expensive proprietary hardware and clunky third-party inventory add-ons, CaféOS delivers a unified, cloud-native SaaS experience with sovereign tenant isolation (`/w/[orgSlug]`). It gives multi-branch operators enterprise-grade backoffice control (inventory, supplier workflows, analytics, and permissions) alongside a lightning-fast, web-first POS and customer ordering interface that runs on any device.

## Operating Context

- **Backoffice & Management**: Dense, scan-friendly desktop and laptop interfaces where owners and managers audit inventory levels, review supplier purchase orders, analyze sales velocity and gross margins, and configure organization settings.
- **Stockroom & Floor Checks**: Responsive tablet and mobile interfaces used by staff while counting walk-in cooler inventory, scanning deliveries, and logging kitchen waste.
- **Counter & Kitchen Service**: High-contrast, tactile touchscreen terminals operating during fast-paced morning rushes, demanding sub-second response times and immediate visual feedback.

## Capabilities and Constraints

- **Multi-Tenant Architecture**: Sovereign URL routing (`/w/[orgSlug]`), multi-branch switching under one account, and strict server-enforced tenant isolation (`requireOrgAccess`) preventing cross-tenant data exposure.
- **Backoffice Inventory Management**:
  - Raw ingredient and retail SKU cataloging with flexible unit tracking (grams, milliliters, kilograms, pieces).
  - Low-stock threshold alerts and restock quantity recommendations.
  - Spoilage, breakage, and waste audit logging with user attribution.
  - Supplier directory and purchase order intake tracking.
- **Business Intelligence & Analytics**:
  - Real-time revenue tracking, gross profit margin calculations, and sales breakdown by category and item.
  - Hourly rush-hour velocity metrics and top-performing staff reporting.
- **Role-Based Access Control (RBAC)**: Defined hierarchy (`owner`, `admin`, `member`) controlling access to financial reporting, inventory cost prices, and workspace settings.
- **Front-of-House Integration**: Seamless connection to the POS register, live table floor plan, digital QR customer ordering, and kitchen display system (KDS).
- **Global Multi-Currency & Payment Flexibility**: Architecture designed for global currency configuration and flexible payment processing (cash, card, and digital wallets).

## Brand Commitments

- **Name**: CaféOS
- **Tone & Voice**: Crisp, efficient, authoritative, and dependable. Built for professionals who value speed, accuracy, and operational precision.
- **Visual Personality**: Clean, high-density backoffice layouts, clear visual hierarchy, purposeful status coloring (e.g. stock health alerts), and zero decorative noise that hinders rapid data scanning.

## Evidence on Hand

- Next.js 15 (App Router, React 19) codebase with active workspace routes under `app/w/[orgSlug]/(workspace)/`.
- Dedicated inventory workspace page at `app/w/[orgSlug]/(workspace)/inventory/page.tsx`.
- Analytics services and DAL models in `lib/features/analytics.ts` and `lib/tenant.ts`.
- Modular workspace management components in `components/organization/`.
- Pre-configured site metadata and feature descriptions in `config/site.ts`.

## Product Principles

1. **Sub-Second Efficiency**: Every workflow—from updating stock counts to reviewing gross sales—must require minimum keystrokes/taps with zero perceptible latency.
2. **Ironclad Tenant Isolation**: Every query, mutation, and dashboard view must strictly validate tenant access boundaries at the server level.
3. **Data Integrity & Auditability**: Inventory adjustments, waste logs, and financial metrics must always maintain an unambiguous audit trail.
4. **Information Density with High Scanability**: Data tables, inventory metrics, and analytics cards must prioritize high-signal information without cluttered visual noise.
5. **Progressive Ergonomics**: Backoffice features must be deeply functional on desktop for heavy analysis while remaining effortlessly usable on mobile tablets during floor and stockroom rounds.
