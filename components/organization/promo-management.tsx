import { useState, useEffect } from "react";
import { useLanguage } from "@/lib/i18n";
import { Plus, Trash2, CheckCircle2, XCircle, Gift } from "lucide-react";

export default function PromoManagement({ currentOrg, isOwner }: { currentOrg: any, isOwner: boolean }) {
  const { locale } = useLanguage();
  const [promos, setPromos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  const [newCode, setNewCode] = useState("");
  const [newDiscount, setNewDiscount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (currentOrg?.id) fetchPromos();
  }, [currentOrg?.id]);

  const fetchPromos = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/promos", {
        headers: { "x-organization-id": currentOrg.id },
      });
      const data = await res.json();
      if (res.ok) {
        setPromos(data.promos || []);
      } else {
        setError(data.error);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setIsSubmitting(true);
    setError(null);
    setSuccess(null);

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
        setSuccess(locale === "am" ? "ፕሮሞ ኮድ ተፈጥሯል" : "Promo code created successfully");
      } else {
        setError(data.error);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleStatus = async (id: string, currentStatus: boolean) => {
    if (!isOwner) return;
    try {
      const res = await fetch(`/api/promos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentStatus }),
      });
      if (res.ok) {
        setPromos(promos.map((p) => p.id === id ? { ...p, isActive: !currentStatus } : p));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isOwner) return;
    if (!confirm(locale === "am" ? "እርግጠኛ ነዎት ይህን ፕሮሞ ኮድ ማጥፋት ይፈልጋሉ?" : "Are you sure you want to delete this promo code?")) return;
    
    try {
      const res = await fetch(`/api/promos/${id}`, { method: "DELETE" });
      if (res.ok) {
        setPromos(promos.filter((p) => p.id !== id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="card" style={{ padding: 24 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
        <Gift style={{ color: "var(--accent)" }} />
        <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>
          {locale === "am" ? "የፕሮሞ ኮዶች" : "Promo Codes"}
        </h2>
      </div>

      {error && <div className="alert alert-error mb-4">{error}</div>}
      {success && <div className="alert alert-success mb-4">{success}</div>}

      {isOwner && (
        <form onSubmit={handleCreate} style={{ display: "flex", gap: 12, marginBottom: 24, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label className="form-label">{locale === "am" ? "ኮድ" : "Code"}</label>
            <input
              type="text"
              className="form-input"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="e.g. SUMMER20"
              required
            />
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label className="form-label">{locale === "am" ? "የቅናሽ መጠን" : "Discount Amount"}</label>
            <input
              type="text"
              className="form-input"
              value={newDiscount}
              onChange={(e) => setNewDiscount(e.target.value)}
              placeholder="e.g. 10% or 50"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            <Plus size={16} />
            {isSubmitting ? (locale === "am" ? "እየፈጠረ..." : "Creating...") : (locale === "am" ? "ጨምር" : "Add Code")}
          </button>
        </form>
      )}

      {loading ? (
        <div style={{ textAlign: "center", padding: 20 }}><span className="spinner" /></div>
      ) : promos.length === 0 ? (
        <div style={{ textAlign: "center", padding: 30, color: "var(--text-muted)", background: "var(--bg-elevated)", borderRadius: 8 }}>
          {locale === "am" ? "ምንም ፕሮሞ ኮድ አልተገኘም" : "No promo codes found"}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {promos.map((p) => (
            <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: 8 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15, display: "flex", alignItems: "center", gap: 8 }}>
                  {p.code}
                  <span className={`badge ${p.isActive ? "badge-green" : "badge-gray"}`} style={{ fontSize: 11 }}>
                    {p.isActive ? (locale === "am" ? "ንቁ" : "Active") : (locale === "am" ? "ታግዷል" : "Inactive")}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
                  {locale === "am" ? "ቅናሽ: " : "Discount: "} {p.discount} • {locale === "am" ? "ጥቅም ላይ የዋለው: " : "Uses: "} {p.uses}
                </div>
              </div>
              {isOwner && (
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => toggleStatus(p.id, p.isActive)} className="btn btn-sm btn-ghost" title={p.isActive ? "Deactivate" : "Activate"}>
                    {p.isActive ? <XCircle size={16} color="var(--error)" /> : <CheckCircle2 size={16} color="var(--success)" />}
                  </button>
                  <button onClick={() => handleDelete(p.id)} className="btn btn-sm btn-ghost">
                    <Trash2 size={16} color="var(--error)" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
