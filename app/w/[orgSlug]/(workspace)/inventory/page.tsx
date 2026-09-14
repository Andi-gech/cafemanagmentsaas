"use client";

import { useState, useEffect, useMemo } from "react";
import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";
import {
  Package,
  Plus,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Clock,
  Scale,
  Trash2,
  Edit3,
  X,
  FileCheck,
  ShieldAlert,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  DollarSign,
  Coffee,
  Wine,
  UtensilsCrossed,
  Droplets,
  BarChart3,
  PieChart,
  Activity,
  Layers,
  Sparkles,
  Info,
  RefreshCw,
  Keyboard,
  Star,
  Truck,
  Target,
  ShoppingCart,
} from "lucide-react";
import Link from "next/link";
import {
  InventoryItem,
  InventoryCategory,
  InventoryUnit,
  DamageReason,
  InventoryDamageRecord,
  InventoryDailyClosing,
} from "@/lib/features/inventory";
import { useLanguage } from "@/lib/i18n";
import { formatEthiopianTime, getInternationalTodayDateStr } from "@/lib/time";
import InfoTooltip from "@/components/info-tooltip";

const CATEGORY_ICONS: Record<InventoryCategory, any> = {
  MEAT: Scale,
  DAIRY: Droplets,
  COFFEE: Coffee,
  COOKING_OIL: Droplets,
  BEVERAGE: Wine,
  PRODUCE: UtensilsCrossed,
  OTHER: Package,
};

const CATEGORY_LABELS: Record<InventoryCategory, string> = {
  MEAT: "Meat & Butchery",
  DAIRY: "Dairy & Milk",
  COFFEE: "Coffee & Roastery",
  COOKING_OIL: "Cooking Oils & Fats",
  BEVERAGE: "Bar & Beverages",
  PRODUCE: "Fresh Produce",
  OTHER: "General Kitchen",
};

const REASON_LABELS: Record<DamageReason, { label: string; color: string }> = {
  EXPIRED_SPOILED: { label: "Expired / Spoiled", color: "var(--danger)" },
  POWER_OUTAGE: { label: "Cold Storage Power Outage", color: "var(--warning)" },
  COOKING_ERROR: { label: "Kitchen Burn / Prep Error", color: "var(--warning)" },
  DROPPED_BROKEN: { label: "Spilled / Dropped by Staff", color: "var(--purple)" },
  SUPPLIER_DEFECT: { label: "Defective on Delivery", color: "var(--accent)" },
  OTHER: { label: "Other Incident", color: "var(--text-secondary)" },
};

interface LossSummaryData {
  totalLossETB: number;
  totalDamagedCostETB: number;
  damagesCount: number;
  closingsCount: number;
  reasonBreakdown: Array<{
    reason: string;
    count: number;
    costETB: number;
    percent: number;
  }>;
  recentDamages: Array<any>;
  dailyTrend: Array<{
    date: string;
    damagedETB: number;
    varianceLossETB: number;
    totalLossETB: number;
  }>;
}

export default function ManagerInventoryPage() {
  const { t, locale } = useLanguage();

  const getCatLabel = (cat: InventoryCategory) => {
    if (locale === "am") {
      switch (cat) {
        case "MEAT": return "ሥጋ እና ቄራ";
        case "DAIRY": return "የወተት ተዋጽኦ";
        case "COFFEE": return "ቡና እና መቁያ";
        case "COOKING_OIL": return "የምግብ ዘይት እና ቅባት";
        case "BEVERAGE": return "መጠጦች እና ባር";
        case "PRODUCE": return "ትኩስ አትክልት እና ፍራፍሬ";
        case "OTHER": return "አጠቃላይ ኩሽና";
      }
    }
    return CATEGORY_LABELS[cat] || cat;
  };

  const getReasLabel = (reason: DamageReason) => {
    if (locale === "am") {
      switch (reason) {
        case "EXPIRED_SPOILED": return "ጊዜው ያለፈበት / የተበላሸ";
        case "POWER_OUTAGE": return "የፍሪጅ መብራት መጥፋት";
        case "COOKING_ERROR": return "የማብሰል / የወጥ ቤት ስህተት";
        case "DROPPED_BROKEN": return "የፈሰሰ / የተሰበረ በሰራተኛ";
        case "SUPPLIER_DEFECT": return "ከአቅራቢው የተበላሸ";
        case "OTHER": return "ሌላ ክስተት";
      }
    }
    return REASON_LABELS[reason]?.label || reason;
  };

  const tenant = useTenant();
  const org = tenant?.org;
  const orgId = org?.id || "";
  const orgSlug = org?.slug || "";

  const [activeRole, setActiveRole] = useState<string | null>(null);

  useEffect(() => {
    const role = localStorage.getItem("hospitality_active_role") || "manager";
    setActiveRole(role);
    if (role === "owner") {
      setActiveTab("GRAPHS");
    }
  }, []);

  const isOwner = activeRole === "owner";

  const todayDateStr = getInternationalTodayDateStr();
  const [selectedDate, setSelectedDate] = useState<string>(todayDateStr);
  const [activeTab, setActiveTab] = useState<"GRAPHS" | "CLOSING" | "DAMAGES" | "CATALOG">("CLOSING");

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [damages, setDamages] = useState<InventoryDamageRecord[]>([]);
  const [closingReport, setClosingReport] = useState<InventoryDailyClosing | null>(null);
  const [lossSummary, setLossSummary] = useState<LossSummaryData | null>(null);
  const [loading, setLoading] = useState(true);

  // Graph Metric Toggle: Value in ETB vs Physical Units
  const [chartMetricMode, setChartMetricMode] = useState<"ETB" | "UNITS">("ETB");
  const [hoveredTrendPoint, setHoveredTrendPoint] = useState<{
    date: string;
    damagedETB: number;
    varianceLossETB: number;
    totalLossETB: number;
  } | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);

  // Closing counts inputs state: Map of itemId -> { closingCountLeft: string, deliveryIntake: string }
  const [closingInputs, setClosingInputs] = useState<Record<string, { closingCountLeft: string; deliveryIntake: string }>>({});
  const [closingNotes, setClosingNotes] = useState("");
  const [submittingClosing, setSubmittingClosing] = useState(false);

  // 80/20 Pareto Fast Audit toggle
  const [quickAudit8020, setQuickAudit8020] = useState(false);

  // Delivery Intake modal state
  const [showIntakeModal, setShowIntakeModal] = useState(false);
  const [intakeForm, setIntakeForm] = useState({
    itemId: "",
    quantity: "",
    unitCostETB: "",
    supplierName: "",
    invoiceNumber: "",
    notes: "",
  });
  const [intakeLoading, setIntakeLoading] = useState(false);

  // Modals state
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [itemForm, setItemForm] = useState({
    name: "",
    category: "MEAT" as InventoryCategory,
    unit: "KG" as InventoryUnit,
    unitCostETB: "",
    currentStock: "",
    minAlertThreshold: "",
    isHighValue: false,
  });
  const [savingItem, setSavingItem] = useState(false);

  // Damage record modal state
  const [showDamageModal, setShowDamageModal] = useState(false);
  const [damageForm, setDamageForm] = useState({
    itemId: "",
    quantity: "",
    reason: "EXPIRED_SPOILED" as DamageReason,
    notes: "",
  });
  const [savingDamage, setSavingDamage] = useState(false);

  // Online/Offline status resilience for deep walk-in coolers and cellars
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsOnline(navigator.onLine);
      const handleOnline = () => setIsOnline(true);
      const handleOffline = () => setIsOnline(false);

      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      };
    }
  }, []);

  // Toast notice with reversible action support (e.g. 10-second Undo)
  const [toast, setToast] = useState<{
    text: string;
    type: "success" | "error";
    action?: { label: string; onClick: () => void };
  } | null>(null);

  function showToast(
    text: string,
    type: "success" | "error" = "success",
    action?: { label: string; onClick: () => void }
  ) {
    setToast({ text, type, action });
    setTimeout(() => {
      setToast((current) => (current?.text === text ? null : current));
    }, action ? 10000 : 4000);
  }

  async function fetchData() {
    if (!orgId) return;
    try {
      setLoading(true);

      const selectedDateObj = new Date(selectedDate + "T00:00:00Z");
      const sevenDaysAgoObj = new Date(selectedDateObj);
      sevenDaysAgoObj.setUTCDate(sevenDaysAgoObj.getUTCDate() - 6);
      const startDateStr = !isNaN(sevenDaysAgoObj.getTime())
        ? sevenDaysAgoObj.toISOString().slice(0, 10)
        : selectedDate;

      const [itemsRes, damagesRes, closingRes, summaryRes] = await Promise.all([
        fetch(`/api/inventory/items?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/inventory/damages?organizationId=${encodeURIComponent(orgId)}&date=${encodeURIComponent(selectedDate)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/inventory/close-day?organizationId=${encodeURIComponent(orgId)}&date=${encodeURIComponent(selectedDate)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/inventory/summary?organizationId=${encodeURIComponent(orgId)}&startDate=${encodeURIComponent(startDateStr)}&endDate=${encodeURIComponent(selectedDate)}`, {
          headers: { "x-organization-id": orgId },
        }),
      ]);

      const itemsData = itemsRes.ok ? await itemsRes.json() : { items: [] };
      const damagesData = damagesRes.ok ? await damagesRes.json() : { damages: [] };
      const closingData = closingRes.ok ? await closingRes.json() : { closing: null };
      const summaryData = summaryRes.ok ? await summaryRes.json() : { summary: null };

      const loadedItems: InventoryItem[] = itemsData.items || [];
      setItems(loadedItems);
      setDamages(damagesData.damages || []);
      setClosingReport(closingData.closing || null);
      setLossSummary(summaryData.summary || null);

      // Initialize inputs from existing closing or defaults
      const initialInputs: Record<string, { closingCountLeft: string; deliveryIntake: string }> = {};
      for (const it of loadedItems) {
        if (closingData.closing?.items) {
          const reportItem = closingData.closing.items.find((ci: any) => ci.itemId === it.id);
          if (reportItem) {
            initialInputs[it.id] = {
              closingCountLeft: String(reportItem.closingCountLeft),
              deliveryIntake: String(reportItem.deliveryIntake || 0),
            };
            continue;
          }
        }
        initialInputs[it.id] = {
          closingCountLeft: String(it.currentStock || 0),
          deliveryIntake: "0",
        };
      }
      setClosingInputs(initialInputs);
      if (closingData.closing?.notes) {
        setClosingNotes(closingData.closing.notes);
      }
    } catch (err) {
      console.error("Failed to load inventory data", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!orgId) return;
    fetchData();
  }, [orgId, selectedDate]);

  // Handle Save Tracked Item
  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemForm.name.trim() || !orgId) return;

    try {
      setSavingItem(true);
      const payload = {
        name: itemForm.name.trim(),
        category: itemForm.category,
        unit: itemForm.unit,
        unitCostETB: parseFloat(itemForm.unitCostETB) || 0,
        currentStock: parseFloat(itemForm.currentStock) || 0,
        minAlertThreshold: parseFloat(itemForm.minAlertThreshold) || 0,
        isHighValue: itemForm.isHighValue,
      };

      if (editingItem) {
        const res = await fetch(`/api/inventory/items/${editingItem.id}?organizationId=${encodeURIComponent(orgId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-organization-id": orgId },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to update item");
        showToast("Tracked item updated successfully");
      } else {
        const res = await fetch(`/api/inventory/items?organizationId=${encodeURIComponent(orgId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-organization-id": orgId },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to create item");
        showToast("New tracked cost item added to catalog");
      }

      setShowItemModal(false);
      setEditingItem(null);
      setItemForm({
        name: "",
        category: "MEAT",
        unit: "KG",
        unitCostETB: "",
        currentStock: "",
        minAlertThreshold: "",
        isHighValue: false,
      });
      await fetchData();
    } catch (err: any) {
      showToast(err.message || "Failed to save item", "error");
    } finally {
      setSavingItem(false);
    }
  }

  // Handle Record Delivery Intake (WAC costing)
  async function handleRecordIntake(e: React.FormEvent) {
    e.preventDefault();
    if (!intakeForm.itemId || !intakeForm.quantity || !intakeForm.unitCostETB || !orgId) return;
    const qty = parseFloat(intakeForm.quantity);
    const cost = parseFloat(intakeForm.unitCostETB);
    if (isNaN(qty) || qty <= 0 || isNaN(cost) || cost <= 0) {
      showToast(locale === "am" ? "ትክክለኛ ቁጥር ያስገቡ" : "Please enter valid quantity and unit cost", "error");
      return;
    }
    try {
      setIntakeLoading(true);
      const res = await fetch(`/api/inventory/intake?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({
          itemId: intakeForm.itemId,
          quantity: qty,
          unitCostETB: cost,
          supplierName: intakeForm.supplierName.trim() || undefined,
          invoiceNumber: intakeForm.invoiceNumber.trim() || undefined,
          notes: intakeForm.notes.trim() || undefined,
          date: selectedDate,
        }),
      });
      if (!res.ok) throw new Error("Failed to record intake");
      const data = await res.json();
      showToast(
        locale === "am"
          ? `${qty} ${items.find(i => i.id === intakeForm.itemId)?.unit || ""} ደረሰ። አዲስ WAC ዋጋ: ${data.intake?.newUnitCostETB?.toFixed(2) || "—"} ብር`
          : `Delivery recorded. New Moving Avg Cost: ${data.intake?.newUnitCostETB?.toFixed(2) || "—"} ETB/unit`
      );
      setShowIntakeModal(false);
      setIntakeForm({ itemId: "", quantity: "", unitCostETB: "", supplierName: "", invoiceNumber: "", notes: "" });
      await fetchData();
    } catch (err: any) {
      showToast(err.message || "Failed to record delivery intake", "error");
    } finally {
      setIntakeLoading(false);
    }
  }

  // Handle Delete Tracked Item
  async function handleDeleteItem(id: string) {
    if (typeof window !== "undefined" && !window.confirm(
      locale === "am"
        ? "ይህን እቃ ከክትትል ዝርዝር ማውጣት ይፈልጋሉ?"
        : "Are you sure you want to stop tracking this inventory item?"
    )) return;
    try {
      const res = await fetch(`/api/inventory/items/${id}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "DELETE",
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        showToast(locale === "am" ? "እቃው ተሰርዟል" : "Item deleted");
        await fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Handle Log Damaged Stock
  async function handleRecordDamage(e: React.FormEvent) {
    e.preventDefault();
    if (!damageForm.itemId || !damageForm.quantity || !orgId) return;

    const targetItem = items.find((i) => i.id === damageForm.itemId);
    if (!targetItem) return;

    const qty = parseFloat(damageForm.quantity);
    if (isNaN(qty) || qty <= 0) {
      showToast(
        locale === "am"
          ? "እባክዎን ትክክለኛ አዎንታዊ መጠን ያስገቡ"
          : "Please enter a valid positive quantity",
        "error"
      );
      return;
    }

    try {
      setSavingDamage(true);
      const estCost = qty * targetItem.unitCostETB;

      const res = await fetch(`/api/inventory/damages?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({
          itemId: targetItem.id,
          itemName: targetItem.name,
          date: selectedDate,
          quantity: qty,
          unit: targetItem.unit,
          estimatedCostETB: estCost,
          reason: damageForm.reason,
          notes: damageForm.notes,
        }),
      });

      if (!res.ok) throw new Error("Failed to log damaged stock");

      const resData = await res.json();
      const recorded = resData.record;

      showToast(
        `Logged ${qty} ${targetItem.unit} of damaged ${targetItem.name}`,
        "success",
        recorded?.id
          ? {
              label: locale === "am" ? "መልስ (Undo)" : "Undo",
              onClick: async () => {
                try {
                  const delRes = await fetch(
                    `/api/inventory/damages?organizationId=${encodeURIComponent(orgId)}&id=${encodeURIComponent(recorded.id)}`,
                    {
                      method: "DELETE",
                      headers: { "x-organization-id": orgId },
                    }
                  );
                  if (delRes.ok) {
                    showToast(locale === "am" ? "የብክነት መዝገብ ተሰርዟል፤ ስቶክ ተመልሷል" : "Waste entry reversed and stock restored!");
                    await fetchData();
                  } else {
                    showToast("Failed to reverse waste entry", "error");
                  }
                } catch {
                  showToast("Network error while attempting undo", "error");
                }
              },
            }
          : undefined
      );

      setShowDamageModal(false);
      setDamageForm({
        itemId: "",
        quantity: "",
        reason: "EXPIRED_SPOILED",
        notes: "",
      });
      await fetchData();
    } catch (err: any) {
      showToast(err.message || "Failed to record damage", "error");
    } finally {
      setSavingDamage(false);
    }
  }

  // Handle Submit End-of-Day Closing
  async function handleSubmitClosing() {
    if (items.length === 0) {
      showToast(
        locale === "am"
          ? "በካታሎጉ ውስጥ የሚዘጋ ምንም የክምችት እቃ አልተገኘም።"
          : "No inventory items defined in the catalog to close.",
        "error"
      );
      return;
    }

    try {
      setSubmittingClosing(true);
      const payloadItems = items.map((it) => {
        const inp = closingInputs[it.id] || { closingCountLeft: "0", deliveryIntake: "0" };
        return {
          itemId: it.id,
          closingCountLeft: parseFloat(inp.closingCountLeft) || 0,
          deliveryIntake: parseFloat(inp.deliveryIntake) || 0,
        };
      });

      const res = await fetch(`/api/inventory/close-day?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({
          date: selectedDate,
          items: payloadItems,
          notes: closingNotes,
        }),
      });

      if (!res.ok) throw new Error("Failed to submit closing report");

      showToast(`End-of-day inventory for ${selectedDate} submitted & signed off!`);
      await fetchData();
    } catch (err: any) {
      showToast(err.message || "Failed to submit closing", "error");
    } finally {
      setSubmittingClosing(false);
    }
  }

  // Computed summary metrics for selected date
  const totalDamagedTodayETB = damages.reduce((acc, d) => acc + d.estimatedCostETB, 0);

  // Daily item-by-item comparison metrics for graphs and audit
  const dailyItemMetrics = useMemo(() => {
    return items.map((it) => {
      const inputs = closingInputs[it.id] || { closingCountLeft: "0", deliveryIntake: "0" };
      const intake = parseFloat(inputs.deliveryIntake) || 0;
      const closingLeft = parseFloat(inputs.closingCountLeft) || 0;
      const damagedQty = damages
        .filter((d) => d.itemId === it.id)
        .reduce((acc, d) => acc + d.quantity, 0);

      const reportItem = closingReport?.items?.find((ci: any) => ci.itemId === it.id);
      const effectiveOpening = reportItem ? reportItem.openingStock : it.currentStock;
      const effectiveIntake = reportItem ? reportItem.deliveryIntake : intake;
      const effectiveDamaged = reportItem ? reportItem.damagedQty : damagedQty;
      const effectiveClosing = reportItem ? reportItem.closingCountLeft : closingLeft;
      const effectiveVariance = reportItem
        ? reportItem.variance
        : Math.max(0, Math.round((effectiveOpening + effectiveIntake - effectiveDamaged - effectiveClosing) * 100) / 100);
      const effectiveUsageETB = reportItem
        ? (reportItem.usageCostETB ?? Math.round(effectiveVariance * it.unitCostETB))
        : Math.round(effectiveVariance * it.unitCostETB);
      const effectiveLossETB = reportItem ? reportItem.lossETB : Math.round(effectiveDamaged * it.unitCostETB);
      const effectiveStockValuation = Math.round(effectiveClosing * it.unitCostETB);
      const effectiveDamagedETB = Math.round(effectiveDamaged * it.unitCostETB);

      return {
        item: it,
        openingStock: effectiveOpening,
        deliveryIntake: effectiveIntake,
        damagedQty: effectiveDamaged,
        closingLeft: effectiveClosing,
        variance: effectiveVariance,
        usageETB: effectiveUsageETB,
        lossETB: effectiveLossETB,
        stockValuationETB: effectiveStockValuation,
        damagedETB: effectiveDamagedETB,
        totalDayLossETB: effectiveDamagedETB,
      };
    });
  }, [items, closingInputs, damages, closingReport]);

  const maxItemLossETB = useMemo(() => {
    if (dailyItemMetrics.length === 0) return 100;
    return Math.max(...dailyItemMetrics.map((m) => Math.max(m.lossETB, m.damagedETB, m.stockValuationETB)), 100);
  }, [dailyItemMetrics]);

  const maxItemStockUnits = useMemo(() => {
    if (dailyItemMetrics.length === 0) return 10;
    return Math.max(...dailyItemMetrics.map((m) => Math.max(m.openingStock, m.closingLeft, m.variance, m.deliveryIntake)), 10);
  }, [dailyItemMetrics]);

  // Total inventory on-hand valuation
  const totalInventoryValuationETB = useMemo(() => {
    return items.reduce((acc, it) => acc + (it.currentStock * it.unitCostETB), 0);
  }, [items]);

  // Category asset distribution
  const categoryValuation = useMemo(() => {
    const map: Record<InventoryCategory, { count: number; totalStock: number; totalValuationETB: number }> = {
      MEAT: { count: 0, totalStock: 0, totalValuationETB: 0 },
      DAIRY: { count: 0, totalStock: 0, totalValuationETB: 0 },
      COFFEE: { count: 0, totalStock: 0, totalValuationETB: 0 },
      COOKING_OIL: { count: 0, totalStock: 0, totalValuationETB: 0 },
      BEVERAGE: { count: 0, totalStock: 0, totalValuationETB: 0 },
      PRODUCE: { count: 0, totalStock: 0, totalValuationETB: 0 },
      OTHER: { count: 0, totalStock: 0, totalValuationETB: 0 },
    };

    let grandTotal = 0;
    for (const it of items) {
      const cat = it.category || "OTHER";
      if (!map[cat]) {
        map[cat] = { count: 0, totalStock: 0, totalValuationETB: 0 };
      }
      const val = it.currentStock * it.unitCostETB;
      map[cat].count += 1;
      map[cat].totalStock += it.currentStock;
      map[cat].totalValuationETB += val;
      grandTotal += val;
    }

    return Object.entries(map)
      .map(([cat, val]) => ({
        category: cat as InventoryCategory,
        label: CATEGORY_LABELS[cat as InventoryCategory] || cat,
        count: val.count,
        totalValuationETB: Math.round(val.totalValuationETB * 100) / 100,
        percent: grandTotal > 0 ? Math.round((val.totalValuationETB / grandTotal) * 100) : 0,
      }))
      .filter((c) => c.count > 0 || grandTotal === 0);
  }, [items]);

  // Compute SVG Coordinates for Smooth 7-Day Loss Trendline
  const trendChartData = useMemo(() => {
    if (!lossSummary?.dailyTrend || lossSummary.dailyTrend.length === 0) return null;
    const points = lossSummary.dailyTrend;
    const values = points.map((p) => p.totalLossETB);
    const maxVal = Math.max(...values, 100);
    const width = 800;
    const height = 240;
    const padX = 40;
    const padY = 32;
    const chartW = width - padX * 2;
    const chartH = height - padY * 2;
    const stepX = chartW / Math.max(points.length - 1, 1);

    const coords = points.map((p, idx) => {
      const x = padX + idx * stepX;
      const y = height - padY - (p.totalLossETB / maxVal) * chartH;
      return { x, y, point: p };
    });

    let linePath = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const cx1 = (prev.x + curr.x) / 2;
      const cy1 = prev.y;
      const cx2 = (prev.x + curr.x) / 2;
      const cy2 = curr.y;
      linePath += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${curr.x} ${curr.y}`;
    }

    const first = coords[0];
    const last = coords[coords.length - 1];
    const areaPath = `${linePath} L ${last.x} ${height - padY} L ${first.x} ${height - padY} Z`;

    return { width, height, coords, linePath, areaPath, maxVal, padX, padY };
  }, [lossSummary]);

  const selectedDayClosingLoss = closingReport
    ? (closingReport.totalDamagedCostETB ?? closingReport.totalLossETB)
    : totalDamagedTodayETB;

  const selectedDayUsageETB = closingReport
    ? (closingReport.totalUsageCostETB || 0)
    : dailyItemMetrics.reduce((a, b) => a + (b.usageETB || 0), 0);

  return (
    <>
      <Header
        title={
          locale === "am"
            ? isOwner
              ? "የአመራር ክምችት እና የቀን መዝጊያ ሪፖርት"
              : "ክምችት እና የቀን መዝጊያ"
            : isOwner
            ? "Executive Inventory & Closing Reports"
            : "Inventory & Stock Closeout"
        }
        subtitle={
          locale === "am"
            ? isOwner
              ? "የአመራር ንባብ ብቻ ሪፖርት፡ የቀን ማስታረቂያ፣ የብክነት ኦዲት እና የግራፍ ትንታኔዎች"
              : "የወለል አስተዳዳሪ ገቢ፣ የብልሽት ምዝገባ እና የቀን መጨረሻ ቆጠራ"
            : isOwner
            ? "Executive read-only reports: daily closing reconciliation, spoilage loss audits, and visual trend graphs"
            : "Floor manager intake, damage reason logging, and end-of-day stock rollover"
        }
      />

      <div style={{ maxWidth: 1300, margin: "0 auto", padding: "20px 24px 60px" }}>
        {/* Date Selector & Action Bar */}
        <div
          className="card"
          style={{
            padding: "16px 20px",
            marginBottom: 20,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 14,
            border: "1px solid var(--border)",
            background: "var(--bg-card)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Calendar size={18} style={{ color: "var(--accent)" }} />
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>
                {locale === "am" ? "የኦዲት ቀን:" : "Audit Date:"}{" "}
                <span style={{ color: "var(--accent)" }}>
                  {selectedDate === todayDateStr
                    ? locale === "am"
                      ? `ዛሬ (${selectedDate}) • የቀጥታ ፈረቃ`
                      : `Today (${selectedDate}) • Live Shift`
                    : selectedDate}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                color: "var(--text-primary)",
                padding: "6px 10px",
                fontSize: 12.5,
              }}
            />

            {isOwner ? (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 600,
                  padding: "5px 12px",
                  borderRadius: 20,
                  background: "var(--accent-subtle)",
                  color: "var(--accent)",
                  border: "1px solid var(--accent-glow)",
                }}
              >
                <ShieldAlert size={14} />
                <span>{locale === "am" ? "የአመራር ንባብ-ብቻ ሪፖርት" : "Executive Read-Only Report"}</span>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowDamageModal(true)}
                  style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--danger)" }}
                >
                  <AlertTriangle size={15} />
                  <span>{locale === "am" ? "የተበላሸ እቃ መዝግብ" : "Log Damaged Stock"}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowIntakeModal(true)}
                  style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--success)" }}
                >
                  <Truck size={15} />
                  <span>{locale === "am" ? "የገቢ ግዢ ዘጋቢ" : "Record Delivery"}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setEditingItem(null);
                    setItemForm({
                      name: "",
                      category: "MEAT",
                      unit: "KG",
                      unitCostETB: "",
                      currentStock: "",
                      minAlertThreshold: "",
                      isHighValue: false,
                    });
                    setShowItemModal(true);
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Plus size={15} />
                  <span>{locale === "am" ? "የሚከታተል እቃ ጨምር" : "Add Tracked Item"}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Executive Overview KPI Strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
            marginBottom: 20,
          }}
        >
          {/* KPI 1: Operational Stock Usage */}
          <div
            className="card"
            style={{
              padding: "16px 18px",
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                {selectedDate === todayDateStr
                  ? locale === "am"
                    ? "የዕለት የስራ ሂደት ፍጆታ"
                    : "Daily Operational Usage"
                  : `${selectedDate} ${locale === "am" ? "የስራ ሂደት ፍጆታ" : "Operational Usage"}`}
              </span>
              <Activity size={15} style={{ color: "var(--warning)" }} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--warning)" }}>
              {selectedDayUsageETB.toLocaleString()}{" "}
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>ETB</span>
            </div>
          </div>

          {/* KPI 2: Damaged & Spoilage Cost */}
          <div
            className="card"
            style={{
              padding: "16px 18px",
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                  {locale === "am" ? "የተመዘገበ ብክነት እና ብልሽት" : "Declared Spoilage / Loss"}
                </span>
                <InfoTooltip
                  title="Declared Spoilage Audit"
                  titleAm="የተመዘገበ ብክነት እና ብልሽት"
                  description="Tracks burned kitchen prep orders, cold-storage power outages, and expired goods with verifiable reason codes."
                  descriptionAm="የተቃጠሉ ምግቦችን፣ የፍሪጅ መብራት መጥፋትን እና ጊዜያቸው ያለፈባቸውን እቃዎች በትክክለኛ ምክንያት ይመዘግባል።"
                  tip="Logging real waste separates kitchen prep accidents from internal staff theft."
                  tipAm="ትክክለኛ ብክነትን መመዝገብ የአሰራር ስህተትን ከስርቆት ለመለየት ይረዳል።"
                  side="bottom"
                />
              </div>
              <AlertTriangle size={15} style={{ color: totalDamagedTodayETB > 0 ? "var(--danger)" : "var(--success)" }} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, color: totalDamagedTodayETB > 0 ? "var(--danger)" : "var(--success)" }}>
              {totalDamagedTodayETB.toLocaleString()}{" "}
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>ETB</span>
            </div>
          </div>

          {/* KPI 3: Total Stock Valuation */}
          <div
            className="card"
            style={{
              padding: "16px 18px",
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                {locale === "am" ? "በእጅ ላይ ያለ ክምችት ዋጋ" : "Working Stock Valuation"}
              </span>
              <Package size={15} style={{ color: "var(--success)" }} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--success)" }}>
              {totalInventoryValuationETB.toLocaleString()}{" "}
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>ETB</span>
            </div>
          </div>

          {/* KPI 4: 7-Day Cumulative Loss */}
          <div
            className="card"
            style={{
              padding: "16px 18px",
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                {locale === "am" ? "የ7-ቀን ድምር ኪሳራ" : "7-Day Cumulative Loss"}
              </span>
              <Activity size={15} style={{ color: "var(--accent)" }} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--accent)" }}>
              {((lossSummary?.totalLossETB || 0) + (lossSummary?.totalDamagedCostETB || 0)).toLocaleString()}{" "}
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>ETB</span>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div style={{ display: "flex", gap: 8, marginBottom: 20, borderBottom: "1px solid var(--border)", paddingBottom: 10, overflowX: "auto" }}>
          <button
            type="button"
            onClick={() => setActiveTab("GRAPHS")}
            style={{
              padding: "8px 16px",
              borderRadius: "var(--radius-sm)",
              border: "none",
              background: activeTab === "GRAPHS" ? "var(--accent)" : "transparent",
              color: activeTab === "GRAPHS" ? "#fff" : "var(--text-secondary)",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              whiteSpace: "nowrap",
            }}
          >
            <BarChart3 size={16} />
            <span>{locale === "am" ? "የክምችት ትንታኔዎች" : "Analytics & Trends"}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("CLOSING")}
            style={{
              padding: "8px 16px",
              borderRadius: "var(--radius-sm)",
              border: "none",
              background: activeTab === "CLOSING" ? "var(--accent)" : "transparent",
              color: activeTab === "CLOSING" ? "#fff" : "var(--text-secondary)",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              whiteSpace: "nowrap",
            }}
          >
            <FileCheck size={16} />
            <span>{locale === "am" ? "የቀን መዝጊያ" : "Daily Closing"}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("DAMAGES")}
            style={{
              padding: "8px 16px",
              borderRadius: "var(--radius-sm)",
              border: "none",
              background: activeTab === "DAMAGES" ? "var(--accent)" : "transparent",
              color: activeTab === "DAMAGES" ? "#fff" : "var(--text-secondary)",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              whiteSpace: "nowrap",
            }}
          >
            <AlertTriangle size={16} />
            <span>{locale === "am" ? "ብክነት እና ጉዳት" : "Damages & Loss"} ({damages.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("CATALOG")}
            style={{
              padding: "8px 16px",
              borderRadius: "var(--radius-sm)",
              border: "none",
              background: activeTab === "CATALOG" ? "var(--accent)" : "transparent",
              color: activeTab === "CATALOG" ? "#fff" : "var(--text-secondary)",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              whiteSpace: "nowrap",
            }}
          >
            <Package size={16} />
            <span>{locale === "am" ? "የሚከታተሉ እቃዎች" : "Tracked Items"} ({items.length})</span>
          </button>
        </div>

        {/* TAB 0: Daily Visual Inventory Reports & Graphs */}
        {activeTab === "GRAPHS" && (
          <div>
            {/* Section 1: Item Stock vs Variance & Loss Double Bar Chart */}
            <div className="card" style={{ padding: 22, border: "1px solid var(--border)", marginBottom: 24 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <BarChart3 size={18} style={{ color: "var(--accent)" }} />
                    <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                      Item Stock Balance vs. Variance Loss ({selectedDate})
                    </h3>
                  </div>
                  <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: "4px 0 0" }}>
                    Visual comparison of physical stock remaining against consumed variance and declared spoilage.
                  </p>
                </div>

                {/* View mode toggle */}
                <div style={{ display: "flex", gap: 6, background: "var(--bg-elevated)", padding: 3, borderRadius: "var(--radius-sm)" }}>
                  <button
                    type="button"
                    onClick={() => setChartMetricMode("ETB")}
                    style={{
                      padding: "5px 12px",
                      borderRadius: "var(--radius-sm)",
                      border: "none",
                      background: chartMetricMode === "ETB" ? "var(--accent)" : "transparent",
                      color: chartMetricMode === "ETB" ? "#fff" : "var(--text-secondary)",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Financial Loss (ETB)
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetricMode("UNITS")}
                    style={{
                      padding: "5px 12px",
                      borderRadius: "var(--radius-sm)",
                      border: "none",
                      background: chartMetricMode === "UNITS" ? "var(--accent)" : "transparent",
                      color: chartMetricMode === "UNITS" ? "#fff" : "var(--text-secondary)",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Physical Volumes
                  </button>
                </div>
              </div>

              {/* Legend */}
              <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 20, flexWrap: "wrap", fontSize: 12, color: "var(--text-secondary)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 2, background: "var(--success)" }} />
                  <span>{chartMetricMode === "ETB" ? "On-Hand Stock Asset Value" : "Closing Stock Remaining"}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 2, background: "var(--accent)" }} />
                  <span>Morning Delivery Intake</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 2, background: "var(--danger)" }} />
                  <span>Variance Loss (Shrinkage)</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 2, background: "var(--warning)" }} />
                  <span>Declared Spoilage / Damage</span>
                </div>
              </div>

              {items.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
                  No custom tracked inventory items defined yet.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  {dailyItemMetrics.map((m) => {
                    const Icon = CATEGORY_ICONS[m.item.category] || Package;
                    const maxVal = chartMetricMode === "ETB" ? maxItemLossETB : maxItemStockUnits;

                    const stockValRatio = Math.min(100, Math.max(4, Math.round(((chartMetricMode === "ETB" ? m.stockValuationETB : m.closingLeft) / maxVal) * 100)));
                    const intakeRatio = Math.min(100, Math.max(m.deliveryIntake > 0 ? 4 : 0, Math.round(((chartMetricMode === "ETB" ? m.deliveryIntake * m.item.unitCostETB : m.deliveryIntake) / maxVal) * 100)));
                    const lossRatio = Math.min(100, Math.max(m.lossETB > 0 ? 4 : 0, Math.round(((chartMetricMode === "ETB" ? m.lossETB : m.variance) / maxVal) * 100)));
                    const damagedRatio = Math.min(100, Math.max(m.damagedQty > 0 ? 4 : 0, Math.round(((chartMetricMode === "ETB" ? m.damagedETB : m.damagedQty) / maxVal) * 100)));

                    const isHovered = hoveredItemId === m.item.id;

                    return (
                      <div
                        key={m.item.id}
                        onMouseEnter={() => setHoveredItemId(m.item.id)}
                        onMouseLeave={() => setHoveredItemId(null)}
                        style={{
                          background: isHovered ? "var(--bg-elevated)" : "var(--bg-surface)",
                          padding: "14px 16px",
                          borderRadius: "var(--radius-md)",
                          border: isHovered ? "1px solid var(--accent)" : "1px solid var(--border-subtle)",
                          transition: "background 0.18s ease, border-color 0.18s ease",
                        }}
                      >
                        {/* Item Label Header */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div style={{ padding: 6, borderRadius: "var(--radius-sm)", background: "var(--accent-subtle)" }}>
                              <Icon size={16} style={{ color: "var(--accent)" }} />
                            </div>
                            <div>
                              <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>{m.item.name}</strong>
                              <span style={{ fontSize: 11, color: "var(--text-muted)", marginLeft: 8 }}>
                                {CATEGORY_LABELS[m.item.category]} • {m.item.unitCostETB} ETB/{m.item.unit}
                              </span>
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            {m.totalDayLossETB > 0 ? (
                              <span
                                style={{
                                  fontSize: 12,
                                  fontWeight: 700,
                                  padding: "3px 8px",
                                  borderRadius: 6,
                                  background: "rgba(239, 68, 68, 0.12)",
                                  color: "var(--danger)",
                                  border: "1px solid rgba(239, 68, 68, 0.25)",
                                }}
                              >
                                -{m.totalDayLossETB.toLocaleString()} ETB Total Waste
                              </span>
                            ) : (
                              <span
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  padding: "3px 8px",
                                  borderRadius: 6,
                                  background: "rgba(34, 197, 94, 0.12)",
                                  color: "var(--success)",
                                }}
                              >
                                0 ETB Shrinkage
                              </span>
                            )}

                            <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-primary)" }}>
                              On-Hand: {m.closingLeft} {m.item.unit} ({m.stockValuationETB.toLocaleString()} ETB)
                            </div>
                          </div>
                        </div>

                        {/* Comparative Multi-Bar Meter */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          {/* Bar 1: Stock Remaining */}
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ width: 115, fontSize: 11, color: "var(--text-muted)", flexShrink: 0 }}>
                              Remaining On-Hand:
                            </span>
                            <div style={{ flex: 1, background: "var(--border-subtle)", height: 16, borderRadius: "var(--radius-xs, 4px)", overflow: "hidden", position: "relative" }}>
                              <div
                                style={{
                                  width: `${stockValRatio}%`,
                                  height: "100%",
                                  background: "linear-gradient(90deg, var(--success), var(--teal))",
                                  borderRadius: "var(--radius-xs, 4px)",
                                }}
                              />
                            </div>
                            <span style={{ width: 130, textAlign: "right", fontSize: 11.5, fontWeight: 700, color: "var(--success)", flexShrink: 0 }}>
                              {chartMetricMode === "ETB" ? `${m.stockValuationETB.toLocaleString()} ETB` : `${m.closingLeft} ${m.item.unit}`}
                            </span>
                          </div>

                          {/* Bar 2: Delivery Intake (if > 0) */}
                          {m.deliveryIntake > 0 && (
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <span style={{ width: 115, fontSize: 11, color: "var(--text-muted)", flexShrink: 0 }}>
                                + Intake Delivery:
                              </span>
                              <div style={{ flex: 1, background: "var(--border-subtle)", height: 16, borderRadius: "var(--radius-xs, 4px)", overflow: "hidden" }}>
                                <div
                                  style={{
                                    width: `${intakeRatio}%`,
                                    height: "100%",
                                    background: "var(--gradient-brand)",
                                    borderRadius: "var(--radius-xs, 4px)",
                                  }}
                                />
                              </div>
                              <span style={{ width: 130, textAlign: "right", fontSize: 11.5, fontWeight: 600, color: "var(--accent)", flexShrink: 0 }}>
                                {chartMetricMode === "ETB" ? `+${(m.deliveryIntake * m.item.unitCostETB).toLocaleString()} ETB` : `+${m.deliveryIntake} ${m.item.unit}`}
                              </span>
                            </div>
                          )}

                          {/* Bar 3: Variance Loss */}
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ width: 115, fontSize: 11, color: "var(--text-muted)", flexShrink: 0 }}>
                              - Usage Variance:
                            </span>
                            <div style={{ flex: 1, background: "var(--border-subtle)", height: 16, borderRadius: "var(--radius-xs, 4px)", overflow: "hidden" }}>
                              <div
                                style={{
                                  width: `${lossRatio}%`,
                                  height: "100%",
                                  background: m.lossETB > 0 ? "linear-gradient(90deg, var(--danger), var(--danger-hover))" : "var(--border)",
                                  borderRadius: "var(--radius-xs, 4px)",
                                }}
                              />
                            </div>
                            <span style={{ width: 130, textAlign: "right", fontSize: 11.5, fontWeight: 700, color: m.lossETB > 0 ? "var(--danger)" : "var(--text-muted)", flexShrink: 0 }}>
                              {chartMetricMode === "ETB" ? `-${m.lossETB.toLocaleString()} ETB` : `-${m.variance} ${m.item.unit}`}
                            </span>
                          </div>

                          {/* Bar 4: Spoilage / Damage (if > 0) */}
                          {m.damagedQty > 0 && (
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <span style={{ width: 115, fontSize: 11, color: "var(--text-muted)", flexShrink: 0 }}>
                                - Damaged Stock:
                              </span>
                              <div style={{ flex: 1, background: "var(--border-subtle)", height: 16, borderRadius: "var(--radius-xs, 4px)", overflow: "hidden" }}>
                                <div
                                  style={{
                                    width: `${damagedRatio}%`,
                                    height: "100%",
                                    background: "linear-gradient(90deg, var(--warning), var(--danger))",
                                    borderRadius: "var(--radius-xs, 4px)",
                                  }}
                                />
                              </div>
                              <span style={{ width: 130, textAlign: "right", fontSize: 11.5, fontWeight: 700, color: "var(--warning)", flexShrink: 0 }}>
                                {chartMetricMode === "ETB" ? `-${m.damagedETB.toLocaleString()} ETB` : `-${m.damagedQty} ${m.item.unit}`}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 2: 7-Day Daily Loss Trendline & Spoilage Root Cause Breakdown */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: 20, marginBottom: 24 }}>
              {/* Graph B: 7-Day Daily Loss Trajectory (SVG Area Chart) */}
              <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <TrendingDown size={18} style={{ color: "var(--danger)" }} />
                      <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                        7-Day Daily Loss Trajectory
                      </h3>
                    </div>
                  </div>

                  <div
                    style={{
                      padding: "4px 10px",
                      borderRadius: "var(--radius-sm)",
                      background: "rgba(239, 68, 68, 0.12)",
                      color: "var(--danger)",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {((lossSummary?.totalLossETB || 0) + (lossSummary?.totalDamagedCostETB || 0)).toLocaleString()} ETB 7-Day Total
                  </div>
                </div>

                {hoveredTrendPoint && (
                  <div
                    style={{
                      padding: "8px 12px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border)",
                      marginBottom: 12,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 12,
                    }}
                  >
                    <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                      Audit Date: <span style={{ color: "var(--accent)" }}>{hoveredTrendPoint.date}</span>
                    </span>
                    <div style={{ display: "flex", gap: 12 }}>
                      <span style={{ color: "var(--text-secondary)" }}>
                        Variance: <strong style={{ color: "var(--danger)" }}>{hoveredTrendPoint.varianceLossETB.toLocaleString()} ETB</strong>
                      </span>
                      <span style={{ color: "var(--text-secondary)" }}>
                        Damages: <strong style={{ color: "var(--warning)" }}>{hoveredTrendPoint.damagedETB.toLocaleString()} ETB</strong>
                      </span>
                      <span style={{ color: "var(--text-primary)" }}>
                        Total: <strong style={{ color: "var(--danger)" }}>{hoveredTrendPoint.totalLossETB.toLocaleString()} ETB</strong>
                      </span>
                    </div>
                  </div>
                )}

                {trendChartData ? (
                  <div style={{ position: "relative", width: "100%", overflowX: "auto" }}>
                    <svg
                      viewBox={`0 0 ${trendChartData.width} ${trendChartData.height}`}
                      style={{ width: "100%", height: 210, overflow: "visible" }}
                    >
                      <defs>
                        <linearGradient id="inventoryLossGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.45" />
                          <stop offset="85%" stopColor="#ef4444" stopOpacity="0.06" />
                          <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                        </linearGradient>
                      </defs>

                      {/* Grid Lines */}
                      {[0, 0.33, 0.66, 1].map((ratio, i) => {
                        const y = trendChartData.height - trendChartData.padY - ratio * (trendChartData.height - trendChartData.padY * 2);
                        const amount = Math.round(trendChartData.maxVal * ratio);
                        return (
                          <g key={i}>
                            <line
                              x1={trendChartData.padX}
                              y1={y}
                              x2={trendChartData.width - trendChartData.padX}
                              y2={y}
                              stroke="var(--border)"
                              strokeDasharray="4 4"
                              strokeOpacity="0.5"
                            />
                            <text
                              x={trendChartData.padX - 8}
                              y={y + 4}
                              textAnchor="end"
                              fill="var(--text-muted)"
                              fontSize="10"
                              fontWeight="500"
                            >
                              {amount} ETB
                            </text>
                          </g>
                        );
                      })}

                      {/* Shaded Area */}
                      <path d={trendChartData.areaPath} fill="url(#inventoryLossGrad)" />

                      {/* Trend Curve */}
                      <path
                        d={trendChartData.linePath}
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {/* Interactive Nodes */}
                      {trendChartData.coords.map((c, idx) => {
                        const isCurrentHover = hoveredTrendPoint?.date === c.point.date;
                        return (
                          <g
                            key={idx}
                            style={{ cursor: "pointer" }}
                            onMouseEnter={() => setHoveredTrendPoint(c.point)}
                            onMouseLeave={() => setHoveredTrendPoint(null)}
                          >
                            <circle
                              cx={c.x}
                              cy={c.y}
                              r={isCurrentHover ? 7 : 4.5}
                              fill={isCurrentHover ? "#fff" : "#ef4444"}
                              stroke="#ef4444"
                              strokeWidth={isCurrentHover ? 3 : 2}
                              style={{ transition: "all 0.15s ease" }}
                            />
                            {/* X-axis date text */}
                            <text
                              x={c.x}
                              y={trendChartData.height - 8}
                              textAnchor="middle"
                              fill={c.point.date === selectedDate ? "var(--accent)" : "var(--text-muted)"}
                              fontSize="10.5"
                              fontWeight={c.point.date === selectedDate ? "700" : "500"}
                            >
                              {c.point.date.slice(5)}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                ) : (
                  <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)", fontSize: 13 }}>
                    No trend data available for this range.
                  </div>
                )}
              </div>

              {/* Graph C: Damaged Root Cause Distribution Breakdown */}
              <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <AlertTriangle size={18} style={{ color: "var(--warning)" }} />
                      <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                        Waste & Spoilage Root Causes
                      </h3>
                    </div>
                  </div>

                  <div
                    style={{
                      padding: "4px 10px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--warning-subtle)",
                      color: "var(--warning)",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {(lossSummary?.totalDamagedCostETB || 0).toLocaleString()} ETB Damaged
                  </div>
                </div>

                {(!lossSummary || lossSummary.totalDamagedCostETB === 0) ? (
                  <div
                    style={{
                      textAlign: "center",
                      padding: "46px 20px",
                      background: "rgba(34, 197, 94, 0.05)",
                      border: "1px dashed rgba(34, 197, 94, 0.3)",
                      borderRadius: "var(--radius-md)",
                    }}
                  >
                    <CheckCircle2 size={32} style={{ color: "var(--success)", margin: "0 auto 10px" }} />
                    <div style={{ fontWeight: 700, color: "var(--success)", fontSize: 14 }}>
                      Zero Spoilage Incidents Declared
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    {lossSummary.reasonBreakdown.map((rb) => {
                      const reasonMeta = REASON_LABELS[rb.reason as DamageReason] || {
                        label: rb.reason,
                        color: "var(--text-secondary)",
                      };

                      return (
                        <div key={rb.reason}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <span style={{ width: 8, height: 8, borderRadius: "50%", background: reasonMeta.color }} />
                              <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-primary)" }}>
                                {reasonMeta.label}
                              </span>
                              <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                                ({rb.count} incident{rb.count === 1 ? "" : "s"})
                              </span>
                            </div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-primary)" }}>
                              {rb.costETB.toLocaleString()} ETB ({rb.percent}%)
                            </div>
                          </div>

                          <div style={{ width: "100%", height: 8, background: "var(--border-subtle)", borderRadius: "var(--radius-xs, 4px)", overflow: "hidden" }}>
                            <div
                              style={{
                                width: `${rb.percent}%`,
                                height: "100%",
                                background: reasonMeta.color,
                                borderRadius: "var(--radius-xs, 4px)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Section 3: Stock Valuation & Working Capital Distribution by Category */}
            <div className="card" style={{ padding: 22, border: "1px solid var(--border)", marginBottom: 24 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <PieChart size={18} style={{ color: "var(--accent)" }} />
                    <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                      Working Capital Distribution by Food & Beverage Category
                    </h3>
                  </div>
                </div>

                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--success)" }}>
                  Total On-Hand Capital: {totalInventoryValuationETB.toLocaleString()} ETB
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
                {categoryValuation.map((c) => {
                  const Icon = CATEGORY_ICONS[c.category] || Package;
                  return (
                    <div
                      key={c.category}
                      style={{
                        padding: "14px 16px",
                        background: "var(--bg-elevated)",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <Icon size={16} style={{ color: "var(--accent)" }} />
                          <strong style={{ fontSize: 13, color: "var(--text-primary)" }}>{c.label}</strong>
                        </div>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--accent)" }}>
                          {c.percent}%
                        </span>
                      </div>

                      <div style={{ width: "100%", height: 6, background: "var(--border-subtle)", borderRadius: "var(--radius-xs, 4px)", overflow: "hidden", marginBottom: 8 }}>
                        <div
                          style={{
                            width: `${c.percent}%`,
                            height: "100%",
                            background: "var(--accent)",
                            borderRadius: "var(--radius-xs, 4px)",
                          }}
                        />
                      </div>

                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--text-muted)" }}>
                        <span>{c.count} custom tracked item{c.count === 1 ? "" : "s"}</span>
                        <strong style={{ color: "var(--text-primary)" }}>{c.totalValuationETB.toLocaleString()} ETB</strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: End-of-Day Closing Sign-Off */}
        {activeTab === "CLOSING" && (
          <div>
            {closingReport && (
              <div
                style={{
                  padding: "14px 18px",
                  background: "rgba(34, 197, 94, 0.1)",
                  border: "1px solid rgba(34, 197, 94, 0.3)",
                  borderRadius: "var(--radius-md)",
                  marginBottom: 20,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <CheckCircle2 size={18} style={{ color: "var(--success)" }} />
                  <div>
                    <strong style={{ color: "var(--success)", fontSize: 13.5 }}>
                      Day Closed & Signed Off by {closingReport.closedBy}
                    </strong>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                      Verified on {formatEthiopianTime(closingReport.closedAt, "en")} • Closing counts rolled over to tomorrow's opening stock.
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: "right", display: "flex", gap: 16, alignItems: "center" }}>
                  <div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Operational Kitchen/Bar Usage:</div>
                    <strong style={{ fontSize: 15, color: "#f59e0b" }}>
                      {(closingReport.totalUsageCostETB || 0).toLocaleString()} ETB
                    </strong>
                  </div>
                  <div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Declared Spoilage / Loss:</div>
                    <strong style={{ fontSize: 15, color: (closingReport.totalDamagedCostETB || 0) > 0 ? "var(--danger)" : "var(--success)" }}>
                      {(closingReport.totalDamagedCostETB || 0).toLocaleString()} ETB
                    </strong>
                  </div>
                </div>
              </div>
            )}

            <div className="card" style={{ padding: 22, border: "1px solid var(--border)", marginBottom: 24 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                    {isOwner
                      ? locale === "am"
                        ? "የዕለት መዝጊያ የክምችት ኦዲት ሪፖርት"
                        : "Daily Closing Stock Audit Report"
                      : locale === "am"
                      ? "የዕለት መዝጊያ ክምችት ማስታረቂያ"
                      : "Daily Closing Stock Reconciler"}
                  </h3>
                  <InfoTooltip
                    title="Closing Stock Reconciliation"
                    titleAm="የቀን መዝጊያ ክምችት ማስታረቂያ"
                    description="The golden formula: Opening Stock + Intake - Spoilage - Closing Count = Kitchen Food Usage."
                    descriptionAm="የቀን ፍጆታ ቀመር፡ የመነሻ ክምችት + አዲስ የገባ - የተበላሸ - የቀን መጨረሻ ቆጠራ = የወጥ ቤት ፍጆታ።"
                    tip="Submit every evening to roll closing counts into tomorrow's opening stock."
                    tipAm="የዛሬው የመዝጊያ ቆጠራ በቀጥታ የነገ የመነሻ ክምችት ሆኖ ይተላለፋል።"
                    side="right"
                  />
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {/* 80/20 Fast Audit toggle — only shown when high-value items are configured */}
                  {items.some(i => (i as any).isHighValue) && (
                    <button
                      type="button"
                      onClick={() => setQuickAudit8020(q => !q)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "6px 14px",
                        borderRadius: "var(--radius-sm)",
                        border: quickAudit8020 ? "1px solid #f59e0b" : "1px solid var(--border)",
                        background: quickAudit8020 ? "rgba(245,158,11,0.12)" : "var(--bg-elevated)",
                        color: quickAudit8020 ? "#f59e0b" : "var(--text-secondary)",
                        fontWeight: 700,
                        fontSize: 12.5,
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <Star size={13} />
                      <span>
                        {quickAudit8020
                          ? locale === "am" ? "ሁሉ አሳይ" : "Show All"
                          : locale === "am" ? "80/20 ቀለል ኦዲት" : "80/20 Fast Audit"}
                      </span>
                    </button>
                  )}

                  {!isOwner && (
                    <button
                      type="button"
                      onClick={() => setShowIntakeModal(true)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "6px 14px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--success)",
                        background: "rgba(34, 197, 94, 0.08)",
                        color: "var(--success)",
                        fontWeight: 600,
                        fontSize: 12.5,
                        cursor: "pointer",
                      }}
                    >
                      <Truck size={13} />
                      <span>{locale === "am" ? "ገቢ ግዢ ዘጋቢ" : "Record Intake"}</span>
                    </button>
                  )}

                  {!isOwner && items.length > 0 && (
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: "var(--text-muted)",
                        background: "var(--bg-elevated)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-sm)",
                        padding: "4px 8px",
                      }}
                    >
                      <Keyboard size={13} style={{ color: "var(--accent)" }} />
                      <span>{locale === "am" ? "Enter / ↓ / ↑ ፈጣን" : "Enter / ↓ / ↑ Advance"}</span>
                    </div>
                  )}
                </div>
              </div>

              {items.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
                  {locale === "am"
                    ? "እስካሁን የተመዘገበ የክምችት ዕቃ የለም። የሚከታተሉትን እቃዎች ለመመዝገብ 'የሚከታተል እቃ ጨምር' የሚለውን ይጫኑ።"
                    : "No inventory items defined yet. Click \"Add Tracked Item\" to start tracking your hotel supplies."}
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)", textAlign: "left" }}>
                        <th style={{ padding: "10px 12px" }}>{locale === "am" ? "ዕቃ" : "Item"}</th>
                        <th style={{ padding: "10px 12px" }}>{locale === "am" ? "የአንዱ ዋጋ" : "Unit Cost"}</th>
                        <th style={{ padding: "10px 12px" }}>{locale === "am" ? "የመነሻ ክምችት" : "Opening"}</th>
                        <th style={{ padding: "10px 12px" }}>{locale === "am" ? "የገባ" : "Intake"}</th>
                        <th style={{ padding: "10px 12px" }}>{locale === "am" ? "የተበላሸ" : "Damaged"}</th>
                        <th style={{ padding: "10px 12px" }}>{locale === "am" ? "የቀን መጨረሻ ቆጠራ" : "Closing"}</th>
                        <th style={{ padding: "10px 12px" }}>{locale === "am" ? "ፍጆታ" : "Usage"}</th>
                        <th style={{ padding: "10px 12px" }}>
                          <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                            <Target size={12} />
                            {locale === "am" ? "ያልተብራራ ልዩነት" : "Unexplained Variance"}
                          </span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(quickAudit8020 ? items.filter(i => (i as any).isHighValue) : items).map((it, idx) => {
                        const inputs = closingInputs[it.id] || { closingCountLeft: "0", deliveryIntake: "0" };
                        const intake = parseFloat(inputs.deliveryIntake) || 0;
                        const closing = parseFloat(inputs.closingCountLeft) || 0;
                        const damagedQty = damages
                           .filter((d) => d.itemId === it.id)
                           .reduce((acc, d) => acc + d.quantity, 0);

                        const available = it.currentStock + intake - damagedQty;
                        const variance = Math.max(0, Math.round((available - closing) * 100) / 100);
                        const isHighVariance = it.currentStock > 0 && variance > (it.currentStock * 0.25);
                        const varianceCostETB = Math.round(variance * it.unitCostETB);

                        return (
                          <tr key={it.id} style={{ borderBottom: "1px solid var(--border-subtle)", background: isHighVariance ? "var(--warning-subtle)" : undefined }}>
                            <td style={{ padding: "12px" }}>
                              <strong style={{ color: "var(--text-primary)" }}>{it.name}</strong>
                              {isHighVariance && (
                                <span style={{ marginLeft: 6, display: "inline-flex", alignItems: "center", gap: 4 }}>
                                  <span style={{ fontSize: 10.5, color: "var(--warning)", fontWeight: 600 }}>
                                    (High Variance)
                                  </span>
                                  <InfoTooltip
                                    title="Discrepancy Audit Trigger"
                                    titleAm="ከፍተኛ የክምችት ልዩነት"
                                    description="Variance exceeds 25% of starting stock. Check if kitchen prep error or unrecorded delivery intake occurred."
                                    descriptionAm="ልዩነቱ ከመነሻው 25% በልጧል። ያልተመዘገበ ብክነት ወይም የተሳሳተ ቆጠራ መኖሩን ያረጋግጡ።"
                                    side="top"
                                    iconType="info"
                                  />
                                </span>
                              )}
                            </td>
                            <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                              {it.unitCostETB} ETB / {it.unit}
                            </td>
                            <td style={{ padding: "12px", color: "var(--text-primary)", fontWeight: 600 }}>
                              {it.currentStock} {it.unit}
                            </td>
                            <td style={{ padding: "12px" }}>
                              {isOwner ? (
                                <span style={{ fontSize: 13, color: "var(--text-primary)", fontWeight: 600 }}>
                                  {inputs.deliveryIntake} {it.unit}
                                </span>
                              ) : (
                                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                  <input
                                    id={`intake-input-${idx}`}
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    value={inputs.deliveryIntake}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === "ArrowDown") {
                                        e.preventDefault();
                                        document.getElementById(`intake-input-${idx + 1}`)?.focus();
                                      } else if (e.key === "ArrowUp") {
                                        e.preventDefault();
                                        document.getElementById(`intake-input-${idx - 1}`)?.focus();
                                      }
                                    }}
                                    onChange={(e) =>
                                      setClosingInputs((prev) => ({
                                        ...prev,
                                        [it.id]: { ...inputs, deliveryIntake: e.target.value },
                                      }))
                                    }
                                    style={{
                                      width: 80,
                                      padding: "6px 10px",
                                      borderRadius: "var(--radius-sm)",
                                      border: "1px solid var(--border)",
                                      background: "var(--bg-elevated)",
                                      color: "var(--text-primary)",
                                      fontSize: 13,
                                      fontVariantNumeric: "tabular-nums",
                                    }}
                                  />
                                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{it.unit}</span>
                                </div>
                              )}
                            </td>
                            <td style={{ padding: "12px", color: "var(--text-primary)", fontWeight: 600 }}>
                              {damagedQty} {it.unit}
                            </td>
                            <td style={{ padding: "12px" }}>
                              {isOwner ? (
                                <span style={{ fontSize: 13, color: "var(--text-primary)", fontWeight: 700 }}>
                                  {inputs.closingCountLeft} {it.unit}
                                </span>
                              ) : (
                                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                  <input
                                    id={`closing-input-${idx}`}
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    value={inputs.closingCountLeft}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === "ArrowDown") {
                                        e.preventDefault();
                                        document.getElementById(`closing-input-${idx + 1}`)?.focus();
                                      } else if (e.key === "ArrowUp") {
                                        e.preventDefault();
                                        document.getElementById(`closing-input-${idx - 1}`)?.focus();
                                      }
                                    }}
                                    onChange={(e) =>
                                      setClosingInputs((prev) => ({
                                        ...prev,
                                        [it.id]: { ...inputs, closingCountLeft: e.target.value },
                                      }))
                                    }
                                    style={{
                                      width: 90,
                                      padding: "6px 10px",
                                      borderRadius: "var(--radius-sm)",
                                      border: isHighVariance ? "1px solid var(--warning)" : "1px solid var(--border)",
                                      background: "var(--bg-elevated)",
                                      color: "var(--text-primary)",
                                      fontWeight: 600,
                                      fontSize: 13,
                                      fontVariantNumeric: "tabular-nums",
                                    }}
                                  />
                                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{it.unit}</span>
                                </div>
                              )}
                            </td>
                            <td style={{ padding: "12px", color: isHighVariance ? "var(--warning)" : "var(--text-primary)", fontWeight: 600 }}>
                              {variance} {it.unit}
                            </td>
                            <td style={{ padding: "12px" }}>
                              {variance > 0 ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 4,
                                      padding: "3px 8px",
                                      borderRadius: 20,
                                      fontSize: 11,
                                      fontWeight: 700,
                                      background: isHighVariance ? "rgba(239,68,68,0.12)" : "rgba(245,158,11,0.12)",
                                      color: isHighVariance ? "var(--danger)" : "#f59e0b",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {isHighVariance ? "SHRINKAGE" : "MINOR"}
                                  </span>
                                  <span style={{ fontSize: 11.5, fontWeight: 700, color: isHighVariance ? "var(--danger)" : "var(--text-secondary)" }}>
                                    {varianceCostETB.toLocaleString()} ETB
                                  </span>
                                </div>
                              ) : (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    padding: "3px 8px",
                                    borderRadius: 20,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    background: "rgba(34,197,94,0.10)",
                                    color: "var(--success)",
                                  }}
                                >
                                  BALANCED
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Notes & Submit Sign-off */}
              {isOwner ? (
                <div style={{ marginTop: 24, borderTop: "1px solid var(--border)", paddingTop: 18 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6 }}>
                    {locale === "am" ? "የፈረቃ አስተዳዳሪ የቀን መዝጊያ ማስታወሻ / ማብራሪያ:" : "Shift Manager Closing Remarks / Waste Explanations:"}
                  </label>
                  <div
                    style={{
                      padding: "12px 16px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border)",
                      fontSize: 13,
                      color: closingNotes ? "var(--text-primary)" : "var(--text-muted)",
                      fontStyle: closingNotes ? "normal" : "italic",
                    }}
                  >
                    {closingNotes || (locale === "am" ? "ለዚህ ቀን ምንም ማስታወሻ አልተመዘገበም።" : "No closing remarks logged by the shift manager for this audit date.")}
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: 24, borderTop: "1px solid var(--border)", paddingTop: 18 }}>
                  <label style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-primary)", display: "block", marginBottom: 6 }}>
                    {locale === "am" ? "የፈረቃ አስተዳዳሪ የቀን መዝጊያ ማስታወሻ / ማብራሪያ:" : "Manager Closing Remarks / Waste Explanations:"}
                  </label>
                  <textarea
                    value={closingNotes}
                    onChange={(e) => setClosingNotes(e.target.value)}
                    placeholder={locale === "am" ? "ለምሳሌ፡ ፍሪጅ ውስጥ 5 ኪሎ ጥሬ ሥጋ ቀርቷል፣ 12 ኪሎ ቡና በደረሰኝ ገቢ ተደርጓል..." : "e.g. 5kg raw beef left in freezer #2, morning coffee intake 12kg verified against supplier receipt..."}
                    rows={2}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "var(--radius-sm)",
                      border: "1px solid var(--border)",
                      background: "var(--bg-elevated)",
                      color: "var(--text-primary)",
                      fontSize: 13,
                      marginBottom: 16,
                    }}
                  />

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={submittingClosing || items.length === 0}
                      onClick={handleSubmitClosing}
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <FileCheck size={16} />
                      <span>
                        {submittingClosing
                          ? locale === "am"
                            ? "በማረጋገጥ ላይ..."
                            : "Verifying & Saving..."
                          : locale === "am"
                          ? "የቀን መዝጊያውን አጽድቅ"
                          : "Submit End-of-Day Closing Sign-Off"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Damaged & Spoilage Logs */}
        {activeTab === "DAMAGES" && (
          <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {isOwner
                    ? locale === "am"
                      ? "የተበላሸ እና የባከነ ዕቃ ኦዲት"
                      : "Damaged & Spoilage Incident Audit"
                    : locale === "am"
                    ? "የተመዘገቡ የብልሽት እና የብክነት ክስተቶች"
                    : "Declared Damaged & Spoilage Incidents"}
                </h3>
              </div>
              {!isOwner && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowDamageModal(true)}
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Plus size={15} />
                  <span>{locale === "am" ? "አዲስ ብልሽት መዝግብ" : "Log New Damage"}</span>
                </button>
              )}
            </div>

            {damages.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
                {locale === "am"
                  ? `ለ${selectedDate} የተመዘገበ ብክነት ወይም ብልሽት የለም። ዜሮ ኪሳራ ተረጋግጧል።`
                  : `No damaged or spoiled stock recorded for ${selectedDate}. Zero loss declared.`}
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)", textAlign: "left" }}>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "ዕቃ" : "Item"}</th>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "መጠን" : "Quantity"}</th>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "ምክንያት" : "Reason"}</th>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "ኪሳራ (ብር)" : "Loss (ETB)"}</th>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "ማስታወሻ" : "Notes"}</th>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "የመዘገበው" : "Logged By"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {damages.map((dmg) => {
                      return (
                        <tr key={dmg.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                          <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                            {dmg.itemName}
                          </td>
                          <td style={{ padding: "12px", color: "var(--text-primary)", fontWeight: 600 }}>
                            {dmg.quantity} {dmg.unit}
                          </td>
                          <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                            {getReasLabel(dmg.reason)}
                          </td>
                          <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                            {dmg.estimatedCostETB.toLocaleString()} ETB
                          </td>
                          <td style={{ padding: "12px", color: "var(--text-secondary)", fontSize: 12 }}>
                            {dmg.notes || "—"}
                          </td>
                          <td style={{ padding: "12px", color: "var(--text-muted)", fontSize: 12 }}>
                            {dmg.recordedBy}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Custom Tracked Items Catalog */}
        {activeTab === "CATALOG" && (
          <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {isOwner
                    ? locale === "am"
                      ? "የክምችት ዋጋ እና አቅርቦቶች ሪፖርት"
                      : "Stock Valuation & Supplies Report"
                    : locale === "am"
                    ? "ልዩ የሚከታተሉ ከፍተኛ ወጪ ዕቃዎች"
                    : "Custom High-Cost Tracked Items"}
                </h3>
              </div>
              {!isOwner && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setEditingItem(null);
                    setItemForm({
                      name: "",
                      category: "MEAT",
                      unit: "KG",
                      unitCostETB: "",
                      currentStock: "",
                      minAlertThreshold: "",
                      isHighValue: false,
                    });
                    setShowItemModal(true);
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Plus size={15} />
                  <span>{locale === "am" ? "ዕቃ ጨምር" : "Add Item"}</span>
                </button>
              )}
            </div>

            {isOwner && items.length > 0 && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 14,
                  marginBottom: 20,
                }}
              >
                <div style={{ background: "var(--bg-elevated)", padding: "14px 18px", borderRadius: "var(--radius-md)", border: "1px solid var(--border)" }}>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500 }}>
                    {locale === "am" ? "ጠቅላላ የተመዘገቡ አቅርቦቶች" : "Total Registered Supplies"}
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-primary)", marginTop: 2 }}>{items.length}</div>
                </div>
                <div style={{ background: "var(--bg-elevated)", padding: "14px 18px", borderRadius: "var(--radius-md)", border: "1px solid var(--border)" }}>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500 }}>
                    {locale === "am" ? "በእጅ ላይ ያለ ጠቅላላ የክምችት ዋጋ" : "Total On-Hand Inventory Valuation"}
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-primary)", marginTop: 2 }}>
                    {items.reduce((acc, it) => acc + (it.currentStock * it.unitCostETB), 0).toLocaleString()} ETB
                  </div>
                </div>
              </div>
            )}

            {items.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
                {isOwner
                  ? locale === "am"
                    ? "እስካሁን በመረጃ ቋቱ የተመዘገበ የክምችት ዕቃ የለም።"
                    : "No inventory items registered in the database yet. Shift manager has not configured any tracked goods."
                  : locale === "am"
                  ? "እስካሁን የተጨመረ ዕቃ የለም። የሚከታተሉትን እቃዎች ለመመዝገብ 'ዕቃ ጨምር' የሚለውን ይጫኑ።"
                  : "No custom inventory items added yet. Click \"Add Item\" to configure your tracked goods."}
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)", textAlign: "left" }}>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "ዕቃ" : "Item"}</th>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "ምድብ" : "Category"}</th>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "መለኪያ" : "Unit"}</th>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "የአንዱ ዋጋ" : "Unit Cost"}</th>
                      <th style={{ padding: "10px 12px" }}>{locale === "am" ? "ያለ ክምችት" : "On-Hand Stock"}</th>
                      <th style={{ padding: "10px 12px", textAlign: "right" }}>
                        {isOwner ? (locale === "am" ? "የሀብት ዋጋ" : "Asset Value") : (locale === "am" ? "እርምጃዎች" : "Actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it) => {
                      return (
                        <tr key={it.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                          <td style={{ padding: "12px" }}>
                            <strong style={{ color: "var(--text-primary)" }}>{it.name}</strong>
                          </td>
                          <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                            {getCatLabel(it.category)}
                          </td>
                          <td style={{ padding: "12px", color: "var(--text-muted)" }}>
                            {it.unit}
                          </td>
                          <td style={{ padding: "12px", color: "var(--text-primary)" }}>
                            {it.unitCostETB.toLocaleString()} ETB
                          </td>
                          <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                            {it.currentStock} {it.unit}
                          </td>
                          <td style={{ padding: "12px", textAlign: "right" }}>
                            {isOwner ? (
                              <strong style={{ color: "var(--text-primary)" }}>
                                {(it.currentStock * it.unitCostETB).toLocaleString()} ETB
                              </strong>
                            ) : (
                              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => {
                                    setEditingItem(it);
                                    setItemForm({
                                      name: it.name,
                                      category: it.category,
                                      unit: it.unit,
                                      unitCostETB: String(it.unitCostETB),
                                      currentStock: String(it.currentStock),
                                      minAlertThreshold: String(it.minAlertThreshold),
                                      isHighValue: (it as any).isHighValue || false,
                                    });
                                    setShowItemModal(true);
                                  }}
                                  style={{ padding: "4px 8px" }}
                                  title={t("edit")}
                                >
                                  <Edit3 size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleDeleteItem(it.id)}
                                  style={{ padding: "4px 8px", color: "var(--danger)" }}
                                  title={t("delete")}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal: Add/Edit Tracked Item */}
      {showItemModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(8, 11, 20, 0.85)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 480, width: "100%", padding: 24, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                {editingItem
                  ? locale === "am"
                    ? "የሚከታተል ዕቃ አርትዕ"
                    : "Edit Tracked Stock Item"
                  : locale === "am"
                  ? "አዲስ የሚከታተል ዕቃ"
                  : "New Tracked Cost Item"}
              </h3>
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveItem}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {locale === "am" ? "የዕቃ ስም" : "Item Name"}
                  </label>
                  <input
                    type="text"
                    required
                    value={itemForm.name}
                    onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                    className="form-input"
                    placeholder={locale === "am" ? "የዕቃውን ስም ያስገቡ (ለምሳሌ፡ ዘይት፣ ዱቄት፣ ወይን)" : "Enter item name (e.g. Cooking Oil, Flour, Wine)"}
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "ምድብ" : "Category"}
                    </label>
                    <select
                      value={itemForm.category}
                      onChange={(e) => setItemForm({ ...itemForm, category: e.target.value as InventoryCategory })}
                      className="form-input"
                    >
                      <option value="MEAT">{getCatLabel("MEAT")}</option>
                      <option value="DAIRY">{getCatLabel("DAIRY")}</option>
                      <option value="COFFEE">{getCatLabel("COFFEE")}</option>
                      <option value="COOKING_OIL">{getCatLabel("COOKING_OIL")}</option>
                      <option value="BEVERAGE">{getCatLabel("BEVERAGE")}</option>
                      <option value="PRODUCE">{getCatLabel("PRODUCE")}</option>
                      <option value="OTHER">{getCatLabel("OTHER")}</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "መለኪያ ክፍል" : "Unit of Measure"}
                    </label>
                    <select
                      value={itemForm.unit}
                      onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value as InventoryUnit })}
                      className="form-input"
                    >
                      <option value="KG">{locale === "am" ? "ኪሎግራም (ኪ.ግ)" : "Kilograms (KG)"}</option>
                      <option value="LITERS">{locale === "am" ? "ሊትር (ሊ)" : "Liters (L)"}</option>
                      <option value="BOTTLES">{locale === "am" ? "ጠርሙስ" : "Bottles"}</option>
                      <option value="PIECES">{locale === "am" ? "ቁራጭ / ፍሬ" : "Pieces"}</option>
                      <option value="SACKS">{locale === "am" ? "ጆንያ / ከረጢት" : "Sacks / Bags"}</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "የአንዱ መግዣ ዋጋ (ብር)" : "Unit Cost (ETB)"}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      required
                      value={itemForm.unitCostETB}
                      onChange={(e) => setItemForm({ ...itemForm, unitCostETB: e.target.value })}
                      className="form-input"
                      placeholder="e.g. 550"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "አሁን ያለ ቀሪ ክምችት" : "Current Stock On Hand"}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={itemForm.currentStock}
                      onChange={(e) => setItemForm({ ...itemForm, currentStock: e.target.value })}
                      className="form-input"
                      placeholder="e.g. 20"
                    />
                  </div>
                </div>

                {/* High-Value 80/20 Audit flag */}
                <label
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    padding: "12px 14px",
                    background: itemForm.isHighValue ? "rgba(245,158,11,0.08)" : "var(--bg-elevated)",
                    border: itemForm.isHighValue ? "1px solid rgba(245,158,11,0.4)" : "1px solid var(--border)",
                    borderRadius: "var(--radius-sm)",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={itemForm.isHighValue}
                    onChange={(e) => setItemForm({ ...itemForm, isHighValue: e.target.checked })}
                    style={{ marginTop: 2, accentColor: "#f59e0b" }}
                  />
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: itemForm.isHighValue ? "#f59e0b" : "var(--text-primary)", display: "flex", alignItems: "center", gap: 5 }}>
                      <Star size={12} />
                      {locale === "am" ? "ከፍተኛ ዋጋ ያለው (80/20 ፈጣን ኦዲት)" : "High-Value Item (80/20 Fast Audit)"}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                      {locale === "am"
                        ? "ለሥጋ፣ ቡና፣ ወተት፣ ዘይት፣ ኢንጀራ ወይም ቢራ ምልክት ያድርጉ — ሁሉም ዋጋ ዎቻቸው 80% ወጪዎን ናቸው"
                        : "Flag for Meat, Coffee, Milk, Oil, Injera, Beer — these 5-6 items drive 80% of your COGS"}
                    </div>
                  </div>
                </label>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 14 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowItemModal(false)}>
                    {t("cancel")}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingItem}>
                    {savingItem
                      ? locale === "am"
                        ? "በማስቀመጥ ላይ..."
                        : "Saving..."
                      : editingItem
                      ? locale === "am"
                        ? "ለውጦችን አስቀምጥ"
                        : "Update Item"
                      : locale === "am"
                      ? "ወደ ካታሎግ ጨምር"
                      : "Add to Catalog"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Delivery Intake (WAC Costing) */}
      {showIntakeModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(8, 11, 20, 0.85)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 520, width: "100%", padding: 24, border: "1px solid var(--success)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Truck size={18} style={{ color: "var(--success)" }} />
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {locale === "am" ? "የገቢ ጭነት ምዝገባ (WAC ዋጋ)" : "Record Delivery Intake (WAC Costing)"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIntakeModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            {/* WAC explanation banner */}
            <div style={{ padding: "10px 14px", background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", borderRadius: "var(--radius-sm)", marginBottom: 18, fontSize: 12, color: "var(--text-secondary)" }}>
              {locale === "am"
                ? "Moving Weighted Average Costing (WAC): አዲሱ ዋጋ = (ያለ ክምችት × የቀድሞ ዋጋ + አዲስ ጭነት × አዲስ ዋጋ) ÷ ድምር ክምችት"
                : "Moving Weighted Average Costing: new unit cost = (on-hand stock × old cost + delivery qty × delivery cost) ÷ total stock"}
            </div>

            <form onSubmit={handleRecordIntake}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

                {/* Item selection */}
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {locale === "am" ? "የሚገባ ዕቃ" : "Item Received"}
                  </label>
                  <select
                    required
                    value={intakeForm.itemId}
                    onChange={(e) => {
                      const found = items.find(i => i.id === e.target.value);
                      setIntakeForm({ ...intakeForm, itemId: e.target.value, unitCostETB: found ? String(found.unitCostETB) : "" });
                    }}
                    className="form-input"
                  >
                    <option value="">{locale === "am" ? "-- ዕቃ ይምረጡ --" : "-- Select item --"}</option>
                    {items.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name} — {locale === "am" ? "አሁን ያለ:" : "On-hand:"} {i.currentStock} {i.unit} @ {i.unitCostETB} ETB
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "የገባ መጠን" : "Delivery Quantity"}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      required
                      value={intakeForm.quantity}
                      onChange={(e) => setIntakeForm({ ...intakeForm, quantity: e.target.value })}
                      className="form-input"
                      placeholder="e.g. 25"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "አዲስ የመግዣ ዋጋ (ብር/ክፍል)" : "Delivery Unit Cost (ETB)"}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      required
                      value={intakeForm.unitCostETB}
                      onChange={(e) => setIntakeForm({ ...intakeForm, unitCostETB: e.target.value })}
                      className="form-input"
                      placeholder="e.g. 580"
                    />
                  </div>
                </div>

                {/* Live WAC Preview */}
                {intakeForm.itemId && intakeForm.quantity && intakeForm.unitCostETB && (() => {
                  const found = items.find(i => i.id === intakeForm.itemId);
                  if (!found) return null;
                  const qty = parseFloat(intakeForm.quantity) || 0;
                  const cost = parseFloat(intakeForm.unitCostETB) || 0;
                  const totalStock = found.currentStock + qty;
                  const newWAC = totalStock > 0
                    ? ((found.currentStock * found.unitCostETB + qty * cost) / totalStock)
                    : cost;
                  const costDiff = newWAC - found.unitCostETB;
                  return (
                    <div style={{ padding: "12px 14px", background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        Live WAC Preview
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                        <div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{locale === "am" ? "የቀድሞ ዋጋ" : "Old Cost"}</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-secondary)" }}>{found.unitCostETB.toFixed(2)} ETB</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{locale === "am" ? "አዲስ WAC ዋጋ" : "New WAC Cost"}</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--success)" }}>{newWAC.toFixed(2)} ETB</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{locale === "am" ? "ለውጥ" : "Change"}</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: costDiff > 0 ? "var(--danger)" : costDiff < 0 ? "var(--success)" : "var(--text-muted)" }}>
                            {costDiff > 0 ? "+" : ""}{costDiff.toFixed(2)} ETB
                          </div>
                        </div>
                      </div>
                      <div style={{ marginTop: 8, fontSize: 11.5, color: "var(--text-muted)" }}>
                        {locale === "am" ? "ጠቅላላ ድምር ክምችት:" : "Total stock after:"} {totalStock.toFixed(2)} {found.unit}
                      </div>
                    </div>
                  );
                })()}

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "አቅራቢ ስም (አማራጭ)" : "Supplier Name (optional)"}
                    </label>
                    <input
                      type="text"
                      value={intakeForm.supplierName}
                      onChange={(e) => setIntakeForm({ ...intakeForm, supplierName: e.target.value })}
                      className="form-input"
                      placeholder={locale === "am" ? "ለምሳሌ፡ አቶ ሀብቴ ቄራ" : "e.g. Habtie Butchery"}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "የደረሰኝ ቁጥር (አማራጭ)" : "Invoice # (optional)"}
                    </label>
                    <input
                      type="text"
                      value={intakeForm.invoiceNumber}
                      onChange={(e) => setIntakeForm({ ...intakeForm, invoiceNumber: e.target.value })}
                      className="form-input"
                      placeholder="INV-2024-001"
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {locale === "am" ? "ማስታወሻ (አማራጭ)" : "Notes (optional)"}
                  </label>
                  <input
                    type="text"
                    value={intakeForm.notes}
                    onChange={(e) => setIntakeForm({ ...intakeForm, notes: e.target.value })}
                    className="form-input"
                    placeholder={locale === "am" ? "ለምሳሌ፡ ጠዋት 7 ሰዓት ደረሰ፣ ጥሩ ሁኔታ" : "e.g. Arrived 7am, good condition"}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowIntakeModal(false)}>
                    {t("cancel")}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={intakeLoading} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Truck size={14} />
                    <span>
                      {intakeLoading
                        ? locale === "am" ? "በማስቀመጥ ላይ..." : "Recording..."
                        : locale === "am" ? "ጭነቱን አረጋግጥ" : "Confirm Delivery"}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Log Damaged Stock */}
      {showDamageModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(8, 11, 20, 0.85)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 480, width: "100%", padding: 24, border: "1px solid var(--danger)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <AlertTriangle size={18} style={{ color: "var(--danger)" }} />
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {locale === "am" ? "የተበላሸ ወይም የባከነ ዕቃ መዝግብ" : "Log Damaged or Spoilage Stock"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDamageModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRecordDamage}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {locale === "am" ? "የተበላሸ ዕቃ ይምረጡ" : "Select Damaged Inventory Item"}
                  </label>
                  <select
                    required
                    value={damageForm.itemId}
                    onChange={(e) => setDamageForm({ ...damageForm, itemId: e.target.value })}
                    className="form-input"
                  >
                    <option value="">
                      {locale === "am" ? "-- የሚከታተለውን ዕቃ ይምረጡ --" : "-- Choose tracked item --"}
                    </option>
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.unit}) — {i.unitCostETB} ETB/{i.unit}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "የባከነ / የተበላሸ መጠን" : "Quantity Wasted / Spoiled"}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      required
                      value={damageForm.quantity}
                      onChange={(e) => setDamageForm({ ...damageForm, quantity: e.target.value })}
                      className="form-input"
                      placeholder="e.g. 2.5"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {locale === "am" ? "የብልሽት ምክንያት" : "Mandatory Reason Code"}
                    </label>
                    <select
                      value={damageForm.reason}
                      onChange={(e) => setDamageForm({ ...damageForm, reason: e.target.value as DamageReason })}
                      className="form-input"
                    >
                      <option value="EXPIRED_SPOILED">{getReasLabel("EXPIRED_SPOILED")}</option>
                      <option value="POWER_OUTAGE">{getReasLabel("POWER_OUTAGE")}</option>
                      <option value="COOKING_ERROR">{getReasLabel("COOKING_ERROR")}</option>
                      <option value="DROPPED_BROKEN">{getReasLabel("DROPPED_BROKEN")}</option>
                      <option value="SUPPLIER_DEFECT">{getReasLabel("SUPPLIER_DEFECT")}</option>
                      <option value="OTHER">{getReasLabel("OTHER")}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {locale === "am" ? "የብልሽት ማብራሪያ / ማስታወሻ" : "Incident Explanation / Notes"}
                  </label>
                  <textarea
                    rows={2}
                    value={damageForm.notes}
                    onChange={(e) => setDamageForm({ ...damageForm, notes: e.target.value })}
                    className="form-input"
                    placeholder={locale === "am" ? "ለምሳሌ፡ ሌሊት 9 ሰዓት ፍሪጅ ጠፍቶ 4 ካርቶን ወተት ጎምዝዟል..." : "e.g. Walk-in chiller tripped at 3am, 4 cartons of milk soured before morning shift."}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 14 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowDamageModal(false)}>
                    {t("cancel")}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingDamage} style={{ background: "var(--danger)", borderColor: "var(--danger)" }}>
                    {savingDamage
                      ? locale === "am"
                        ? "በመመዝገብ ላይ..."
                        : "Logging..."
                      : locale === "am"
                      ? "ብክነቱን አረጋግጥ"
                      : "Confirm Waste Record"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Offline Banner for Walk-in Coolers & Cellars */}
      {!isOnline && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 24,
            left: "50%",
            transform: "translateX(-50%)",
            background: "var(--warning)",
            color: "var(--text-inverse)",
            padding: "10px 20px",
            borderRadius: "var(--radius-md)",
            fontSize: 13,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: 10,
            zIndex: 9999,
          }}
        >
          <AlertCircle size={18} />
          <span>
            {locale === "am"
              ? "ከመስመር ውጭ ነዎት (Offline) — ለውጦች ተይዘዋል፤ ግንኙነት ሲመለስ ይመሳሰላሉ።"
              : "Offline Mode — Working locally. Changes will sync when connectivity resumes."}
          </span>
        </div>
      )}

      {/* Ephemeral Toast Snackbar with Reversible Undo */}
      {toast && (
        <div
          role="alert"
          style={{
            position: "fixed",
            bottom: isOnline ? 24 : 70,
            right: 24,
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-md)",
            padding: "14px 18px",
            display: "flex",
            alignItems: "center",
            gap: 14,
            maxWidth: 420,
            zIndex: 9998,
          }}
        >
          {toast.type === "error" ? (
            <AlertCircle size={18} style={{ color: "var(--danger)", flexShrink: 0 }} />
          ) : (
            <CheckCircle2 size={18} style={{ color: "var(--success)", flexShrink: 0 }} />
          )}
          <span style={{ fontSize: 13, color: "var(--text-primary)", fontWeight: 500, flex: 1 }}>
            {toast.text}
          </span>
          {toast.action && (
            <button
              type="button"
              onClick={toast.action.onClick}
              style={{
                background: "var(--accent-subtle)",
                border: "1px solid var(--accent)",
                color: "var(--accent)",
                padding: "4px 10px",
                borderRadius: "var(--radius-sm)",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--text-muted)",
              cursor: "pointer",
              padding: 2,
              display: "flex",
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}

