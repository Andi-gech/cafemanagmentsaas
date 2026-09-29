"use client";

import { useState, useEffect } from "react";
import { Plus, Tag, Trash2, Edit2, CheckCircle, XCircle } from "lucide-react";

interface PromoCode {
  id: string;
  code: string;
  discount: string;
  uses: number;
  isActive: boolean;
  createdAt: string;
}

export function PromoCodesManager({ currentOrg }: { currentOrg: any }) {
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Create state
  const [isCreating, setIsCreating] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newDiscount, setNewDiscount] = useState("");

  const fetchPromos = async () => {
    if (!currentOrg?.id) return;
    setLoading(true);
    try {
      const res = await fetch("/api/promos", {
        headers: { "x-organization-id": currentOrg.id },
      });
      if (res.ok) {
        const data = await res.json();
        setPromos(data.promos || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPromos();
  }, [currentOrg?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode || !newDiscount) return;
    
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/promos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": currentOrg.id,
        },
        body: JSON.stringify({ code: newCode, discount: newDiscount }),
      });
      const data = await res.json();
      if (res.ok) {
        setPromos([data.promo, ...promos]);
        setNewCode("");
        setNewDiscount("");
        setIsCreating(false);
      } else {
        setError(data.error || "Failed to create promo code");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async (id: string, currentActive: boolean) => {
    try {
      const res = await fetch(`/api/promos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentActive }),
      });
      if (res.ok) {
        setPromos(promos.map(p => p.id === id ? { ...p, isActive: !currentActive } : p));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this promo code?")) return;
    
    try {
      const res = await fetch(`/api/promos/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setPromos(promos.filter(p => p.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="card">
      <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 className="card-title">Promo Codes</h2>
          <p className="card-subtitle">Manage discount codes for your customers</p>
        </div>
        {!isCreating && (
          <button className="btn btn-primary" onClick={() => setIsCreating(true)}>
            <Plus size={16} /> New Code
          </button>
        )}
      </div>
      
      <div className="card-body">
        {error && (
          <div className="alert alert-error mb-4" style={{ padding: 12, backgroundColor: "#fee2e2", color: "#b91c1c", borderRadius: 6 }}>
            {error}
          </div>
        )}

        {isCreating && (
          <form onSubmit={handleCreate} className="mb-6" style={{ padding: 16, backgroundColor: "#f9fafb", borderRadius: 8, border: "1px solid #e5e7eb" }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Create New Promo Code</h3>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-end" }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Code (e.g. SUMMER10)</label>
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  className="input"
                  required
                  placeholder="CODE123"
                  style={{ width: "100%", textTransform: "uppercase" }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Discount (e.g. 10% or $5)</label>
                <input
                  type="text"
                  value={newDiscount}
                  onChange={(e) => setNewDiscount(e.target.value)}
                  className="input"
                  required
                  placeholder="10%"
                  style={{ width: "100%" }}
                />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  Save
                </button>
                <button type="button" className="btn" onClick={() => setIsCreating(false)}>
                  Cancel
                </button>
              </div>
            </div>
          </form>
        )}

        {loading && !promos.length ? (
          <div style={{ padding: 20, textAlign: "center", color: "#6b7280" }}>Loading promo codes...</div>
        ) : promos.length === 0 ? (
          <div style={{ padding: 40, textAlign: "center", color: "#6b7280", backgroundColor: "#f9fafb", borderRadius: 8 }}>
            <Tag size={32} style={{ margin: "0 auto 12px", opacity: 0.5 }} />
            <p>No promo codes found.</p>
            <p style={{ fontSize: 13, marginTop: 4 }}>Create one to offer discounts to your customers.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #e5e7eb", textAlign: "left" }}>
                  <th style={{ padding: "12px 16px", fontWeight: 600 }}>Code</th>
                  <th style={{ padding: "12px 16px", fontWeight: 600 }}>Discount</th>
                  <th style={{ padding: "12px 16px", fontWeight: 600 }}>Uses</th>
                  <th style={{ padding: "12px 16px", fontWeight: 600 }}>Status</th>
                  <th style={{ padding: "12px 16px", fontWeight: 600, textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {promos.map((promo) => (
                  <tr key={promo.id} style={{ borderBottom: "1px solid #e5e7eb" }}>
                    <td style={{ padding: "12px 16px", fontWeight: 600, fontFamily: "monospace" }}>
                      {promo.code}
                    </td>
                    <td style={{ padding: "12px 16px" }}>{promo.discount}</td>
                    <td style={{ padding: "12px 16px" }}>{promo.uses}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "4px 8px",
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 500,
                          backgroundColor: promo.isActive ? "#dcfce7" : "#f3f4f6",
                          color: promo.isActive ? "#166534" : "#4b5563",
                        }}
                      >
                        {promo.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px", textAlign: "right" }}>
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                        <button
                          onClick={() => handleToggleActive(promo.id, promo.isActive)}
                          title={promo.isActive ? "Deactivate" : "Activate"}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: promo.isActive ? "#f59e0b" : "#10b981",
                            padding: 4
                          }}
                        >
                          {promo.isActive ? <XCircle size={16} /> : <CheckCircle size={16} />}
                        </button>
                        <button
                          onClick={() => handleDelete(promo.id)}
                          title="Delete"
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: "#ef4444",
                            padding: 4
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
