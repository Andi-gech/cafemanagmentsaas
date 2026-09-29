"use client";

import { useState, useEffect, useMemo } from "react";
import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";
import {
  LayoutGrid,
  Plus,
  QrCode,
  ExternalLink,
  Users,
  Trash2,
  Edit3,
  X,
  AlertCircle,
  Copy,
  Check,
} from "lucide-react";
import { TableSection, TableStatus } from "@/lib/features/tables";
import { useLanguage } from "@/lib/i18n";
import { FloorPlanSkeleton } from "@/components/skeletons";

interface RestaurantTable {
  id: string;
  tableNumber: number;
  name: string;
  section: TableSection;
  capacity: number;
  status: TableStatus;
  activeOrderId?: string | null;
  createdAt: string;
}

export default function TablesManagementPage() {
  const { t } = useLanguage();
  const tenant = useTenant();
  const orgId = tenant?.org?.id;
  const orgSlug = tenant?.org?.slug;

  const sections = useMemo(
    () => [
      { id: "ALL", label: t("allSections") },
      { id: "INDOORS", label: t("sectionIndoors") },
      { id: "PATIO", label: t("sectionPatio") },
      { id: "VIP", label: t("sectionVip") },
      { id: "ROOMS", label: t("sectionHotelRooms") },
    ],
    [t]
  );

  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSection, setSelectedSection] = useState("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "map">("grid");

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [editingTable, setEditingTable] = useState<RestaurantTable | null>(null);
  const [selectedQrTable, setSelectedQrTable] = useState<RestaurantTable | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Form states
  const [formData, setFormData] = useState({
    tableNumber: "",
    name: "",
    section: "INDOORS" as TableSection,
    capacity: "4",
  });

  const fetchTables = async () => {
    if (!orgId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/tables?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        setTables(data.tables || []);
      }
    } catch (err) {
      console.error("Failed to load tables", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTables();
  }, [orgId]);

  const openCreateModal = () => {
    setEditingTable(null);
    setFormData({
      tableNumber: String((tables.length > 0 ? Math.max(...tables.map((t) => t.tableNumber)) + 1 : 1)),
      name: "",
      section: "INDOORS",
      capacity: "4",
    });
    setError("");
    setShowModal(true);
  };

  const openEditModal = (table: RestaurantTable) => {
    setEditingTable(table);
    setFormData({
      tableNumber: String(table.tableNumber),
      name: table.name,
      section: table.section,
      capacity: String(table.capacity),
    });
    setError("");
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    setError("");

    const num = parseInt(formData.tableNumber, 10);
    if (isNaN(num) || num <= 0) {
      setError(t("enterValidTableNumber"));
      return;
    }

    try {
      setSaving(true);
      if (editingTable) {
        const res = await fetch(`/api/tables/${editingTable.id}?organizationId=${encodeURIComponent(orgId)}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify({
            name: formData.name.trim() || `Table ${num}`,
            section: formData.section,
            capacity: parseInt(formData.capacity, 10) || 4,
          }),
        });
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || "Failed to update table");
        }
      } else {
        const res = await fetch(`/api/tables?organizationId=${encodeURIComponent(orgId)}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify({
            tableNumber: num,
            name: formData.name.trim() || `Table ${num}`,
            section: formData.section,
            capacity: parseInt(formData.capacity, 10) || 4,
          }),
        });
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || "Failed to create table");
        }
      }

      setShowModal(false);
      await fetchTables();
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tableId: string) => {
    if (!orgId || !confirm(t("confirmDeleteTable"))) return;
    try {
      const res = await fetch(`/api/tables/${tableId}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "DELETE",
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        setTables((prev) => prev.filter((t) => t.id !== tableId));
      }
    } catch (err) {
      console.error("Delete table error", err);
    }
  };

  const filteredTables = useMemo(() => {
    return tables.filter((t) => selectedSection === "ALL" || t.section === selectedSection);
  }, [tables, selectedSection]);

  const stats = useMemo(() => {
    const total = tables.length;
    const occupied = tables.filter((t) => t.status === "OCCUPIED" || t.status === "BILL_REQUESTED").length;
    const vacant = tables.filter((t) => t.status === "VACANT").length;
    return { total, occupied, vacant };
  }, [tables]);

  const getTableQrUrl = (tableNumber: number) => {
    if (typeof window !== "undefined" && orgSlug) {
      return `${window.location.origin}/menu/${orgSlug}?table=${tableNumber}`;
    }
    return `/menu/${orgSlug}?table=${tableNumber}`;
  };

  const copyQrUrl = (url: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      <Header
        title={t("tablesAndFloorPlan")}
        subtitle={t("tablesFloorPlanSubtitle")}
      />
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "28px 24px" }}>
        {/* Top Header & Actions */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "var(--radius-md)",
                  background: "var(--accent-subtle)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--accent)",
                }}
              >
                <LayoutGrid size={20} />
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}>
                {t("tablesAndFloorPlan")}
              </h1>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openCreateModal}
            style={{ display: "flex", alignItems: "center", gap: 8 }}
          >
            <Plus size={16} />
            <span>{t("addTable")}</span>
          </button>
        </div>

        {/* Stats Row */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
            marginBottom: 24,
          }}
        >
          <div className="card" style={{ padding: "14px 18px" }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500, marginBottom: 4 }}>
              {t("totalTables")}
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)" }}>
              {stats.total}
            </div>
          </div>
          <div className="card" style={{ padding: "14px 18px" }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500, marginBottom: 4 }}>
              {t("availableVacant")}
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "var(--success)" }}>
              {stats.vacant}
            </div>
          </div>
          <div className="card" style={{ padding: "14px 18px" }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500, marginBottom: 4 }}>
              {t("currentlySeated")}
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "var(--accent)" }}>
              {stats.occupied}
            </div>
          </div>
        </div>

        {/* Section Filters & View Toggle */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 16 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {sections.map((sec) => {
              const active = selectedSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSelectedSection(sec.id)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "var(--radius-full)",
                    fontSize: 12.5,
                    fontWeight: active ? 600 : 500,
                    cursor: "pointer",
                    border: active ? "1px solid var(--border-focus)" : "1px solid var(--border-subtle)",
                    background: active ? "var(--bg-card-hover)" : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-secondary)",
                    transition: "var(--transition)",
                  }}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: 4, background: "var(--bg-elevated)", padding: 4, borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)" }}>
            <button
              onClick={() => setViewMode("grid")}
              style={{
                padding: "6px 12px",
                borderRadius: "var(--radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                border: "none",
                background: viewMode === "grid" ? "var(--bg-card)" : "transparent",
                color: viewMode === "grid" ? "var(--text-primary)" : "var(--text-muted)",
                boxShadow: viewMode === "grid" ? "var(--shadow-sm)" : "none",
                transition: "var(--transition)",
                display: "flex",
                alignItems: "center",
                gap: 6
              }}
            >
              <LayoutGrid size={16} />
              Grid
            </button>
            <button
              onClick={() => setViewMode("map")}
              style={{
                padding: "6px 12px",
                borderRadius: "var(--radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                border: "none",
                background: viewMode === "map" ? "var(--bg-card)" : "transparent",
                color: viewMode === "map" ? "var(--text-primary)" : "var(--text-muted)",
                boxShadow: viewMode === "map" ? "var(--shadow-sm)" : "none",
                transition: "var(--transition)",
                display: "flex",
                alignItems: "center",
                gap: 6
              }}
            >
              <div style={{
                width: 16, height: 16, borderRadius: 2, border: "2px solid currentColor", position: "relative"
              }}>
                <div style={{ position: "absolute", top: -4, left: 4, width: 4, height: 2, background: "currentColor" }} />
                <div style={{ position: "absolute", bottom: -4, left: 4, width: 4, height: 2, background: "currentColor" }} />
                <div style={{ position: "absolute", left: -4, top: 4, width: 2, height: 4, background: "currentColor" }} />
                <div style={{ position: "absolute", right: -4, top: 4, width: 2, height: 4, background: "currentColor" }} />
              </div>
              Map
            </button>
          </div>
        </div>

        {/* Content Area */}
        {loading ? (
          <FloorPlanSkeleton count={6} />
        ) : filteredTables.length === 0 ? (
          <div
            className="card"
            style={{
              padding: "64px 24px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "var(--radius-full)",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--text-muted)",
                marginBottom: 16,
              }}
            >
              <LayoutGrid size={24} />
            </div>
            <h3 style={{ fontSize: 17, fontWeight: 600, margin: "0 0 6px" }}>
              {t("noTablesConfigured")}
            </h3>
            <p style={{ color: "var(--text-secondary)", fontSize: 13.5, maxWidth: 360, margin: "0 0 20px" }}>
              {t("noTablesConfiguredDesc")}
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Plus size={15} style={{ marginRight: 6 }} />
              {t("addFirstTable")}
            </button>
          </div>
        ) : viewMode === "grid" ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
              gap: 16,
            }}
          >
            {filteredTables.map((table) => {
              const isOccupied = table.status === "OCCUPIED" || table.status === "BILL_REQUESTED";

              return (
                <div
                  key={table.id}
                  className="card"
                  style={{
                    padding: "18px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    border: isOccupied ? "1px solid var(--accent)" : "1px solid var(--border)",
                    background: isOccupied
                      ? "linear-gradient(135deg, var(--accent-subtle) 0%, var(--bg-card) 100%)"
                      : "var(--bg-card)",
                  }}
                >
                  <div>
                    {/* Top Row: Table Number & Status Badge */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                      <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text-primary)" }}>
                        #{table.tableNumber}
                      </div>
                      <span
                        className="badge"
                        style={{
                          background:
                            table.status === "OCCUPIED"
                              ? "var(--accent-glow)"
                              : table.status === "BILL_REQUESTED"
                              ? "rgba(245, 158, 11, 0.2)"
                              : "rgba(34, 197, 94, 0.15)",
                          color:
                            table.status === "OCCUPIED"
                              ? "var(--accent)"
                              : table.status === "BILL_REQUESTED"
                              ? "var(--warning)"
                              : "var(--success)",
                          fontSize: 11,
                        }}
                      >
                        {table.status === "OCCUPIED"
                          ? t("statusOccupied")
                          : table.status === "BILL_REQUESTED"
                          ? t("statusBillRequested")
                          : t("statusAvailable")}
                      </span>
                    </div>

                    <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", marginBottom: 4 }}>
                      {table.name}
                    </div>

                    <div style={{ display: "flex", gap: 12, color: "var(--text-muted)", fontSize: 12, marginBottom: 16 }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <Users size={13} />
                        {table.capacity} {t("seatsCount")}
                      </span>
                      <span>
                        {t("section")}:{" "}
                        {table.section === "INDOORS"
                          ? t("sectionIndoors")
                          : table.section === "PATIO"
                          ? t("sectionPatio")
                          : table.section === "VIP"
                          ? t("sectionVip")
                          : t("sectionHotelRooms")}
                      </span>
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingTop: 12,
                      borderTop: "1px solid var(--border-subtle)",
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setSelectedQrTable(table)}
                      style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, padding: "5px 10px" }}
                    >
                      <QrCode size={13} />
                      {t("qrCode")}
                    </button>

                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: 6, color: "var(--text-secondary)" }}
                        onClick={() => openEditModal(table)}
                        title={t("editTable")}
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: 6, color: "var(--danger)" }}
                        onClick={() => handleDelete(table.id)}
                        title={t("deleteTable")}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card" style={{ padding: 24, overflowX: "auto" }}>
            <svg
              width="100%"
              height="600"
              viewBox="0 0 1000 600"
              style={{ background: "var(--bg-elevated)", borderRadius: 12, border: "1px solid var(--border-subtle)" }}
            >
              <defs>
                <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--border-subtle)" strokeWidth="0.5" />
                </pattern>
                {/* Animations for pulsating table */}
                <style>
                  {`
                    @keyframes pulseAlert {
                      0% { filter: drop-shadow(0 0 0px var(--warning)); }
                      50% { filter: drop-shadow(0 0 15px var(--warning)); }
                      100% { filter: drop-shadow(0 0 0px var(--warning)); }
                    }
                    .table-bill-requested {
                      animation: pulseAlert 2s infinite;
                    }
                  `}
                </style>
              </defs>
              <rect width="100%" height="100%" fill="url(#gridPattern)" />
              {filteredTables.map((table, i) => {
                // Auto-layout tables on a grid
                const COLS = 6;
                const row = Math.floor(i / COLS);
                const col = i % COLS;
                const x = col * 150 + 100;
                const y = row * 150 + 100;
                
                let fillColor = "var(--bg-card)";
                let strokeColor = "var(--border)";
                let className = "";

                if (table.status === "OCCUPIED") {
                  fillColor = "var(--accent-glow)";
                  strokeColor = "var(--accent)";
                } else if (table.status === "BILL_REQUESTED") {
                  fillColor = "rgba(245, 158, 11, 0.2)";
                  strokeColor = "var(--warning)";
                  className = "table-bill-requested";
                } else {
                  fillColor = "var(--bg-card)";
                  strokeColor = "rgba(34, 197, 94, 0.5)"; // Greenish tint for vacant
                }

                // Render seats
                const seatCount = table.capacity > 8 ? 8 : table.capacity;
                const seats = [];
                for (let s = 0; s < seatCount; s++) {
                  const angle = (s / seatCount) * Math.PI * 2;
                  const seatX = Math.cos(angle) * 45;
                  const seatY = Math.sin(angle) * 45;
                  seats.push(
                    <circle key={s} cx={seatX} cy={seatY} r="10" fill={strokeColor} opacity="0.4" />
                  );
                }

                return (
                  <g key={table.id} transform={`translate(${x}, ${y})`} className={className} style={{ cursor: "pointer" }} onClick={() => setSelectedQrTable(table)}>
                    {seats}
                    {/* The table body */}
                    <rect x="-35" y="-35" width="70" height="70" rx="12" fill={fillColor} stroke={strokeColor} strokeWidth="3" />
                    
                    {/* Table Number */}
                    <text x="0" y="5" textAnchor="middle" fontSize="20" fontWeight="bold" fill="var(--text-primary)">
                      {table.tableNumber}
                    </text>
                    
                    {/* Table Label */}
                    <text x="0" y="24" textAnchor="middle" fontSize="10" fill="var(--text-secondary)">
                      {table.name}
                    </text>
                    
                    {/* Status icon or text */}
                    {table.status === "BILL_REQUESTED" && (
                      <g transform="translate(0, -45)">
                        <circle cx="0" cy="0" r="14" fill="var(--warning)" />
                        <text x="0" y="4" textAnchor="middle" fontSize="12" fill="white" fontWeight="bold">!</text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {/* Create / Edit Modal */}
        {showModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.75)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: 16,
            }}
          >
            <div
              className="card"
              style={{
                width: "100%",
                maxWidth: 440,
                padding: 24,
                boxShadow: "var(--shadow-lg)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>
                  {editingTable ? t("editTable") : t("addDiningTable")}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>

              {error && (
                <div
                  style={{
                    background: "var(--danger-subtle)",
                    border: "1px solid var(--danger)",
                    borderRadius: "var(--radius-md)",
                    padding: "10px 12px",
                    color: "var(--danger)",
                    fontSize: 13,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 16,
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: 13, fontWeight: 600 }}>
                      {t("tableNumberRequired")}
                    </label>
                    <input
                      type="number"
                      min="1"
                      className="form-input"
                      value={formData.tableNumber}
                      onChange={(e) => setFormData({ ...formData, tableNumber: e.target.value })}
                      disabled={Boolean(editingTable)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: 13, fontWeight: 600 }}>
                      {t("seatingCapacity")}
                    </label>
                    <input
                      type="number"
                      min="1"
                      className="form-input"
                      value={formData.capacity}
                      onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 14 }}>
                  <label className="form-label" style={{ fontSize: 13, fontWeight: 600 }}>
                    {t("tableLabelOptional")}
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder={t("tableLabelPlaceholder")}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 20 }}>
                  <label className="form-label" style={{ fontSize: 13, fontWeight: 600 }}>
                    {t("floorSection")}
                  </label>
                  <select
                    className="form-input"
                    value={formData.section}
                    onChange={(e) => setFormData({ ...formData, section: e.target.value as TableSection })}
                  >
                    <option value="INDOORS">{t("sectionIndoors")}</option>
                    <option value="PATIO">{t("sectionPatio")}</option>
                    <option value="VIP">{t("sectionVip")}</option>
                    <option value="ROOMS">{t("sectionHotelRooms")}</option>
                  </select>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowModal(false)}
                  >
                    {t("cancel")}
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? t("saving") : editingTable ? t("saveChanges") : t("createTable")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Table-Specific QR Code Modal */}
        {selectedQrTable && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.75)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: 16,
            }}
          >
            <div
              className="card"
              style={{
                width: "100%",
                maxWidth: 440,
                padding: 24,
                textAlign: "center",
                boxShadow: "var(--shadow-lg)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
                  {t("tableQrStickerTitle").replace("{num}", String(selectedQrTable.tableNumber))}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedQrTable(null)}
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* QR Code */}
              <div
                style={{
                  background: "#ffffff",
                  padding: 20,
                  borderRadius: "var(--radius-md)",
                  display: "inline-block",
                  margin: "8px auto 14px",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.3)",
                }}
              >
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                    getTableQrUrl(selectedQrTable.tableNumber)
                  )}&color=080b14`}
                  alt={`Table ${selectedQrTable.tableNumber} QR`}
                  style={{ width: 180, height: 180, display: "block" }}
                />
              </div>

              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", marginBottom: 4 }}>
                {selectedQrTable.name} (
                {selectedQrTable.section === "INDOORS"
                  ? t("sectionIndoors")
                  : selectedQrTable.section === "PATIO"
                  ? t("sectionPatio")
                  : selectedQrTable.section === "VIP"
                  ? t("sectionVip")
                  : t("sectionHotelRooms")}
                )
              </div>

              {/* URL Box */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  background: "var(--bg-elevated)",
                  padding: "8px 12px",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border-subtle)",
                  marginBottom: 16,
                }}
              >
                <input
                  type="text"
                  readOnly
                  value={getTableQrUrl(selectedQrTable.tableNumber)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--text-primary)",
                    fontSize: 12,
                    flex: 1,
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => copyQrUrl(getTableQrUrl(selectedQrTable.tableNumber))}
                  style={{ padding: "4px 8px", fontSize: 12 }}
                >
                  {copied ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                </button>
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                <a
                  href={getTableQrUrl(selectedQrTable.tableNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <ExternalLink size={14} />
                  {t("openLiveTableLink")}
                </a>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => window.print()}
                >
                  {t("printSticker")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
