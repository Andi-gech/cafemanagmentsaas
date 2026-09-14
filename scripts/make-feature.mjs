#!/usr/bin/env node

/**
 * SaaS Starter - One-Command Multi-Tenant Feature Generator
 * Usage: npm run make:feature <feature-name>
 * Example: npm run make:feature projects
 * Example: npm run make:feature leads
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const rawName = process.argv[2];

if (!rawName) {
  console.error("\n❌ Error: Please provide a feature name.");
  console.log("Usage: npm run make:feature <name>");
  console.log("Example: npm run make:feature projects\n");
  process.exit(1);
}

const clean = rawName.toLowerCase().replace(/[^a-z0-9]/g, "");
// Simple pluralization / singularization
const plural = clean.endsWith("s") ? clean : `${clean}s`;
const singular = clean.endsWith("s") ? clean.slice(0, -1) : clean;
const PascalSingular = singular.charAt(0).toUpperCase() + singular.slice(1);
const PascalPlural = plural.charAt(0).toUpperCase() + plural.slice(1);

console.log(`\n=======================================================`);
console.log(` 🛠️ SCAFFOLDING MULTI-TENANT FEATURE: ${PascalPlural.toUpperCase()}`);
console.log(`=======================================================\n`);

// 1. Create lib/features/<plural>.ts
const libDir = path.join(rootDir, "lib", "features");
if (!fs.existsSync(libDir)) fs.mkdirSync(libDir, { recursive: true });

const libPath = path.join(libDir, `${plural}.ts`);
const libContent = `import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";

export interface ${PascalSingular} {
  id: string;
  organizationId: string;
  userId: string;
  name: string;
  description?: string;
  status: "active" | "archived" | "completed";
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Retrieve all ${plural} strictly scoped to an organization (Zero IDOR)
 */
export async function get${PascalPlural}ByOrg(organizationId: string): Promise<${PascalSingular}[]> {
  const db = await getDb();
  const query = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const list = await db.collection("${plural}").find(query).sort({ createdAt: -1 }).toArray();

  return list.map((item: any) => ({
    id: String(item.id || item._id),
    organizationId: String(item.organizationId),
    userId: String(item.userId),
    name: item.name || "Untitled",
    description: item.description || "",
    status: item.status || "active",
    createdAt: new Date(item.createdAt),
    updatedAt: new Date(item.updatedAt),
  }));
}

/**
 * Create a new ${singular} for an organization
 */
export async function create${PascalSingular}(data: {
  organizationId: string;
  userId: string;
  name: string;
  description?: string;
}): Promise<${PascalSingular}> {
  const db = await getDb();
  const now = new Date();
  const id = randomUUID();

  const doc: any = {
    _id: id,
    id,
    organizationId: data.organizationId,
    userId: data.userId,
    name: data.name.trim(),
    description: data.description?.trim() || "",
    status: "active",
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("${plural}").insertOne(doc);
  return doc;
}

/**
 * Delete a ${singular} strictly scoped to an organization
 */
export async function delete${PascalSingular}ById(organizationId: string, id: string): Promise<boolean> {
  const db = await getDb();
  const query = {
    $and: [
      { $or: [{ organizationId }, ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : [])] },
      { $or: [{ id }, ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : [])] },
    ],
  };

  const res = await db.collection("${plural}").deleteOne(query);
  return res.deletedCount > 0;
}
`;
fs.writeFileSync(libPath, libContent);
console.log(` ✔ Created DAL model: lib/features/${plural}.ts`);

// 2. Create app/api/<plural>/route.ts
const apiDir = path.join(rootDir, "app", "api", plural);
if (!fs.existsSync(apiDir)) fs.mkdirSync(apiDir, { recursive: true });

const apiRoutePath = path.join(apiDir, "route.ts");
const apiRouteContent = `import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { get${PascalPlural}ByOrg, create${PascalSingular} } from "@/lib/features/${plural}";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;

    const items = await get${PascalPlural}ByOrg(org.id);
    return NextResponse.json({ items });
  } catch (err: any) {
    console.error("Error fetching ${plural}:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch ${plural}" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org, session } = authResult.data;

    const body = await req.json();
    if (!body?.name || typeof body.name !== "string" || body.name.trim().length === 0) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const item = await create${PascalSingular}({
      organizationId: org.id,
      userId: session.user.id,
      name: body.name,
      description: body.description,
    });

    return NextResponse.json({ success: true, item });
  } catch (err: any) {
    console.error("Error creating ${singular}:", err);
    return NextResponse.json({ error: err.message || "Failed to create ${singular}" }, { status: 500 });
  }
}
`;
fs.writeFileSync(apiRoutePath, apiRouteContent);
console.log(` ✔ Created API collection route: app/api/${plural}/route.ts`);

// 3. Create app/api/<plural>/[id]/route.ts
const apiIdDir = path.join(apiDir, "[id]");
if (!fs.existsSync(apiIdDir)) fs.mkdirSync(apiIdDir, { recursive: true });

const apiIdRoutePath = path.join(apiIdDir, "route.ts");
const apiIdRouteContent = `import { NextRequest, NextResponse } from "next/server";
import { requireOrgAccess } from "@/lib/tenant";
import { delete${PascalSingular}ById } from "@/lib/features/${plural}";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireOrgAccess(req);
    if (!authResult.success) return authResult.response;
    const { org } = authResult.data;
    const { id } = await params;

    const deleted = await delete${PascalSingular}ById(org.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "${PascalSingular} not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "${PascalSingular} deleted" });
  } catch (err: any) {
    console.error("Error deleting ${singular}:", err);
    return NextResponse.json({ error: err.message || "Failed to delete ${singular}" }, { status: 500 });
  }
}
`;
fs.writeFileSync(apiIdRoutePath, apiIdRouteContent);
console.log(` ✔ Created API item route: app/api/${plural}/[id]/route.ts`);

// 4. Create UI: app/w/[orgSlug]/(workspace)/<plural>/page.tsx
const uiDir = path.join(rootDir, "app", "w", "[orgSlug]", "(workspace)", plural);
if (!fs.existsSync(uiDir)) fs.mkdirSync(uiDir, { recursive: true });

const uiPagePath = path.join(uiDir, "page.tsx");
const uiPageContent = `"use client";

import { useState, useEffect } from "react";
import Header from "@/components/header";
import { useTenant } from "@/components/tenant-provider";
import { Plus, Trash2, Layers, Sparkles } from "lucide-react";

export default function Scoped${PascalPlural}Page() {
  const tenant = useTenant();
  const orgId = tenant?.org?.id;
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchItems = async () => {
    if (!orgId) return;
    try {
      const res = await fetch(\`/api/${plural}?organizationId=\${encodeURIComponent(orgId)}\`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch (e) {
      console.error("Failed to load ${plural}:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [orgId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !orgId) return;
    setSaving(true);
    try {
      const res = await fetch(\`/api/${plural}?organizationId=\${encodeURIComponent(orgId)}\`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({ name, description }),
      });
      if (res.ok) {
        setName("");
        setDescription("");
        setShowModal(false);
        await fetchItems();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!orgId || !confirm("Are you sure you want to delete this ${singular}?")) return;
    try {
      const res = await fetch(\`/api/${plural}/\${id}?organizationId=\${encodeURIComponent(orgId)}\`, {
        method: "DELETE",
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        await fetchItems();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <>
      <Header title="${PascalPlural}" subtitle="Manage ${plural} for this organization" />
      <div className="container" style={{ padding: "32px 24px", maxWidth: 1000, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
              ${PascalPlural}
            </h1>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
              Workspace records scoped to {tenant?.org?.name || "this organization"}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowModal(true)}
          >
            <Plus size={15} />
            New ${PascalSingular}
          </button>
        </div>

        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
            <div className="spinner" style={{ width: 28, height: 28 }} />
          </div>
        ) : items.length === 0 ? (
          <div className="card" style={{ padding: 48, textAlign: "center" }}>
            <div style={{ width: 48, height: 48, borderRadius: "50%", background: "rgba(79, 110, 247, 0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
              <Layers size={24} color="var(--accent)" />
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>No ${plural} yet</h3>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", maxWidth: 360, margin: "0 auto 20px" }}>
              Create your first ${singular} in this workspace to get started.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
              <Plus size={14} />
              Create ${PascalSingular}
            </button>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
            {items.map((item) => (
              <div key={item.id} className="card" style={{ padding: 20, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>
                    {item.name}
                  </div>
                  {item.description && (
                    <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: 0, lineHeight: 1.4 }}>
                      {item.description}
                    </p>
                  )}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16, paddingTop: 12, borderTop: "1px solid var(--border-subtle)" }}>
                  <span className="badge badge-green" style={{ fontSize: 10 }}>{item.status}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: "var(--danger)", padding: 6 }}
                    onClick={() => handleDelete(item.id)}
                    title="Delete ${singular}"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {showModal && (
          <div className="modal-backdrop" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
            <div className="card" style={{ width: 440, padding: 24, boxShadow: "0 20px 40px rgba(0,0,0,0.4)" }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, marginTop: 0, marginBottom: 16 }}>
                New ${PascalSingular}
              </h2>
              <form onSubmit={handleCreate}>
                <div className="form-group" style={{ marginBottom: 14 }}>
                  <label className="form-label">Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Q3 Strategic Initiative"
                    required
                    autoFocus
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 20 }}>
                  <label className="form-label">Description (Optional)</label>
                  <textarea
                    className="form-input"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief description or notes..."
                    rows={3}
                  />
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? "Creating…" : "Save ${PascalSingular}"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
`;
fs.writeFileSync(uiPagePath, uiPageContent);
console.log(` ✔ Created Sovereign Workspace Page: app/w/[orgSlug]/(workspace)/${plural}/page.tsx`);

console.log(`\n=======================================================`);
console.log(` 🎉 FEATURE "${PascalPlural.toUpperCase()}" READY TO USE!`);
console.log(`=======================================================\n`);
console.log(`Access your new workspace feature at:`);
console.log(` 👉 http://localhost:3000/w/[your-org-slug]/${plural}\n`);
