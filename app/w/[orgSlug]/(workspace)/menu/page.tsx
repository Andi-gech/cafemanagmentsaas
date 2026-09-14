"use client";

import { useState, useEffect, useMemo } from "react";
import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";
import {
  Plus,
  Minus,
  Search,
  Trash2,
  Edit3,
  QrCode,
  ExternalLink,
  Leaf,
  UtensilsCrossed,
  Wine,
  Coffee,
  Scale,
  Image as ImageIcon,
  Check,
  X,
  AlertCircle,
  Copy,
  Layers,
  ChefHat,
  GripVertical,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  ListOrdered,
  Flame,
  Sparkles,
  Eye,
  CheckCircle2,
  RefreshCw,
  Palette,
  Sliders,
  Sun,
  Moon,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { MenuItemSkeletonGrid } from "@/components/skeletons";
import {
  MenuPatternId,
  MenuBackgroundConfig,
  DEFAULT_MENU_BACKGROUND,
  BG_COLOR_PRESETS,
  BG_COLOR_PRESETS_DARK,
  BG_COLOR_PRESETS_LIGHT,
  DARK_TO_LIGHT_BG_MAP,
  isColorLight,
  MENU_PATTERNS,
  PATTERN_COUNT_PRESETS,
  getMenuBackgroundStyle,
} from "@/lib/features/menu-patterns";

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
  recipe?: Array<{
    inventoryItemId: string;
    ingredientName: string;
    quantity: number;
    unit: string;
    unitCostETB?: number;
  }>;
  targetCostETB?: number;
  calculatedCostETB?: number;
  grossMarginPercent?: number;
  createdAt: string;
}

const CATEGORIES: {
  id: MenuItem["category"] | "ALL";
  key: string;
  label: string;
  labelAm: string;
  icon: typeof UtensilsCrossed;
}[] = [
  { id: "ALL", key: "allDishes", label: "All Items", labelAm: "ሁሉም ምግቦች", icon: UtensilsCrossed },
  { id: "TIBS", key: "categoryTibs", label: "Tibs & Meat", labelAm: "ጥብስ እና ሥጋ", icon: Flame },
  { id: "WOT", key: "categoryWot", label: "Wot & Stews", labelAm: "ወጥ እና ማዕድ", icon: UtensilsCrossed },
  { id: "FASTING", key: "categoryFasting", label: "Fasting", labelAm: "የጾም ማዕድ", icon: Leaf },
  { id: "BEVERAGE", key: "categoryBeverage", label: "Beverages", labelAm: "መጠጦች", icon: Wine },
  { id: "COFFEE", key: "categoryCoffee", label: "Coffee", labelAm: "የሀበሻ ቡና", icon: Coffee },
  { id: "EXTRAS", key: "categorySides", label: "Sides & Extras", labelAm: "ተጨማሪዎች", icon: Layers },
];

const PRESET_CUISINE_PHOTOS = [
  {
    name: "Special Tibs",
    nameAm: "ልዩ የበሬ ጥብስ",
    category: "TIBS" as const,
    url: "https://images.unsplash.com/photo-1544025162-d76694265947?w=600&q=80",
  },
  {
    name: "Derek Tibs",
    nameAm: "ደረቅ ጥብስ",
    category: "TIBS" as const,
    url: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&q=80",
  },
  {
    name: "Doro Wot",
    nameAm: "የዶሮ ወጥ",
    category: "WOT" as const,
    url: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80",
  },
  {
    name: "Shiro Tegabino",
    nameAm: "ሽሮ ተጋቢኖ",
    category: "FASTING" as const,
    url: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&q=80",
  },
  {
    name: "Traditional Jebena",
    nameAm: "የጀበና ቡና",
    category: "COFFEE" as const,
    url: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&q=80",
  },
  {
    name: "Macchiato",
    nameAm: "ማኪያቶ",
    category: "COFFEE" as const,
    url: "https://images.unsplash.com/photo-1534778101976-62847782c213?w=600&q=80",
  },
  {
    name: "Spris Juice",
    nameAm: "ስፕሪስ ጁስ",
    category: "BEVERAGE" as const,
    url: "https://images.unsplash.com/photo-1613478223719-2ab802602423?w=600&q=80",
  },
  {
    name: "Cold Beverage",
    nameAm: "ቀዝቃዛ መጠጥ",
    category: "BEVERAGE" as const,
    url: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=600&q=80",
  },
];

export default function MenuManagementPage() {
  const tenant = useTenant();
  const orgId = tenant?.org?.id;
  const orgSlug = tenant?.org?.slug;
  const { locale, t } = useLanguage();

  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"GRID" | "REORDER">("GRID");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [fastingFilter, setFastingFilter] = useState(false);

  // Theme & Atmosphere State
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";
  const [showAtmosphereModal, setShowAtmosphereModal] = useState(false);
  const [modalThemeMode, setModalThemeMode] = useState<"dark" | "light">("dark");
  const [menuBg, setMenuBg] = useState<MenuBackgroundConfig>(DEFAULT_MENU_BACKGROUND);
  const [savingAtmosphere, setSavingAtmosphere] = useState(false);
  const [atmosphereNotice, setAtmosphereNotice] = useState<string | null>(null);

  // Drag & drop state
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [reorderFeedback, setReorderFeedback] = useState<string | null>(null);

  // Modal / Drawer states
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [previewTab, setPreviewTab] = useState<"QR_MENU" | "POS">("QR_MENU");
  const [showQrModal, setShowQrModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState("");

  // Form inputs
  const [formData, setFormData] = useState({
    nameEn: "",
    nameAm: "",
    category: "WOT" as MenuItem["category"],
    pricingModel: "FIXED" as MenuItem["pricingModel"],
    priceETB: "",
    unitOfMeasure: "PORTION" as MenuItem["unitOfMeasure"],
    isFasting: false,
    station: "KITCHEN" as MenuItem["station"],
    inStock: true,
    descriptionEn: "",
    descriptionAm: "",
    imageUrl: "",
  });

  // Recipe Bill of Materials (BOM) State
  const [recipeIngredients, setRecipeIngredients] = useState<
    Array<{ inventoryItemId: string; ingredientName: string; quantity: number; unit: string; unitCostETB?: number }>
  >([]);
  const [targetCostInput, setTargetCostInput] = useState("");
  const [inventoryList, setInventoryList] = useState<any[]>([]);
  const [loadingInventory, setLoadingInventory] = useState(false);

  const fetchInventoryList = async () => {
    if (!orgId) return;
    try {
      setLoadingInventory(true);
      const res = await fetch(`/api/inventory/items?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const d = await res.json();
        setInventoryList(d.items || []);
      }
    } catch (err) {
      console.error("Failed to load inventory for recipes", err);
    } finally {
      setLoadingInventory(false);
    }
  };

  const liveBomCost = useMemo(() => {
    let sum = 0;
    for (const ing of recipeIngredients) {
      const inv = inventoryList.find((i) => i.id === ing.inventoryItemId);
      const cost = inv?.unitCostETB ?? (ing.unitCostETB || 0);
      sum += (Number(ing.quantity) || 0) * cost;
    }
    return Math.round(sum * 100) / 100;
  }, [recipeIngredients, inventoryList]);

  const liveEffectiveCost = useMemo(() => {
    if (recipeIngredients.length > 0) return liveBomCost;
    if (targetCostInput && !isNaN(parseFloat(targetCostInput))) return parseFloat(targetCostInput);
    const price = parseFloat(formData.priceETB) || 0;
    const ratio = formData.station === "BUTCHER" ? 0.40 : formData.station === "BAR" ? 0.28 : 0.35;
    return Math.round(price * ratio * 100) / 100;
  }, [recipeIngredients, liveBomCost, targetCostInput, formData.priceETB, formData.station]);

  const liveMarginPercent = useMemo(() => {
    const price = parseFloat(formData.priceETB) || 0;
    if (price <= 0) return 0;
    return Math.round(((price - liveEffectiveCost) / price) * 1000) / 10;
  }, [formData.priceETB, liveEffectiveCost]);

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

  // Fetch Items & Organization Customization Atmosphere
  useEffect(() => {
    fetchItems();
  }, [orgId]);

  useEffect(() => {
    if (!orgId) return;
    const targetOrgId: string = orgId;

    async function loadBranding(id: string) {
      try {
        const cached = localStorage.getItem(`cafeos_menu_bg_${id}`);
        if (cached) {
          try {
            setMenuBg(JSON.parse(cached));
          } catch {}
        }
        const res = await fetch(
          `/api/organization/customization?organizationId=${encodeURIComponent(id)}`,
          { headers: { "x-organization-id": id } }
        );
        if (res.ok) {
          const data = await res.json();
          const org = data.organization;
          if (org) {
            const config: MenuBackgroundConfig = {
              bgColor: org.menuBgColor || "#080b14",
              bgColorLight: org.menuBgColorLight || "#f8fafc",
              bgOpacity: 0,
              pattern: "NONE",
              patternCount: 0,
            };
            setMenuBg(config);
            localStorage.setItem(`cafeos_menu_bg_${id}`, JSON.stringify(config));
          }
        }
      } catch (err) {
        console.error("Failed to load atmosphere", err);
      }
    }
    loadBranding(targetOrgId);
  }, [orgId]);

  const handleSaveAtmosphere = async () => {
    if (!orgId) return;
    const targetOrgId: string = orgId;
    setSavingAtmosphere(true);
    try {
      localStorage.setItem(`cafeos_menu_bg_${targetOrgId}`, JSON.stringify(menuBg));
      const res = await fetch("/api/organization/customization", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": targetOrgId,
        },
        body: JSON.stringify({
          organizationId: targetOrgId,
          menuBgColor: menuBg.bgColor,
          menuBgColorLight: menuBg.bgColorLight,
          menuBgOpacity: 0,
          menuBgPattern: "NONE",
          menuPatternCount: 0,
        }),
      });
      if (res.ok) {
        setAtmosphereNotice(
          locale === "am"
            ? "የምናሌው ዳራ ቀለም በትክክል ተቀምጧል!"
            : "Menu background atmosphere published to QR menu!"
        );
        setTimeout(() => setAtmosphereNotice(null), 3000);
        setShowAtmosphereModal(false);
      }
    } catch (err) {
      console.error("Failed to save atmosphere", err);
    } finally {
      setSavingAtmosphere(false);
    }
  };

  const handleSeedSampleMenu = async () => {
    if (!orgId) return;
    const confirmed = window.confirm(
      locale === "am"
        ? "30 ትክክለኛ የኢትዮጵያ ምግቦችንና መጠጦችን (ጥብስ፣ ወጥ፣ የጾም ማዕድ፣ ቡና፣ ጁስ) በፎቶና ዋጋ መጫን ይፈልጋሉ?"
        : "Load 30 authentic Ethiopian culinary dishes and beverages with photos, prices, and bilingual details?"
    );
    if (!confirmed) return;

    try {
      setSeeding(true);
      const res = await fetch("/api/menu/seed", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({ clearExisting: true }),
      });
      if (res.ok) {
        await fetchItems();
        setAtmosphereNotice(
          locale === "am"
            ? "30 የናሙና ምግቦች በተሳካ ሁኔታ ተጭነዋል!"
            : "Successfully populated 30 authentic Ethiopian menu items!"
        );
        setTimeout(() => setAtmosphereNotice(null), 4000);
      } else {
        alert("Failed to seed menu items");
      }
    } catch (err) {
      console.error("Error seeding sample menu:", err);
    } finally {
      setSeeding(false);
    }
  };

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
      imageUrl: PRESET_CUISINE_PHOTOS[2].url,
    });
    setRecipeIngredients([]);
    setTargetCostInput("");
    setError("");
    fetchInventoryList();
    setShowModal(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setFormData({
      nameEn: item.nameEn,
      nameAm: item.nameAm || "",
      category: item.category,
      pricingModel: item.pricingModel,
      priceETB: String(item.priceETB),
      unitOfMeasure: item.unitOfMeasure,
      isFasting: item.isFasting,
      station: item.station,
      inStock: item.inStock !== false,
      descriptionEn: item.descriptionEn || "",
      descriptionAm: item.descriptionAm || "",
      imageUrl: item.imageUrl || "",
    });
    setRecipeIngredients(Array.isArray(item.recipe) ? [...item.recipe] : []);
    setTargetCostInput(item.targetCostETB !== undefined && item.targetCostETB !== null ? String(item.targetCostETB) : "");
    setError("");
    fetchInventoryList();
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    setError("");

    if (!formData.nameEn.trim()) {
      setError(locale === "am" ? "የምግቡ የእንግሊዝኛ ስም ያስፈልጋል" : "Item name in English is required.");
      return;
    }
    const price = parseFloat(formData.priceETB);
    if (isNaN(price) || price < 0) {
      setError(locale === "am" ? "ትክክለኛ የኢትዮጵያ ብር ዋጋ ያስገቡ" : "Please enter a valid price in ETB.");
      return;
    }

    try {
      setSaving(true);
      const parsedTargetCost = targetCostInput && !isNaN(parseFloat(targetCostInput)) ? parseFloat(targetCostInput) : undefined;
      const payload = {
        ...formData,
        priceETB: price,
        recipe: recipeIngredients,
        targetCostETB: parsedTargetCost,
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
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || "Failed to update item");
        }
      } else {
        const res = await fetch(`/api/menu?organizationId=${encodeURIComponent(orgId)}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || "Failed to create item");
        }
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

      if (!res.ok) {
        await fetchItems();
      }
    } catch (err) {
      console.error("Stock toggle error", err);
      await fetchItems();
    }
  };

  const handleDelete = async (itemId: string) => {
    if (!orgId) return;
    const confirmMsg =
      locale === "am"
        ? "እርግጠኛ ነዎት ይህን ምግብ ከምናሌ መሰረዝ ይፈልጋሉ?"
        : "Are you sure you want to delete this menu item?";
    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch(`/api/menu/${itemId}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "DELETE",
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        setItems((prev) => prev.filter((it) => it.id !== itemId));
      }
    } catch (err) {
      console.error("Delete error", err);
    }
  };

  // Reordering Logic
  const persistReorder = async (newOrderedItems: MenuItem[]) => {
    if (!orgId) return;
    setReordering(true);
    try {
      const itemIds = newOrderedItems.map((i) => i.id);
      const res = await fetch(`/api/menu/reorder?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({ itemIds }),
      });
      if (res.ok) {
        setReorderFeedback(
          locale === "am" ? "የምግቦች ቅደም ተከተል ተስተካክሏል!" : "Menu display order updated successfully!"
        );
        setTimeout(() => setReorderFeedback(null), 2400);
      }
    } catch (err) {
      console.error("Failed to reorder", err);
    } finally {
      setReordering(false);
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
    if (dragOverItemId !== id) {
      setDragOverItemId(id);
    }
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

  const handleMoveIndex = (index: number, direction: "UP" | "DOWN") => {
    const targetIndex = direction === "UP" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const currentList = [...items];
    const [moved] = currentList.splice(index, 1);
    currentList.splice(targetIndex, 0, moved);

    setItems(currentList);
    persistReorder(currentList);
  };

  const publicMenuUrl =
    typeof window !== "undefined" && orgSlug
      ? `${window.location.origin}/menu/${orgSlug}`
      : `/menu/${orgSlug}`;

  const copyQrUrl = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(publicMenuUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCategory = selectedCategory === "ALL" || item.category === selectedCategory;
      const matchesFasting = !fastingFilter || item.isFasting;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.nameEn.toLowerCase().includes(q) ||
        (item.nameAm && item.nameAm.toLowerCase().includes(q)) ||
        (item.descriptionEn && item.descriptionEn.toLowerCase().includes(q));

      return matchesCategory && matchesFasting && matchesSearch;
    });
  }, [items, selectedCategory, fastingFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = items.length;
    const inStock = items.filter((i) => i.inStock).length;
    const fasting = items.filter((i) => i.isFasting).length;
    return { total, inStock, fasting };
  }, [items]);

  // Compute ambient background style based on selected configuration and light mode
  const ambientStyle = useMemo(() => {
    return getMenuBackgroundStyle({
      ...menuBg,
      isLightMode: isLight,
    });
  }, [menuBg, isLight]);

  return (
    <>
      <Header title={t("menuPricing")} subtitle={t("menuSubtitle")} />

      <div
        style={{
          minHeight: "calc(100vh - 64px)",
          ...ambientStyle,
        }}
        className="menu-workspace-wrapper"
      >
        <div style={{ maxWidth: 1320, margin: "0 auto" }}>
          {/* Executive Workspace Command Header */}
          <div className="menu-command-header">
            {/* Left: Section Identity & Live KPI Badges */}
            <div className="menu-command-brand">
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: "var(--radius-lg)",
                  background: "linear-gradient(135deg, var(--accent-glow) 0%, var(--accent-subtle) 100%)",
                  border: "1.5px solid var(--accent-glow)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--accent)",
                  flexShrink: 0,
                  boxShadow: "var(--shadow-accent)",
                  overflow: "hidden",
                }}
              >
                {tenant?.org?.logo ? (
                  <img
                    src={tenant.org.logo}
                    alt={tenant.org.name || "Menu"}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <UtensilsCrossed size={30} />
                )}
              </div>

              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
                    {t("menuPricing")}
                  </h1>

                  {/* Live Status Indicators */}
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: "var(--radius-full)",
                        background: "var(--bg-elevated)",
                        border: "1px solid var(--border)",
                        color: "var(--text-secondary)",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {stats.total} {locale === "am" ? "ምግቦች" : "Dishes"}
                    </span>

                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: "var(--radius-full)",
                        background: "rgba(34, 197, 94, 0.12)",
                        border: "1px solid rgba(34, 197, 94, 0.3)",
                        color: "var(--success)",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {stats.inStock} {locale === "am" ? "ክምችት" : "In Stock"}
                    </span>
                  </div>
                </div>

                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3 }}>
                  {locale === "am"
                    ? "የካፌ እና ሬስቶራንት ምግቦች ካታሎግ፣ የዋጋ ማስተካከያ እና የዳራ ድባብ አስተዳደር"
                    : "Culinary catalog, price management, background atmosphere & real-time drag reordering"}
                </div>
              </div>
            </div>

            {/* Right: Operational Toolset & Action Controls */}
            <div className="menu-command-actions">
              {/* View Switcher Segmented Control */}
              <div
                className="menu-view-switcher"
                style={{
                  display: "flex",
                  background: "var(--bg-elevated)",
                  padding: 3,
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setViewMode("GRID")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: "none",
                    background: viewMode === "GRID" ? "var(--accent)" : "transparent",
                    color: viewMode === "GRID" ? "#ffffff" : "var(--text-secondary)",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "var(--transition)",
                  }}
                >
                  <LayoutGrid size={14} />
                  <span>{locale === "am" ? "የካርድ እይታ" : "Showcase Grid"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("REORDER")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: "none",
                    background: viewMode === "REORDER" ? "var(--accent)" : "transparent",
                    color: viewMode === "REORDER" ? "#ffffff" : "var(--text-secondary)",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "var(--transition)",
                  }}
                >
                  <GripVertical size={14} />
                  <span>{locale === "am" ? "ጎትተው ያስተካክሉ" : "Drag & Reorder"}</span>
                </button>
              </div>

              {/* Background Atmosphere Customizer Trigger */}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setModalThemeMode(isLight ? "light" : "dark");
                  setShowAtmosphereModal(true);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  border: "1.5px solid var(--accent)",
                  background: "var(--accent-subtle)",
                  color: "var(--accent)",
                  fontWeight: 600,
                }}
                title="Customize background color and light/dark mode"
              >
                <span
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: "50%",
                    background: isLight
                      ? (menuBg.bgColorLight || DARK_TO_LIGHT_BG_MAP[menuBg.bgColor.toLowerCase()] || "#f8fafc")
                      : menuBg.bgColor,
                    border: "1.5px solid rgba(255, 255, 255, 0.5)",
                    display: "inline-block",
                    flexShrink: 0,
                  }}
                />
                <Palette size={14} style={{ color: "var(--accent)" }} />
                <span>{locale === "am" ? "የዳራ ድባብ" : "Menu Atmosphere"}</span>
              </button>

              <a
                href={publicMenuUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
                style={{ display: "flex", alignItems: "center", gap: 6, textDecoration: "none" }}
              >
                <ExternalLink size={14} />
                <span>{t("previewQrMenu")}</span>
              </a>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={setShowQrModal ? () => setShowQrModal(true) : undefined}
                style={{ display: "flex", alignItems: "center", gap: 6 }}
              >
                <QrCode size={14} />
                <span>{t("generateQR")}</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleSeedSampleMenu}
                disabled={seeding}
                style={{ display: "flex", alignItems: "center", gap: 6 }}
                title={locale === "am" ? "30 የኢትዮጵያ ምግቦችንና መጠጦችን ጫን" : "Populate with 30 authentic dishes & drinks"}
              >
                {seeding ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} style={{ color: "var(--accent)" }} />
                )}
                <span>
                  {seeding
                    ? locale === "am"
                      ? "በመጫን ላይ..."
                      : "Seeding..."
                    : locale === "am"
                    ? "30 ናሙናዎች"
                    : "Seed 30 Dishes"}
                </span>
              </button>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openCreateModal}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  boxShadow: "var(--shadow-accent)",
                  fontWeight: 700,
                }}
              >
                <Plus size={16} />
                <span>{t("addMenuItem")}</span>
              </button>
            </div>
          </div>

          {/* Atmosphere Published Toast */}
          {atmosphereNotice && (
            <div
              style={{
                padding: "10px 16px",
                background: "var(--success-subtle)",
                border: "1px solid var(--success)",
                borderRadius: "var(--radius-md)",
                color: "var(--success)",
                fontSize: 13,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 16,
              }}
            >
              <CheckCircle2 size={16} />
              <span>{atmosphereNotice}</span>
            </div>
          )}

          {/* Reorder Notification Toast */}
          {reorderFeedback && (
            <div
              style={{
                padding: "10px 16px",
                background: "var(--success-subtle)",
                border: "1px solid var(--success)",
                borderRadius: "var(--radius-md)",
                color: "var(--success)",
                fontSize: 13,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 16,
              }}
            >
              <CheckCircle2 size={16} />
              <span>{reorderFeedback}</span>
            </div>
          )}

          {/* Reorder Mode Guidance Banner */}
          {viewMode === "REORDER" && (
            <div
              style={{
                padding: "12px 18px",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-md)",
                fontSize: 13,
                color: "var(--text-secondary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <GripVertical size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
                <div>
                  <strong style={{ color: "var(--text-primary)" }}>
                    {locale === "am" ? "የቅደም ተከተል ማስተካከያ ሁነታ" : "Drag & Drop Organizer Active:"}
                  </strong>{" "}
                  <span>
                    {locale === "am"
                      ? "ምግቦችን ወደ ላይ ወይም ወደ ታች በመጎተት ቅደም ተከተላቸውን ይቀይሩ። አዲሱ ቅደም ተከተል በቀጥታ በQR ምናሌ እና በPOS ላይ ይንጸባረቃል።"
                      : "Grab any row's handle to drag items up or down, or use the quick arrow buttons. Changes persist to customer QR menus and POS terminals instantly."}
                  </span>
                </div>
              </div>
              {reordering && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--accent)" }}>
                  <RefreshCw size={13} className="animate-spin" />
                  <span>Saving...</span>
                </div>
              )}
            </div>
          )}

          {/* Stats Row */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: 12,
              marginBottom: 20,
            }}
          >
            <div className="card" style={{ padding: "14px 18px", background: "var(--bg-card)" }}>
              <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500, marginBottom: 4 }}>
                {locale === "am" ? "ጠቅላላ ምግቦች" : "Total Dishes"}
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                {stats.total}
              </div>
            </div>
            <div className="card" style={{ padding: "14px 18px", background: "var(--bg-card)" }}>
              <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500, marginBottom: 4 }}>
                {locale === "am" ? "ክምችት ውስጥ ያሉ" : "Active in Stock"}
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: "var(--success)", fontVariantNumeric: "tabular-nums" }}>
                {stats.inStock}
              </div>
            </div>
            <div className="card" style={{ padding: "14px 18px", background: "var(--bg-card)" }}>
              <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500, marginBottom: 4 }}>
                {locale === "am" ? "የጾም ምግቦች" : "Fasting / Vegan Dishes"}
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: "var(--purple)", fontVariantNumeric: "tabular-nums" }}>
                {stats.fasting}
              </div>
            </div>
          </div>

          {/* Toolbar: Search & Category Pills */}
          <div
            className="card"
            style={{
              padding: "16px",
              marginBottom: 20,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              background: "var(--bg-card)",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <div style={{ position: "relative", flex: "1 1 280px" }}>
                <Search
                  size={16}
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-muted)",
                  }}
                />
                <input
                  type="text"
                  className="form-input"
                  placeholder={t("searchItems")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ paddingLeft: 36, height: 38 }}
                />
              </div>

              <button
                type="button"
                onClick={() => setFastingFilter(!fastingFilter)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 14px",
                  borderRadius: "var(--radius-md)",
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: "pointer",
                  border: fastingFilter ? "1px solid var(--accent)" : "1px solid var(--border)",
                  background: fastingFilter ? "var(--accent-subtle)" : "var(--bg-surface)",
                  color: fastingFilter ? "var(--accent)" : "var(--text-secondary)",
                  transition: "var(--transition)",
                }}
              >
                <Leaf size={14} />
                <span>{t("yeTsomOnly")}</span>
              </button>
            </div>

            {/* Category Filter Pills */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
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
                    <Icon size={13} style={{ color: active ? "var(--accent)" : "var(--text-muted)" }} />
                    <span>{locale === "am" ? cat.labelAm : cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Content View: Loading, Empty, Showcase Grid, or Drag Organizer */}
          {loading ? (
            <MenuItemSkeletonGrid count={6} />
          ) : filteredItems.length === 0 ? (
            /* Empty State */
            <div
              className="card"
              style={{
                padding: "64px 24px",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: "var(--bg-card)",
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
                <UtensilsCrossed size={24} />
              </div>
              <h3 style={{ fontSize: 17, fontWeight: 600, margin: "0 0 6px" }}>{t("noDishesFound")}</h3>
              <p style={{ color: "var(--text-secondary)", fontSize: 13.5, maxWidth: 360, margin: "0 0 20px" }}>
                {searchQuery || selectedCategory !== "ALL" || fastingFilter
                  ? locale === "am"
                    ? "ከተመረጡት ማጣሪያዎች ጋር የሚዛመድ ምግብ የለም።"
                    : "No items match your active filters. Try clearing search or filters."
                  : locale === "am"
                  ? "የእርስዎ ምናሌ እስካሁን ባዶ ነው። የመጀመሪያዎን ምግብ በፎቶ፣ ዋጋ እና መግለጫ ያክሉ።"
                  : "Your menu is currently empty. Add your first dish with image, pricing, and description."}
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
                  <Plus size={15} style={{ marginRight: 6 }} />
                  {t("addMenuItem")}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleSeedSampleMenu}
                  disabled={seeding}
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  {seeding ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    <Sparkles size={14} style={{ color: "var(--accent)" }} />
                  )}
                  <span>
                    {seeding
                      ? locale === "am"
                        ? "በመጫን ላይ..."
                        : "Seeding..."
                      : locale === "am"
                      ? "30 የናሙና ምግቦችን ጫን"
                      : "Seed 30 Sample Dishes"}
                  </span>
                </button>
              </div>
            </div>
          ) : viewMode === "REORDER" ? (
            /* ============================================================ */
            /* VIEW 1: DRAG & DROP ORGANIZER TABLE                          */
            /* ============================================================ */
            <div
              className="card"
              style={{
                padding: 0,
                overflow: "hidden",
                border: "1px solid var(--border)",
                background: "var(--bg-card)",
              }}
            >
              <div
                style={{
                  padding: "12px 18px",
                  background: "var(--bg-elevated)",
                  borderBottom: "1px solid var(--border)",
                  display: "grid",
                  gridTemplateColumns: "50px 70px 1fr 140px 110px 110px 150px",
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  alignItems: "center",
                }}
              >
                <span>{locale === "am" ? "ያዙ" : "Drag"}</span>
                <span>{locale === "am" ? "ተራ" : "Order"}</span>
                <span>{locale === "am" ? "የምግብ ስም" : "Dish Title"}</span>
                <span>{locale === "am" ? "ምድብ" : "Category"}</span>
                <span>{locale === "am" ? "ክፍል" : "Station"}</span>
                <span style={{ textAlign: "right" }}>{locale === "am" ? "ዋጋ (ብር)" : "Price (ETB)"}</span>
                <span style={{ textAlign: "right" }}>{locale === "am" ? "ተግባራት" : "Actions"}</span>
              </div>

              <div style={{ display: "flex", flexDirection: "column" }}>
                {filteredItems.map((item, index) => {
                  const isDragging = draggedItemId === item.id;
                  const isOver = dragOverItemId === item.id;

                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item.id)}
                      onDragOver={(e) => handleDragOver(e, item.id)}
                      onDrop={(e) => handleDrop(e, item.id)}
                      onDragEnd={() => {
                        setDraggedItemId(null);
                        setDragOverItemId(null);
                      }}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "50px 70px 1fr 140px 110px 110px 150px",
                        padding: "12px 18px",
                        alignItems: "center",
                        borderBottom: "1px solid var(--border-subtle)",
                        background: isOver
                          ? "var(--accent-subtle)"
                          : isDragging
                          ? "var(--bg-card-hover)"
                          : "transparent",
                        opacity: isDragging ? 0.45 : item.inStock ? 1 : 0.6,
                        borderTop: isOver ? "2px solid var(--accent)" : "none",
                        transition: "background 0.15s ease",
                        cursor: "grab",
                      }}
                    >
                      {/* Drag Handle */}
                      <div style={{ display: "flex", alignItems: "center", color: "var(--text-muted)" }}>
                        <GripVertical size={18} style={{ cursor: "grab" }} />
                      </div>

                      {/* Order Index Pill */}
                      <div>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: "var(--radius-sm)",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border)",
                            color: "var(--text-secondary)",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          #{index + 1}
                        </span>
                      </div>

                      {/* Dish Info & Thumbnail */}
                      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                        <div
                          style={{
                            width: 58,
                            height: 58,
                            borderRadius: "var(--radius-md)",
                            overflow: "hidden",
                            background: "var(--bg-elevated)",
                            flexShrink: 0,
                            border: "1px solid var(--border)",
                            boxShadow: "var(--shadow-sm)",
                          }}
                        >
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.nameEn}
                              style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = "none";
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "var(--text-muted)",
                              }}
                            >
                              <UtensilsCrossed size={22} />
                            </div>
                          )}
                        </div>

                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>
                            {item.nameEn}
                          </div>
                          {item.nameAm && (
                            <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>
                              {item.nameAm}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Category */}
                      <div>
                        <span
                          className="badge"
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {item.category}
                        </span>
                      </div>

                      {/* Kitchen Station */}
                      <div>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: "2px 8px",
                            borderRadius: "var(--radius-sm)",
                            background:
                              item.station === "BAR"
                                ? "rgba(139, 92, 246, 0.1)"
                                : item.station === "BUTCHER"
                                ? "rgba(239, 68, 68, 0.1)"
                                : "var(--accent-subtle)",
                            color:
                              item.station === "BAR"
                                ? "var(--purple)"
                                : item.station === "BUTCHER"
                                ? "var(--danger)"
                                : "var(--accent)",
                          }}
                        >
                          {item.station}
                        </span>
                      </div>

                      {/* Price */}
                      <div style={{ textAlign: "right" }}>
                        <span
                          style={{
                            fontSize: 14,
                            fontWeight: 700,
                            color: "var(--accent)",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {item.priceETB.toLocaleString()} ETB
                        </span>
                        <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                          {item.pricingModel === "BY_WEIGHT" ? "/ KG" : "/ Portion"}
                        </div>
                      </div>

                      {/* Micro Reorder Arrows & Edit Actions */}
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveIndex(index, "UP")}
                          className="btn btn-ghost btn-sm"
                          title="Move Up"
                          style={{ padding: 5, opacity: index === 0 ? 0.3 : 1 }}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={index === items.length - 1}
                          onClick={() => handleMoveIndex(index, "DOWN")}
                          className="btn btn-ghost btn-sm"
                          title="Move Down"
                          style={{ padding: 5, opacity: index === items.length - 1 ? 0.3 : 1 }}
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: 5, color: "var(--text-secondary)" }}
                          onClick={() => openEditModal(item)}
                          title={t("edit")}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: 5, color: "var(--danger)" }}
                          onClick={() => handleDelete(item.id)}
                          title={t("delete")}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ============================================================ */
            /* VIEW 2: VISUAL SHOWCASE GRID                                */
            /* ============================================================ */
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))",
                gap: 18,
              }}
            >
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="card"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    overflow: "hidden",
                    transition: "var(--transition)",
                    opacity: item.inStock ? 1 : 0.65,
                    border: "1px solid var(--border)",
                    background: "var(--bg-card)",
                  }}
                >
                  {/* Visual Header Image */}
                  <div
                    style={{
                      position: "relative",
                      width: "100%",
                      height: 230,
                      background: "var(--bg-elevated)",
                      overflow: "hidden",
                      borderBottom: "1px solid var(--border-subtle)",
                    }}
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.nameEn}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          transition: "transform 0.3s ease",
                        }}
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = "none";
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "var(--text-muted)",
                          background: "linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-elevated) 100%)",
                        }}
                      >
                        <UtensilsCrossed size={40} opacity={0.3} />
                      </div>
                    )}

                    {/* Gradient vignette for professional culinary presentation */}
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: "linear-gradient(180deg, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.65) 100%)",
                        pointerEvents: "none",
                      }}
                    />

                    {/* Overlaid Badges */}
                    <div
                      style={{
                        position: "absolute",
                        top: 12,
                        left: 12,
                        display: "flex",
                        gap: 6,
                        zIndex: 2,
                      }}
                    >
                      <span
                        className="badge"
                        style={{
                          background: "rgba(8, 11, 20, 0.88)",
                          backdropFilter: "blur(6px)",
                          fontSize: 11,
                          border: "1px solid rgba(255,255,255,0.15)",
                          color: "#ffffff",
                          fontWeight: 600,
                        }}
                      >
                        {item.category}
                      </span>
                      {item.isFasting && (
                        <span
                          className="badge"
                          style={{
                            background: "rgba(139, 92, 246, 0.92)",
                            color: "#fff",
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 10.5,
                            fontWeight: 600,
                          }}
                        >
                          <Leaf size={11} />
                          {t("categoryFasting")}
                        </span>
                      )}
                      {item.grossMarginPercent !== undefined && (
                        <span
                          className="badge"
                          style={{
                            background:
                              item.grossMarginPercent >= 60
                                ? "rgba(16, 185, 129, 0.92)"
                                : item.grossMarginPercent >= 40
                                ? "rgba(245, 158, 11, 0.92)"
                                : "rgba(239, 68, 68, 0.92)",
                            color: "#fff",
                            fontSize: 10.5,
                            fontWeight: 700,
                          }}
                          title={`Cost: ${item.calculatedCostETB} ETB`}
                        >
                          {item.grossMarginPercent}% margin
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        position: "absolute",
                        top: 12,
                        right: 12,
                        zIndex: 2,
                      }}
                    >
                      <span
                        className="badge"
                        style={{
                          background: item.inStock ? "rgba(34, 197, 94, 0.92)" : "rgba(239, 68, 68, 0.92)",
                          color: "#fff",
                          fontSize: 10.5,
                          fontWeight: 700,
                        }}
                      >
                        {item.inStock ? t("itemAvailable") : t("itemUnavailable")}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: 8,
                        marginBottom: 6,
                      }}
                    >
                      <div>
                        <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
                          {locale === "am" && item.nameAm ? item.nameAm : item.nameEn}
                        </h3>
                        {locale === "am" ? (
                          <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>
                            {item.nameEn}
                          </div>
                        ) : item.nameAm ? (
                          <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>
                            {item.nameAm}
                          </div>
                        ) : null}
                      </div>

                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <div
                          style={{
                            fontSize: 17,
                            fontWeight: 800,
                            color: "var(--accent)",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {item.priceETB.toLocaleString()} ETB
                        </div>
                        <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                          {item.pricingModel === "BY_WEIGHT" ? `/ ${t("kilogram")}` : `/ ${t("portion")}`}
                        </div>
                      </div>
                    </div>

                    {(locale === "am" && item.descriptionAm ? item.descriptionAm : item.descriptionEn) && (
                      <p
                        style={{
                          fontSize: 12.5,
                          color: "var(--text-secondary)",
                          margin: "6px 0 0",
                          lineHeight: 1.45,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {locale === "am" && item.descriptionAm ? item.descriptionAm : item.descriptionEn}
                      </p>
                    )}

                    {/* Card Bottom Meta & Actions */}
                    <div
                      style={{
                        marginTop: "auto",
                        paddingTop: 14,
                        borderTop: "1px solid var(--border-subtle)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleStock(item.id)}
                        style={{
                          background: "transparent",
                          border: "none",
                          fontSize: 12,
                          color: item.inStock ? "var(--warning)" : "var(--success)",
                          cursor: "pointer",
                          fontWeight: 600,
                          padding: 0,
                        }}
                      >
                        {item.inStock
                          ? locale === "am"
                            ? "አልቋል በል (86)"
                            : "Mark Out of Stock"
                          : locale === "am"
                          ? "አለ በል"
                          : "Mark In Stock"}
                      </button>

                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: "5px 10px", fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}
                          onClick={() => openEditModal(item)}
                        >
                          <Edit3 size={13} />
                          <span>{t("edit")}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: 6, color: "var(--danger)" }}
                          onClick={() => handleDelete(item.id)}
                          title={t("delete")}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/* ATMOSPHERE, COLOR & PATTERN CUSTOMIZER MODAL                 */}
        {/* ============================================================ */}
        {showAtmosphereModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.8)",
              backdropFilter: "blur(6px)",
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
                maxWidth: 720,
                maxHeight: "90vh",
                overflowY: "auto",
                padding: 0,
                boxShadow: "var(--shadow-lg)",
                border: "1px solid var(--border)",
                background: "var(--bg-base)",
              }}
            >
              {/* Top Header */}
              <div
                style={{
                  padding: "18px 24px",
                  background: "var(--bg-card)",
                  borderBottom: "1px solid var(--border)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: "var(--radius-sm)",
                      background: "var(--accent-subtle)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "var(--accent)",
                    }}
                  >
                    <Palette size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                      {locale === "am" ? "የምናሌ ዳራ ድባብ" : "Menu Atmosphere & Background"}
                    </h3>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {locale === "am"
                        ? "ለብርሃን እና ጨለማ ሁነታ የምናሌውን የዳራ ቀለም ይምረጡ"
                        : "Select background base colors for Light and Dark modes"}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAtmosphereModal(false)}
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-sm)",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    padding: 6,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Atmosphere Form Controls */}
              <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: 22 }}>
                {/* 1. Background Base Color (Dark Mode & Light Mode) */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                      <span>1. {locale === "am" ? "የዳራ መነሻ ቀለም (Dark & Light Mode)" : "Background Base Color"}</span>
                      <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: "var(--radius-full)", background: "var(--bg-elevated)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                        {modalThemeMode === "light"
                          ? (menuBg.bgColorLight || DARK_TO_LIGHT_BG_MAP[menuBg.bgColor.toLowerCase()] || "#f8fafc")
                          : menuBg.bgColor}
                      </span>
                    </div>

                    {/* Mode Preview Switcher: Dark vs Light */}
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => setModalThemeMode("dark")}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "5px 12px",
                          borderRadius: "var(--radius-full)",
                          fontSize: 11.5,
                          fontWeight: modalThemeMode === "dark" ? 700 : 500,
                          background: modalThemeMode === "dark" ? "#1e293b" : "var(--bg-elevated)",
                          color: modalThemeMode === "dark" ? "#ffffff" : "var(--text-secondary)",
                          border: modalThemeMode === "dark" ? "1.5px solid #3b82f6" : "1px solid var(--border)",
                          cursor: "pointer",
                          transition: "var(--transition)",
                        }}
                      >
                        <Moon size={13} style={{ color: "#38bdf8" }} />
                        <span>{locale === "am" ? "የጨለማ ሁነታ (Dark)" : "Dark Mode"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setModalThemeMode("light")}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "5px 12px",
                          borderRadius: "var(--radius-full)",
                          fontSize: 11.5,
                          fontWeight: modalThemeMode === "light" ? 700 : 500,
                          background: modalThemeMode === "light" ? "#f1f5f9" : "var(--bg-elevated)",
                          color: modalThemeMode === "light" ? "#0f172a" : "var(--text-secondary)",
                          border: modalThemeMode === "light" ? "1.5px solid #f59e0b" : "1px solid var(--border)",
                          cursor: "pointer",
                          transition: "var(--transition)",
                        }}
                      >
                        <Sun size={13} style={{ color: "#f59e0b" }} />
                        <span>{locale === "am" ? "የብርሃን ሁነታ (Light)" : "Light Mode"}</span>
                      </button>
                    </div>
                  </div>

                  <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 10 }}>
                    {modalThemeMode === "light"
                      ? (locale === "am"
                          ? "በብርሃን ሁነታ (Light Mode) ጊዜ ምናሌው በዚህ ቀለም ይለወጣል"
                          : "Configure the background color for Light Mode.")
                      : (locale === "am"
                          ? "በጨለማ ሁነታ (Dark Mode) ጊዜ የሚታየው መነሻ ቀለም"
                          : "Configure the base background color for Dark Mode.")}
                  </div>

                  {/* Mode-Specific Color Presets */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10 }}>
                    {(modalThemeMode === "light" ? BG_COLOR_PRESETS_LIGHT : BG_COLOR_PRESETS_DARK).map((preset) => {
                      const currentVal = modalThemeMode === "light"
                        ? (menuBg.bgColorLight || DARK_TO_LIGHT_BG_MAP[menuBg.bgColor.toLowerCase()] || "#f8fafc")
                        : menuBg.bgColor;
                      const isSelected = currentVal.toLowerCase() === preset.hex.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            if (modalThemeMode === "light") {
                              setMenuBg({ ...menuBg, bgColorLight: preset.hex });
                            } else {
                              setMenuBg({ ...menuBg, bgColor: preset.hex });
                            }
                          }}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "8px 10px",
                            borderRadius: "var(--radius-md)",
                            border: isSelected ? "2px solid var(--accent)" : `1px solid ${preset.border}`,
                            background: "var(--bg-card)",
                            color: isSelected ? "var(--accent)" : "var(--text-secondary)",
                            cursor: "pointer",
                            fontSize: 12,
                            fontWeight: 600,
                            textAlign: "left",
                            transition: "var(--transition)",
                          }}
                        >
                          <span
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: "50%",
                              background: preset.hex,
                              border: "1px solid rgba(128,128,128,0.3)",
                              display: "inline-block",
                              flexShrink: 0,
                            }}
                          />
                          <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {locale === "am" ? preset.labelAm : preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Hex Color Picker */}
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12 }}>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {locale === "am"
                        ? (modalThemeMode === "light" ? "የብርሃን ሁነታ የግል ቀለም (HEX):" : "የጨለማ ሁነታ የግል ቀለም (HEX):")
                        : (modalThemeMode === "light" ? "Custom Light Color:" : "Custom Dark Color:")}
                    </span>
                    <input
                      type="color"
                      value={
                        modalThemeMode === "light"
                          ? (menuBg.bgColorLight || DARK_TO_LIGHT_BG_MAP[menuBg.bgColor.toLowerCase()] || "#f8fafc")
                          : menuBg.bgColor
                      }
                      onChange={(e) => {
                        if (modalThemeMode === "light") {
                          setMenuBg({ ...menuBg, bgColorLight: e.target.value });
                        } else {
                          setMenuBg({ ...menuBg, bgColor: e.target.value });
                        }
                      }}
                      style={{
                        width: 36,
                        height: 32,
                        borderRadius: 6,
                        border: "1px solid var(--border)",
                        background: "transparent",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    />
                    <input
                      type="text"
                      value={
                        modalThemeMode === "light"
                          ? (menuBg.bgColorLight || DARK_TO_LIGHT_BG_MAP[menuBg.bgColor.toLowerCase()] || "#f8fafc")
                          : menuBg.bgColor
                      }
                      onChange={(e) => {
                        if (modalThemeMode === "light") {
                          setMenuBg({ ...menuBg, bgColorLight: e.target.value });
                        } else {
                          setMenuBg({ ...menuBg, bgColor: e.target.value });
                        }
                      }}
                      className="form-input"
                      style={{ width: 100, height: 32, fontSize: 12, padding: "4px 8px" }}
                    />
                  </div>
                </div>

                {/* Live Real-Time Background Preview Box */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", marginBottom: 6 }}>
                    {locale === "am" ? "የቀጥታ የዳራ ቀለም ቅድመ-ዕይታ:" : "Live Background Preview:"}
                  </div>
                  <div
                    style={{
                      width: "100%",
                      height: 110,
                      borderRadius: "var(--radius-md)",
                      position: "relative",
                      overflow: "hidden",
                      border: "1px solid var(--border)",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      padding: "12px 16px",
                      ...getMenuBackgroundStyle({
                        bgColor: menuBg.bgColor,
                        bgColorLight: menuBg.bgColorLight,
                        bgOpacity: 0,
                        pattern: "NONE",
                        patternCount: 0,
                        isLightMode: modalThemeMode === "light",
                        fixed: false,
                      }),
                    }}
                  >
                    <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          color: modalThemeMode === "light" ? "#1e293b" : "var(--accent)",
                          background: modalThemeMode === "light" ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.65)",
                          padding: "3px 8px",
                          borderRadius: 4,
                          backdropFilter: "blur(4px)",
                          border: modalThemeMode === "light" ? "1px solid rgba(0,0,0,0.15)" : "1px solid rgba(255,255,255,0.1)",
                        }}
                      >
                        {modalThemeMode === "light" ? "☀️ Light Mode Preview" : "🌙 Dark Mode Preview"}
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: modalThemeMode === "light" ? "#0f172a" : "#ffffff",
                          background: modalThemeMode === "light" ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.65)",
                          padding: "3px 8px",
                          borderRadius: 4,
                          backdropFilter: "blur(4px)",
                          border: modalThemeMode === "light" ? "1px solid rgba(0,0,0,0.15)" : "1px solid rgba(255,255,255,0.1)",
                        }}
                      >
                        {modalThemeMode === "light"
                          ? (menuBg.bgColorLight || DARK_TO_LIGHT_BG_MAP[menuBg.bgColor.toLowerCase()] || "#f8fafc")
                          : menuBg.bgColor}
                      </span>
                    </div>

                    <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: 10 }}>
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: "var(--radius-sm)",
                          background: modalThemeMode === "light" ? "rgba(255,255,255,0.95)" : "rgba(0,0,0,0.6)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: modalThemeMode === "light" ? "1px solid rgba(0,0,0,0.15)" : "1px solid rgba(255,255,255,0.2)",
                          fontSize: 16,
                        }}
                      >
                        🥘
                      </div>
                      <div
                        style={{
                          background: modalThemeMode === "light" ? "rgba(255,255,255,0.95)" : "rgba(0,0,0,0.5)",
                          padding: "4px 8px",
                          borderRadius: 4,
                          backdropFilter: "blur(4px)",
                          border: modalThemeMode === "light" ? "1px solid rgba(0,0,0,0.12)" : "none",
                        }}
                      >
                        <div style={{ fontSize: 12, fontWeight: 700, color: modalThemeMode === "light" ? "#0f172a" : "#ffffff" }}>
                          Special Derek Tibs
                        </div>
                        <div style={{ fontSize: 10.5, color: modalThemeMode === "light" ? "#475569" : "rgba(255,255,255,0.8)" }}>
                          450.00 ETB • Kitchen Ready
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Modal Actions */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingTop: 16,
                    borderTop: "1px solid var(--border)",
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setMenuBg(DEFAULT_MENU_BACKGROUND);
                    }}
                  >
                    Reset Defaults
                  </button>

                  <div style={{ display: "flex", gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowAtmosphereModal(false)}
                    >
                      {t("cancel")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleSaveAtmosphere}
                      disabled={savingAtmosphere}
                    >
                      {savingAtmosphere ? (
                        t("loading")
                      ) : (
                        locale === "am" ? "አስቀምጥ እና በQR ምናሌ ላይ አንጸባርቅ" : "Save & Publish to QR Menu"
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* EXECUTIVE BEAUTIFUL EDIT SUITE / SLIDE-OVER DRAWER MODAL     */}
        {/* ============================================================ */}
        {showModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.8)",
              backdropFilter: "blur(6px)",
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
                maxWidth: 960,
                maxHeight: "92vh",
                overflowY: "auto",
                padding: 0,
                boxShadow: "var(--shadow-lg)",
                border: "1px solid var(--border)",
                display: "flex",
                flexDirection: "column",
                background: "var(--bg-base)",
              }}
            >
              {/* Modal Top Header */}
              <div
                style={{
                  padding: "18px 24px",
                  background: "var(--bg-card)",
                  borderBottom: "1px solid var(--border)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: "var(--radius-sm)",
                      background: "var(--accent-subtle)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "var(--accent)",
                    }}
                  >
                    {editingItem ? <Edit3 size={16} /> : <Plus size={16} />}
                  </div>
                  <div>
                    <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                      {editingItem
                        ? locale === "am"
                          ? "የምግብ መረጃ ማስተካከያ ስዊት"
                          : "Edit Menu Dish Specification"
                        : locale === "am"
                        ? "አዲስ ምግብ መፍጠሪያ ስዊት"
                        : "New Culinary Dish Entry"}
                    </h3>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {locale === "am"
                        ? "የሁለት ቋንቋ ስም፣ የፎቶ ማሳያ እና የቀጥታ ቅድመ እይታ"
                        : "Dual English & Amharic metadata, curated photography & live guest preview"}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-sm)",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    padding: 6,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              {error && (
                <div
                  style={{
                    margin: "16px 24px 0",
                    background: "var(--danger-subtle)",
                    border: "1px solid var(--danger)",
                    borderRadius: "var(--radius-md)",
                    padding: "10px 14px",
                    color: "var(--danger)",
                    fontSize: 13,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              {/* Modal Split Body: Form Inputs (Left) & Live Preview (Right) */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.15fr 0.85fr",
                  gap: 24,
                  padding: "24px",
                  overflowY: "auto",
                }}
              >
                {/* Left Form */}
                <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {/* Section 1: Names in English & Ge'ez script */}
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>
                      1. {locale === "am" ? "የምግብ ስሞች (ሁለት ቋንቋ)" : "Bilingual Identification"}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12.5, fontWeight: 600 }}>
                          {t("dishNameEn")} *
                        </label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. Special Beef Tibs"
                          value={formData.nameEn}
                          onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12.5, fontWeight: 600 }}>
                          {t("dishNameAm")} (ግዕዝ)
                        </label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="ምሳሌ፡ ልዩ የበሬ ጥብስ"
                          value={formData.nameAm}
                          onChange={(e) => setFormData({ ...formData, nameAm: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Category Selector with Icons */}
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>
                      2. {locale === "am" ? "የምግብ ምድብ ይምረጡ" : "Culinary Category"}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                      {CATEGORIES.filter((c) => c.id !== "ALL").map((cat) => {
                        const active = formData.category === cat.id;
                        const Icon = cat.icon;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                category: cat.id as MenuItem["category"],
                                pricingModel: cat.id === "TIBS" ? "BY_WEIGHT" : formData.pricingModel,
                                unitOfMeasure: cat.id === "TIBS" ? "KG" : "PORTION",
                                station:
                                  cat.id === "BEVERAGE" || cat.id === "COFFEE"
                                    ? "BAR"
                                    : cat.id === "TIBS"
                                    ? "BUTCHER"
                                    : "KITCHEN",
                              })
                            }
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              padding: "10px 12px",
                              borderRadius: "var(--radius-md)",
                              border: active ? "1.5px solid var(--accent)" : "1px solid var(--border)",
                              background: active ? "var(--accent-subtle)" : "var(--bg-card)",
                              color: active ? "var(--accent)" : "var(--text-secondary)",
                              cursor: "pointer",
                              fontSize: 12.5,
                              fontWeight: active ? 700 : 500,
                              transition: "var(--transition)",
                              textAlign: "left",
                            }}
                          >
                            <Icon size={16} />
                            <span>{locale === "am" ? cat.labelAm : cat.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section 3: Kitchen Station Routing */}
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>
                      3. {locale === "am" ? "የማዘዣ ጣቢያ ማዘዋወሪያ (KDS)" : "Kitchen Station Routing"}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                      {[
                        { id: "KITCHEN", label: "Main Kitchen", icon: ChefHat },
                        { id: "BAR", label: "Bar & Coffee", icon: Wine },
                        { id: "BUTCHER", label: "Butcher Scale", icon: Scale },
                      ].map((st) => {
                        const active = formData.station === st.id;
                        const Icon = st.icon;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setFormData({ ...formData, station: st.id as any })}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              padding: "8px 12px",
                              borderRadius: "var(--radius-md)",
                              border: active ? "1px solid var(--border-focus)" : "1px solid var(--border)",
                              background: active ? "var(--bg-card-hover)" : "var(--bg-card)",
                              color: active ? "var(--text-primary)" : "var(--text-muted)",
                              cursor: "pointer",
                              fontSize: 12,
                              fontWeight: 600,
                            }}
                          >
                            <Icon size={14} style={{ color: active ? "var(--accent)" : "var(--text-muted)" }} />
                            <span>{st.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section 4: Pricing Model & Price in ETB */}
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>
                      4. {locale === "am" ? "ዋጋ እና የሂሳብ አከፋፈል" : "Pricing Structure"}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12.5, fontWeight: 600 }}>
                          {t("pricingModel")}
                        </label>
                        <select
                          className="form-input"
                          value={formData.pricingModel}
                          onChange={(e) => {
                            const m = e.target.value as MenuItem["pricingModel"];
                            setFormData({
                              ...formData,
                              pricingModel: m,
                              unitOfMeasure: m === "BY_WEIGHT" ? "KG" : "PORTION",
                            });
                          }}
                        >
                          <option value="FIXED">{t("fixedPrice")} (Plate / Portion)</option>
                          <option value="BY_WEIGHT">{t("byWeight")} (Butcher KG)</option>
                        </select>
                      </div>

                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12.5, fontWeight: 600 }}>
                          {t("itemPrice")} (ETB) *
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          className="form-input"
                          placeholder="e.g. 350"
                          value={formData.priceETB}
                          onChange={(e) => setFormData({ ...formData, priceETB: e.target.value })}
                          required
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 5: Recipe Bill of Materials (BOM) & Food Costing */}
                  <div
                    style={{
                      background: "var(--bg-card)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      padding: "16px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                          5. {locale === "am" ? "የምግብ አዘገጃጀትና የግብዓት ወጪ (BOM)" : "Recipe Bill of Materials (BOM)"}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                          {locale === "am" ? "የስቶክ ግብዓቶችን በማዛመድ ትክክለኛውን የወጪና የትርፍ ህዳግ ያሰሉ" : "Link raw inventory to automate live food costing and prevent shrinkage"}
                        </div>
                      </div>

                      {/* Live Cost & Margin Badge */}
                      <div style={{ textAlign: "right" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-end" }}>
                          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Cost: <strong>{liveEffectiveCost.toFixed(2)} ETB</strong></span>
                          <span
                            className="badge"
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              background: liveMarginPercent >= 60 ? "rgba(16, 185, 129, 0.15)" : liveMarginPercent >= 40 ? "rgba(245, 158, 11, 0.15)" : "rgba(239, 68, 68, 0.15)",
                              color: liveMarginPercent >= 60 ? "var(--success)" : liveMarginPercent >= 40 ? "var(--warning)" : "var(--danger)",
                              border: "1px solid currentColor",
                              padding: "2px 8px",
                              borderRadius: "var(--radius-sm)",
                            }}
                          >
                            {liveMarginPercent}% margin
                          </span>
                        </div>
                        <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 2 }}>
                          {recipeIngredients.length > 0
                            ? (locale === "am" ? "የምግብ አሰራር ትክክለኛ ወጪ" : "Exact Recipe BOM")
                            : targetCostInput
                            ? (locale === "am" ? "የተገመተ መነሻ ወጪ" : "Target Manual Cost")
                            : (locale === "am" ? "የክፍል አጠቃላይ አማካይ ወጪ (~35%)" : "Station Heuristic (~35%)")}
                        </div>
                      </div>
                    </div>

                    {/* Ingredients Table */}
                    {recipeIngredients.length > 0 ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
                        {recipeIngredients.map((ing, idx) => {
                          const inv = inventoryList.find((i) => i.id === ing.inventoryItemId);
                          const unitCost = inv?.unitCostETB ?? (ing.unitCostETB || 0);
                          const lineCost = Math.round((Number(ing.quantity) || 0) * unitCost * 100) / 100;

                          return (
                            <div
                              key={idx}
                              style={{
                                display: "grid",
                                gridTemplateColumns: "1.4fr 0.8fr 70px 80px 32px",
                                gap: 8,
                                alignItems: "center",
                                background: "var(--bg-elevated)",
                                padding: "8px 10px",
                                borderRadius: "var(--radius-sm)",
                                fontSize: 12,
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              <select
                                className="form-select"
                                style={{ height: 32, fontSize: 12, padding: "2px 8px" }}
                                value={ing.inventoryItemId}
                                onChange={(e) => {
                                  const selectedId = e.target.value;
                                  const itemFound = inventoryList.find((i) => i.id === selectedId);
                                  const next = [...recipeIngredients];
                                  next[idx] = {
                                    ...next[idx],
                                    inventoryItemId: selectedId,
                                    ingredientName: itemFound?.name || "",
                                    unit: itemFound?.unit || "kg",
                                    unitCostETB: itemFound?.unitCostETB || 0,
                                  };
                                  setRecipeIngredients(next);
                                }}
                              >
                                <option value="">Select ingredient...</option>
                                {inventoryList.map((invItem) => (
                                  <option key={invItem.id} value={invItem.id}>
                                    {invItem.name} ({invItem.unit}) - {invItem.unitCostETB} ETB
                                  </option>
                                ))}
                              </select>

                              <input
                                type="number"
                                step="any"
                                min="0"
                                placeholder="Qty"
                                className="form-input"
                                style={{ height: 32, fontSize: 12, padding: "2px 8px" }}
                                value={ing.quantity || ""}
                                onChange={(e) => {
                                  const next = [...recipeIngredients];
                                  next[idx] = {
                                    ...next[idx],
                                    quantity: parseFloat(e.target.value) || 0,
                                  };
                                  setRecipeIngredients(next);
                                }}
                              />

                              <span style={{ color: "var(--text-muted)", fontSize: 11 }}>{ing.unit || "unit"}</span>
                              <span style={{ fontWeight: 600, textAlign: "right" }}>{lineCost.toFixed(2)} ETB</span>

                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: 4, color: "var(--danger)" }}
                                onClick={() => {
                                  setRecipeIngredients(recipeIngredients.filter((_, i) => i !== idx));
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div
                        style={{
                          padding: "12px",
                          borderRadius: "var(--radius-sm)",
                          background: "var(--bg-elevated)",
                          fontSize: 12,
                          color: "var(--text-muted)",
                          textAlign: "center",
                          marginBottom: 10,
                          border: "1px dashed var(--border)",
                        }}
                      >
                        {locale === "am"
                          ? "ምንም ግብዓት አልተጨመረም። አዲስ ግብዓት ለመመደብ ከታች 'ግብዓት ጨምር' የሚለውን ይጫኑ።"
                          : "No ingredients mapped yet. Station benchmark heuristic is active."}
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: 11.5, display: "flex", alignItems: "center", gap: 6 }}
                        onClick={() => {
                          const firstInv = inventoryList[0];
                          setRecipeIngredients([
                            ...recipeIngredients,
                            {
                              inventoryItemId: firstInv?.id || "",
                              ingredientName: firstInv?.name || "",
                              quantity: 1,
                              unit: firstInv?.unit || "kg",
                              unitCostETB: firstInv?.unitCostETB || 0,
                            },
                          ]);
                        }}
                      >
                        <Plus size={13} />
                        <span>{t("addIngredient") || "Add Ingredient"}</span>
                      </button>

                      {/* Manual Target Cost Override */}
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                          {locale === "am" ? "ወይም የተገመተ መነሻ ወጪ (ETB):" : "Or Target Cost (ETB):"}
                        </span>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="Manual Cost"
                          className="form-input"
                          style={{ width: 100, height: 30, fontSize: 11.5, padding: "2px 8px" }}
                          value={targetCostInput}
                          onChange={(e) => setTargetCostInput(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 6: Dietary Fasting & In-Stock Toggles */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 14px",
                        background: "var(--bg-card)",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <Leaf size={16} style={{ color: "var(--purple)" }} />
                        <span style={{ fontSize: 12.5, fontWeight: 600 }}>{t("fastingMode")} (Ye-Tsom)</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={formData.isFasting}
                        onChange={(e) => setFormData({ ...formData, isFasting: e.target.checked })}
                        style={{ width: 17, height: 17, cursor: "pointer", accentColor: "var(--purple)" }}
                      />
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 14px",
                        background: "var(--bg-card)",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <CheckCircle2 size={16} style={{ color: "var(--success)" }} />
                        <span style={{ fontSize: 12.5, fontWeight: 600 }}>In Stock (Available)</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={formData.inStock}
                        onChange={(e) => setFormData({ ...formData, inStock: e.target.checked })}
                        style={{ width: 17, height: 17, cursor: "pointer", accentColor: "var(--success)" }}
                      />
                    </div>
                  </div>

                  {/* Section 6: Photography Presets & Custom URL */}
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>
                      5. {locale === "am" ? "የምግብ ፎቶ ምርጫዎች (1-ክሊክ)" : "Cuisine Photography Presets"}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 10 }}>
                      {PRESET_CUISINE_PHOTOS.map((preset) => {
                        const isChosen = formData.imageUrl === preset.url;
                        return (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => setFormData({ ...formData, imageUrl: preset.url })}
                            style={{
                              padding: 4,
                              borderRadius: "var(--radius-sm)",
                              border: isChosen ? "2px solid var(--accent)" : "1px solid var(--border)",
                              background: "var(--bg-card)",
                              cursor: "pointer",
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              textAlign: "center",
                            }}
                          >
                            <div style={{ width: "100%", height: 56, borderRadius: "var(--radius-sm)", overflow: "hidden", marginBottom: 5 }}>
                              <img src={preset.url} alt={preset.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            </div>
                            <span style={{ fontSize: 10.5, fontWeight: 600, color: isChosen ? "var(--accent)" : "var(--text-secondary)", lineHeight: 1.2 }}>
                              {preset.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>
                        {locale === "am" ? "ወይም የራስዎን ፎቶ ማስፈንጠሪያ (Custom URL) ያስገቡ" : "Or enter custom image URL"}
                      </label>
                      <input
                        type="url"
                        className="form-input"
                        placeholder="https://images.unsplash.com/..."
                        value={formData.imageUrl}
                        onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                        style={{ fontSize: 12 }}
                      />
                    </div>
                  </div>

                  {/* Section 7: Descriptions */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: 12.5, fontWeight: 600 }}>
                        {t("dishDescEn")}
                      </label>
                      <textarea
                        className="form-input"
                        rows={2}
                        placeholder="Key ingredients, culinary notes..."
                        value={formData.descriptionEn}
                        onChange={(e) => setFormData({ ...formData, descriptionEn: e.target.value })}
                        style={{ fontSize: 12.5 }}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: 12.5, fontWeight: 600 }}>
                        {t("dishDescAm")}
                      </label>
                      <textarea
                        className="form-input"
                        rows={2}
                        placeholder="የማዕዱ አሰራር እና መግለጫ..."
                        value={formData.descriptionAm}
                        onChange={(e) => setFormData({ ...formData, descriptionAm: e.target.value })}
                        style={{ fontSize: 12.5 }}
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 10, borderTop: "1px solid var(--border-subtle)" }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowModal(false)}>
                      {t("cancel")}
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                      {saving ? (
                        t("loading")
                      ) : editingItem ? (
                        locale === "am" ? "ለውጦችን አስቀምጥ" : "Save Changes"
                      ) : (
                        locale === "am" ? "ምግቡን ፍጠር" : "Publish Dish"
                      )}
                    </button>
                  </div>
                </form>

                {/* Right Column: Interactive Real-Time Live Preview */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                    borderLeft: "1px solid var(--border)",
                    paddingLeft: 24,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <Eye size={15} style={{ color: "var(--accent)" }} />
                      <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>
                        {locale === "am" ? "የቀጥታ ቅድመ እይታ" : "Live Device Preview"}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        background: "var(--bg-card)",
                        padding: 2,
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewTab("QR_MENU")}
                        style={{
                          fontSize: 11,
                          padding: "3px 8px",
                          borderRadius: 4,
                          border: "none",
                          background: previewTab === "QR_MENU" ? "var(--accent)" : "transparent",
                          color: previewTab === "QR_MENU" ? "#ffffff" : "var(--text-muted)",
                          cursor: "pointer",
                        }}
                      >
                        QR Menu
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewTab("POS")}
                        style={{
                          fontSize: 11,
                          padding: "3px 8px",
                          borderRadius: 4,
                          border: "none",
                          background: previewTab === "POS" ? "var(--accent)" : "transparent",
                          color: previewTab === "POS" ? "#ffffff" : "var(--text-muted)",
                          cursor: "pointer",
                        }}
                      >
                        POS Tile
                      </button>
                    </div>
                  </div>

                  {previewTab === "QR_MENU" ? (
                    /* Customer Mobile QR Menu Card Preview */
                    <div
                      style={{
                        background: "var(--bg-card)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-lg)",
                        overflow: "hidden",
                        boxShadow: "var(--shadow-md)",
                      }}
                    >
                      <div
                        style={{
                          position: "relative",
                          width: "100%",
                          height: 230,
                          background: "var(--bg-elevated)",
                          overflow: "hidden",
                        }}
                      >
                        {formData.imageUrl ? (
                          <img
                            src={formData.imageUrl}
                            alt="Live Preview"
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: "100%",
                              height: "100%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "var(--text-muted)",
                            }}
                          >
                            <UtensilsCrossed size={36} opacity={0.3} />
                          </div>
                        )}

                        {/* Vignette Gradient Overlay */}
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            background: "linear-gradient(180deg, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.65) 100%)",
                            pointerEvents: "none",
                          }}
                        />

                        <div style={{ position: "absolute", top: 12, left: 12, display: "flex", gap: 6, zIndex: 2 }}>
                          <span
                            className="badge"
                            style={{
                              background: "rgba(8, 11, 20, 0.88)",
                              backdropFilter: "blur(6px)",
                              fontSize: 10.5,
                              border: "1px solid rgba(255,255,255,0.15)",
                              color: "#ffffff",
                              fontWeight: 600,
                            }}
                          >
                            {formData.category}
                          </span>
                          {formData.isFasting && (
                            <span
                              className="badge"
                              style={{
                                background: "rgba(139, 92, 246, 0.92)",
                                color: "#fff",
                                fontSize: 10,
                                display: "flex",
                                alignItems: "center",
                                gap: 3,
                                fontWeight: 600,
                              }}
                            >
                              <Leaf size={10} />
                              Ye-Tsom
                            </span>
                          )}
                        </div>

                        <div style={{ position: "absolute", top: 12, right: 12, zIndex: 2 }}>
                          <span
                            className="badge"
                            style={{
                              background: formData.inStock ? "rgba(34, 197, 94, 0.92)" : "rgba(239, 68, 68, 0.92)",
                              color: "#fff",
                              fontSize: 10,
                              fontWeight: 700,
                            }}
                          >
                            {formData.inStock ? "Available" : "86 (Out)"}
                          </span>
                        </div>
                      </div>

                      <div style={{ padding: "14px 16px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                          <div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)" }}>
                              {formData.nameEn || "Dish Title in English"}
                            </div>
                            {formData.nameAm && (
                              <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>
                                {formData.nameAm}
                              </div>
                            )}
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <div style={{ fontSize: 16, fontWeight: 800, color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
                              {formData.priceETB ? Number(formData.priceETB).toLocaleString() : "0"} ETB
                            </div>
                            <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                              {formData.pricingModel === "BY_WEIGHT" ? "/ KG" : "/ Portion"}
                            </div>
                          </div>
                        </div>

                        {(formData.descriptionEn || formData.descriptionAm) && (
                          <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "8px 0 0", lineHeight: 1.4 }}>
                            {formData.descriptionEn || formData.descriptionAm}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* POS Touch Register Tile Preview */
                    <div
                      style={{
                        padding: 16,
                        background: "var(--bg-card)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-lg)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                      }}
                    >
                      <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>
                        Touchscreen Quick-Tap POS Button:
                      </div>

                      <div
                        style={{
                          height: 100,
                          borderRadius: "var(--radius-md)",
                          background: "var(--bg-elevated)",
                          border: "1.5px solid var(--accent)",
                          padding: 12,
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>
                            {formData.nameEn || "Menu Item"}
                          </span>
                          <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: "var(--bg-card)", color: "var(--text-muted)", border: "1px solid var(--border)" }}>
                            {formData.station}
                          </span>
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                          <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                            {formData.category}
                          </span>
                          <span style={{ fontSize: 15, fontWeight: 800, color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
                            {formData.priceETB ? Number(formData.priceETB).toLocaleString() : "0"} ETB
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border-subtle)",
                      fontSize: 11.5,
                      color: "var(--text-muted)",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Sparkles size={13} style={{ color: "var(--accent)" }} />
                    <span>Instant sync across Ethiopian POS tills and customer QR scans.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* QR Code Preview & Share Modal */}
        {showQrModal && (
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
                maxWidth: 460,
                padding: 24,
                textAlign: "center",
                boxShadow: "var(--shadow-lg)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
                  {locale === "am" ? "የደንበኞች ይፋዊ የQR ምናሌ (መግባት አያስፈልግም)" : "Public Customer Menu (No Login Required)"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* QR Code Container */}
              <div
                style={{
                  background: "#ffffff",
                  padding: 20,
                  borderRadius: "var(--radius-md)",
                  display: "inline-block",
                  margin: "12px auto",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.3)",
                }}
              >
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(publicMenuUrl)}&color=080b14`}
                  alt="Menu QR Code"
                  style={{ width: 180, height: 180, display: "block" }}
                />
              </div>

              {/* Link Box */}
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
                  value={publicMenuUrl}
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
                  onClick={copyQrUrl}
                  style={{ padding: "4px 8px", fontSize: 12 }}
                >
                  {copied ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                </button>
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                <a
                  href={publicMenuUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <ExternalLink size={14} />
                  <span>{locale === "am" ? "የቀጥታ ምናሌ ክፈት" : "Open Live Menu"}</span>
                </a>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                  <span>{t("printQR")}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
