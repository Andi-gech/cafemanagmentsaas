"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/header";
import { Building2, Plus, Sparkles } from "lucide-react";

export default function OrganizationDispatchPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [hasNoOrg, setHasNoOrg] = useState(false);

  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function checkOrganizations() {
      try {
        const res = await fetch("/api/organization/list");
        if (!res.ok) {
          router.replace("/sign-in");
          return;
        }

        const data = await res.json();
        if (!isMounted) return;

        if (Array.isArray(data.organizations) && data.organizations.length > 0) {
          const activeOrg =
            data.organizations.find((o: any) => o.id === data.activeOrganizationId) ||
            data.organizations[0];
          const targetSlug = activeOrg.slug || activeOrg.id;
          router.replace(`/w/${targetSlug}/organization`);
        } else {
          setHasNoOrg(true);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          router.replace("/sign-in");
        }
      }
    }

    checkOrganizations();

    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleCreateInitialOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");
    try {
      const res = await fetch("/api/organization/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName,
          slug: orgSlug || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create organization.");
      }

      const targetSlug = data.organization?.slug || data.organization?.id || orgSlug;
      router.replace(`/w/${targetSlug}/dashboard`);
    } catch (err: any) {
      setCreateError(err?.message || "Failed to create organization.");
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          height: "60vh",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div className="spinner" style={{ width: 32, height: 32 }} />
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
          Loading your workspace...
        </span>
      </div>
    );
  }

  if (hasNoOrg) {
    return (
      <>
        <Header title="New Café" subtitle="Set up your café or restaurant to get started" />
        <div className="page-content" style={{ maxWidth: 640, margin: "40px auto 0" }}>
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Building2 size={20} color="var(--accent)" />
                  Welcome! Register your café
                </div>
                <div className="card-description">
                  Enter your café or restaurant name to initialize your operations hub
                </div>
              </div>
            </div>
            <form onSubmit={handleCreateInitialOrg}>
              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {createError && <div className="alert alert-error">{createError}</div>}

                <div className="form-group">
                  <label className="form-label" htmlFor="initial-org-name">Café / Restaurant Name</label>
                  <input
                    id="initial-org-name"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Bole Coffee Roastery"
                    value={orgName}
                    onChange={(e) => {
                      setOrgName(e.target.value);
                      setOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
                    }}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="initial-org-slug">Café URL Slug</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)", fontFamily: "monospace" }}>/w/</span>
                    <input
                      id="initial-org-slug"
                      type="text"
                      className="form-input"
                      placeholder="bole-coffee"
                      value={orgSlug}
                      onChange={(e) => setOrgSlug(e.target.value)}
                      required
                    />
                  </div>
                  <span className="form-hint">This forms your sovereign café URL: /w/[slug]/dashboard</span>
                </div>
              </div>
              <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  id="btn-create-initial-org"
                  type="submit"
                  className="btn btn-primary"
                  disabled={creating || !orgName.trim()}
                >
                  {creating ? <span className="spinner" /> : <Sparkles size={16} />}
                  {creating ? "Setting up café…" : "Create Café"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </>
    );
  }

  return null;
}
