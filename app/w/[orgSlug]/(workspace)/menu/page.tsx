"use client";

import { useState, useEffect, useMemo } from "react";
import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";
import MenuHeader from "./_components/MenuHeader";
import MenuGrid from "./_components/MenuGrid";
import MenuModal from "./_components/MenuModal";

export interface MenuItem {
  id: string;
  nameEn: string;
  nameAm: string;
  category: "TIBS" | "WOT" | "FASTING" | "BEVERAGE" | "COFFEE" | "EXTRAS";
  pricingModel: "FIXED" | "BY_WEIGHT";
  priceETB: number;
  unitOfMeasure: "PORTION" | "KG";
  isFasting: boolean;
  station: "KITCHEN" | "BAR" | "BUTCHER";
  inStock: boolean;
  descriptionEn?: string;
  descriptionAm?: string;
  imageUrl?: string;
  sortOrder?: number;
  createdAt: string;
}

export default function MenuManagementPage() {
  const tenant = useTenant();
  const orgId = tenant?.org?.id;

  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"GRID" | "REORDER">("GRID");
  const [searchQuery, setSearchQuery] = useState("");

  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    nameEn: "",
    nameAm: "",
    category: "WOT",
    pricingModel: "FIXED",
    priceETB: "",
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "KITCHEN",
    inStock: true,
    descriptionEn: "",
    descriptionAm: "",
    imageUrl: "",
  });

  const fetchItems = async () => {
    if (!orgId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/menu?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch (err) {
      console.error("Failed to load menu items", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [orgId]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      nameEn: "",
      nameAm: "",
      category: "WOT",
      pricingModel: "FIXED",
      priceETB: "",
      unitOfMeasure: "PORTION",
      isFasting: false,
      station: "KITCHEN",
      inStock: true,
      descriptionEn: "",
      descriptionAm: "",
      imageUrl: "",
    });
    setError("");
    setShowModal(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setFormData({
      nameEn: item.nameEn,
      nameAm: item.nameAm || "",
      category: item.category as any,
      pricingModel: item.pricingModel as any,
      priceETB: String(item.priceETB),
      unitOfMeasure: item.unitOfMeasure as any,
      isFasting: item.isFasting,
      station: item.station as any,
      inStock: item.inStock !== false,
      descriptionEn: item.descriptionEn || "",
      descriptionAm: item.descriptionAm || "",
      imageUrl: item.imageUrl || "",
    });
    setError("");
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    setError("");

    if (!formData.nameEn.trim()) {
      setError("Item name in English is required.");
      return;
    }
    const price = parseFloat(formData.priceETB);
    if (isNaN(price) || price < 0) {
      setError("Please enter a valid price in ETB.");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...formData,
        priceETB: price,
      };

      if (editingItem) {
        const res = await fetch(`/api/menu/${editingItem.id}?organizationId=${encodeURIComponent(orgId)}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to update item");
      } else {
        const res = await fetch(`/api/menu?organizationId=${encodeURIComponent(orgId)}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to create item");
      }

      setShowModal(false);
      await fetchItems();
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (itemId: string) => {
    if (!orgId) return;
    try {
      setItems((prev) =>
        prev.map((it) => (it.id === itemId ? { ...it, inStock: !it.inStock } : it))
      );

      const res = await fetch(`/api/menu/${itemId}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({ action: "toggleStock" }),
      });
      if (!res.ok) await fetchItems();
    } catch (err) {
      await fetchItems();
    }
  };

  const handleDelete = async (itemId: string) => {
    if (!orgId) return;
    if (!confirm("Are you sure you want to delete this menu item?")) return;

    try {
      const res = await fetch(`/api/menu/${itemId}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "DELETE",
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) setItems((prev) => prev.filter((it) => it.id !== itemId));
    } catch (err) {
      console.error("Delete error", err);
    }
  };

  const persistReorder = async (newOrderedItems: MenuItem[]) => {
    if (!orgId) return;
    try {
      const itemIds = newOrderedItems.map((i) => i.id);
      await fetch(`/api/menu/reorder?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({ itemIds }),
      });
    } catch (err) {
      console.error("Failed to reorder", err);
    }
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
    setDraggedItemId(id);
  };

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverItemId !== id) setDragOverItemId(id);
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedItemId || draggedItemId === targetId) {
      setDraggedItemId(null);
      setDragOverItemId(null);
      return;
    }

    const currentList = [...items];
    const sourceIdx = currentList.findIndex((i) => i.id === draggedItemId);
    const targetIdx = currentList.findIndex((i) => i.id === targetId);

    if (sourceIdx < 0 || targetIdx < 0) return;

    const [moved] = currentList.splice(sourceIdx, 1);
    currentList.splice(targetIdx, 0, moved);

    setItems(currentList);
    setDraggedItemId(null);
    setDragOverItemId(null);
    persistReorder(currentList);
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      return !q || item.nameEn.toLowerCase().includes(q) || (item.nameAm && item.nameAm.toLowerCase().includes(q));
    });
  }, [items, searchQuery]);

  const stats = useMemo(() => {
    return {
      total: items.length,
      inStock: items.filter((i) => i.inStock).length,
    };
  }, [items]);

  return (
    <>
      <Header title="Menu Pricing" subtitle="Culinary catalog" />
      <div style={{ maxWidth: 1320, margin: "0 auto", padding: "20px" }}>
        <MenuHeader
          stats={stats}
          viewMode={viewMode}
          setViewMode={setViewMode}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          openCreateModal={openCreateModal}
        />
        
        {loading ? (
          <div>Loading...</div>
        ) : (
          <MenuGrid
            items={filteredItems}
            viewMode={viewMode}
            openEditModal={openEditModal}
            handleDelete={handleDelete}
            handleToggleStock={handleToggleStock}
            handleDragStart={handleDragStart}
            handleDragOver={handleDragOver}
            handleDrop={handleDrop}
          />
        )}

        <MenuModal
          show={showModal}
          onClose={() => setShowModal(false)}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
          saving={saving}
          error={error}
          isEdit={!!editingItem}
        />
      </div>
    </>
  );
}
