"use client";

import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Search,
  Leaf,
  UtensilsCrossed,
  Languages,
  Share2,
  Check,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  X,
  Coffee,
  Wine,
  Flame,
  Plus,
  Receipt,
  ArrowRight,
  RefreshCw,
  Bell,
  Droplets,
  DollarSign,
  BedDouble,
  Star,
  Sparkles,
  Gift,
} from "lucide-react";
import CustomerReviewsModal, { ReviewStats } from "./reviews-modal";
import LuckySpinModal from "@/components/lucky-spin-modal";
import { CustomerMenuSkeleton } from "@/components/skeletons";
import ThemeToggle from "@/components/theme-toggle";
import { useTheme } from "@/components/theme-provider";
import { getMenuBackgroundStyle, MenuPatternId } from "@/lib/features/menu-patterns";

interface MenuItem {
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
}

interface RestaurantInfo {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  branding?: {
    primaryColor?: string;
    tagline?: string;
    menuBgColor?: string;
    menuBgOpacity?: number;
    menuBgPattern?: string;
    menuPatternCount?: number;
  };
}

interface DigitalReceipt {
  txRef: string;
  orderNumber: number;
  tableNumber: number;
  tableName: string;
  cafeName: string;
  customerPhone: string;
  customerName: string;
  paymentMethod: string;
  items: {
    nameEn: string;
    nameAm?: string;
    quantity: number;
    priceETB: number;
    lineTotal: number;
  }[];
  subtotalETB: number;
  vatAmountETB: number;
  tipAmountETB: number;
  totalETB: number;
  paidAt: string;
}

const CATEGORIES = [
  { id: "ALL", labelEn: "All Items", labelAm: "ሁሉም", icon: UtensilsCrossed },
  { id: "TIBS", labelEn: "Tibs & Meat", labelAm: "ጥብስ እና ስጋ", icon: Flame },
  { id: "WOT", labelEn: "Wot & Stews", labelAm: "ወጥ እና አልጫ", icon: UtensilsCrossed },
  { id: "FASTING", labelEn: "Fasting", labelAm: "የጾም ምግቦች", icon: Leaf },
  { id: "BEVERAGE", labelEn: "Beverages", labelAm: "መጠጦች", icon: Wine },
  { id: "COFFEE", labelEn: "Coffee & Tea", labelAm: "ቡና እና ሻይ", icon: Coffee },
  { id: "EXTRAS", labelEn: "Sides & Extras", labelAm: "ተጨማሪዎች", icon: Plus },
];

export default function PublicMenuClient({
  slug,
  initialRestaurant,
  initialItems = [],
  initialIsFastingDay = false,
}: {
  slug: string;
  initialRestaurant?: RestaurantInfo | null;
  initialItems?: MenuItem[];
  initialIsFastingDay?: boolean;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const urlTableParam = searchParams.get("table");
  const [selectedTable, setSelectedTable] = useState<string>(urlTableParam || "");
  const [showTableModal, setShowTableModal] = useState(false);
  const [tempTableInput, setTempTableInput] = useState(urlTableParam || "");

  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(initialRestaurant || null);
  const [items, setItems] = useState<MenuItem[]>(initialItems || []);
  const [loading, setLoading] = useState(!initialRestaurant);
  const [error, setError] = useState("");

  const [language, setLanguage] = useState<"EN" | "AM">("EN");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Automated Ethiopian Fasting Calendar: Wednesday (3) & Friday (5)
  // Powered by deterministic East Africa Time prop from server, eliminating hydration mismatch
  const isWednesdayOrFriday = initialIsFastingDay;
  const [fastingOnly, setFastingOnly] = useState<boolean>(false);

  const [copied, setCopied] = useState(false);
  const [activeItemDetails, setActiveItemDetails] = useState<MenuItem | null>(null);

  // Table Bill State
  const [tableBill, setTableBill] = useState<{
    id?: string;
    totalETB: number;
    subtotalETB: number;
    vatAmountETB: number;
    items: { id: string; nameEn: string; nameAm?: string; quantity: number; priceETB: number }[];
  } | null>(null);
  const [tablePolling, setTablePolling] = useState(false);
  const [tableStatus, setTableStatus] = useState<string | null>(null);

  // Service Bell State
  const [showBellModal, setShowBellModal] = useState(false);
  const [callingBell, setCallingBell] = useState(false);
  const [bellNotice, setBellNotice] = useState<string | null>(null);

  // Payment State
  const [showPayModal, setShowPayModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"TELEBIRR" | "CHAPA" | "CBE_BIRR">("TELEBIRR");
  const [tipAmount, setTipAmount] = useState(0);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [receipt, setReceipt] = useState<DigitalReceipt | null>(null);

  // Customer Reviews & Bot Shield State
  const [showReviewsModal, setShowReviewsModal] = useState(false);
  const [reviewInitialTab, setReviewInitialTab] = useState<"LIST" | "WRITE">("LIST");
  const [reviewVerifiedVisit, setReviewVerifiedVisit] = useState(false);
  const [reviewStats, setReviewStats] = useState<ReviewStats | null>(null);

  // Load Review Statistics
  useEffect(() => {
    async function loadReviewStats() {
      try {
        const res = await fetch(`/api/public/${slug}/reviews?limit=1`);
        if (res.ok) {
          const data = await res.json();
          if (data.stats) {
            setReviewStats(data.stats);
          }
        }
      } catch (e) {
        // Silently continue
      }
    }
    if (slug) loadReviewStats();
  }, [slug]);

  // Lucky Spin & Win State
  const [showLuckySpinModal, setShowLuckySpinModal] = useState(false);
  const [luckySpinEnabled, setLuckySpinEnabled] = useState(false);
  const [luckySpinMinSpend, setLuckySpinMinSpend] = useState(1500);

  useEffect(() => {
    async function checkLuckySpin() {
      try {
        const res = await fetch(`/api/public/${slug}/lucky-spin`);
        if (res.ok) {
          const data = await res.json();
          setLuckySpinEnabled(Boolean(data.enabled));
          if (data.minSpendETB) setLuckySpinMinSpend(data.minSpendETB);
        }
      } catch (e) {
        // Silently continue
      }
    }
    if (slug) checkLuckySpin();
  }, [slug]);

  // Featured Upcoming Events State
  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([]);

  useEffect(() => {
    async function loadEvents() {
      try {
        const res = await fetch(`/api/public/${slug}/events`);
        if (res.ok) {
          const data = await res.json();
          if (data.events) setUpcomingEvents(data.events);
        }
      } catch (e) {
        // Silently continue
      }
    }
    if (slug) loadEvents();
  }, [slug]);

  // 1. Fetch Café Menu Items (revalidates in background without wiping UI)
  useEffect(() => {
    async function fetchMenu() {
      try {
        if (!initialRestaurant) {
          setLoading(true);
        }
        setError("");
        const res = await fetch(`/api/public/${slug}/menu`);
        if (!res.ok) {
          if (res.status === 404) {
            throw new Error("Café not found. Please verify the link.");
          }
          throw new Error("Could not load menu right now.");
        }
        const data = await res.json();
        setRestaurant(data.restaurant);
        setItems(data.items || []);
      } catch (err: any) {
        if (!initialRestaurant) {
          setError(err.message || "Failed to load menu");
        }
      } finally {
        setLoading(false);
      }
    }

    if (slug) {
      fetchMenu();
    }
  }, [slug]);

  // 2. Poll Table Live Bill if table is selected
  useEffect(() => {
    if (!selectedTable || !slug) {
      setTableBill(null);
      setTableStatus(null);
      return;
    }

    async function fetchTableBill() {
      if (typeof document !== "undefined" && document.hidden) {
        return;
      }
      try {
        setTablePolling(true);
        const res = await fetch(`/api/public/${slug}/tables/${selectedTable}`);
        if (res.ok) {
          const data = await res.json();
          setTableStatus(data.table?.status || "VACANT");
          if (data.activeOrder) {
            setTableBill({
              id: data.activeOrder.id,
              totalETB: data.activeOrder.totalETB,
              subtotalETB: data.activeOrder.subtotalETB,
              vatAmountETB: data.activeOrder.vatAmountETB,
              items: data.activeOrder.items || [],
            });
          } else {
            setTableBill(null);
          }
        } else {
          setTableBill(null);
        }
      } catch {
        // Network hiccup ignored during polling
      } finally {
        setTablePolling(false);
      }
    }

    fetchTableBill();
    const interval = setInterval(fetchTableBill, 6000);
    const handleVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchTableBill();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [slug, selectedTable]);

  // 3. Detect return from Chapa Table Bill Checkout
  useEffect(() => {
    if (typeof window === "undefined" || !slug) return;
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get("payment");
    const txRef = params.get("tx_ref");
    const tableParam = params.get("table") || selectedTable;

    if (paymentStatus === "chapa_success" && txRef && tableParam) {
      async function verifyTableChapaPayment() {
        try {
          const res = await fetch(`/api/public/${slug}/tables/${tableParam}/verify`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ txRef }),
          });
          const data = await res.json();
          if (res.ok && data.receipt) {
            setReceipt(data.receipt);
            setTableBill(null);
            setShowPayModal(false);
          }
        } catch (e) {
          console.error("Failed to verify table Chapa payment:", e);
        } finally {
          const cleanUrl = `/menu/${slug}?table=${tableParam}`;
          window.history.replaceState({}, document.title, cleanUrl);
        }
      }
      verifyTableChapaPayment();
    }
  }, [slug, selectedTable]);

  // Handle changing table
  const confirmTableChange = (newTableNum: string) => {
    const trimmed = newTableNum.trim();
    if (trimmed) {
      setSelectedTable(trimmed);
      setTempTableInput(trimmed);
      setShowTableModal(false);
      router.replace(`/menu/${slug}?table=${trimmed}`);
    } else {
      setSelectedTable("");
      setShowTableModal(false);
      router.replace(`/menu/${slug}`);
    }
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      if (navigator.share) {
        navigator
          .share({
            title: restaurant?.name || "Café Menu",
            url: window.location.href,
          })
          .catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  // Dispatch Service Bell Call to Staff POS
  const triggerServiceBell = async (
    type: "CALL_WAITER" | "EXTRA_INJERA" | "WATER_REFILL" | "CASH_BILL"
  ) => {
    if (!selectedTable) {
      setShowBellModal(false);
      setShowTableModal(true);
      return;
    }

    try {
      setCallingBell(true);
      const res = await fetch(`/api/public/${slug}/tables/${selectedTable}/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });

      if (res.ok) {
        setShowBellModal(false);
        const labels: Record<string, string> = {
          CALL_WAITER:
            language === "AM"
              ? "አስተናጋጅ ተጠርቷል! አሁን ይቀርባሉ።"
              : "Server notified! Someone will assist you shortly.",
          EXTRA_INJERA:
            language === "AM"
              ? "ተጨማሪ እንጀራ ተጠይቋል! ወዲያው ይቀርባል።"
              : "Extra Injera requested! On its way.",
          WATER_REFILL:
            language === "AM"
              ? "ውሃ ተጠይቋል! አስተናጋጅ መልዕክቱን ተቀብሏል።"
              : "Water requested! Attendant notified.",
          CASH_BILL:
            language === "AM"
              ? "የጥሬ ገንዘብ ደረሰኝ ተጠይቋል!"
              : "Cash receipt requested! Attendant on their way.",
        };
        setBellNotice(labels[type] || (language === "AM" ? "አስተናጋጅ ተጠርቷል!" : "Server notified!"));
        setTimeout(() => setBellNotice(null), 4000);
      }
    } catch {
      setBellNotice(language === "AM" ? "መልዕክቱ አልተላከም። እባክዎ አስተናጋጅ ይጠሩ።" : "Could not send signal. Please flag a server.");
      setTimeout(() => setBellNotice(null), 3000);
    } finally {
      setCallingBell(false);
    }
  };

  // Process Real End-to-End Payment
  const handleProcessPayment = async () => {
    setPayError("");
    if (!phoneNumber || phoneNumber.trim().length < 9) {
      setPayError(
        language === "AM"
          ? "እባክዎ ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (ለምሳሌ 0911223344)"
          : "Please enter a valid Ethiopian mobile number (e.g. 0911223344)"
      );
      return;
    }

    if (!selectedTable) {
      setPayError(language === "AM" ? "የጠረጴዛ ቁጥር ያስፈልጋል" : "Table number is required");
      return;
    }

    try {
      setPaying(true);
      const res = await fetch(`/api/public/${slug}/tables/${selectedTable}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: phoneNumber.trim(),
          paymentMethod,
          tipAmountETB: tipAmount,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Payment failed to process");
      }

      // If Chapa checkout returned, redirect customer to Chapa hosted payment portal
      if (data.isChapa && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      setReceipt(data.receipt);
      setShowPayModal(false);
      setTableBill(null);
    } catch (err: any) {
      setPayError(err.message || "Failed to process payment");
    } finally {
      setPaying(false);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCategory =
        selectedCategory === "ALL" || item.category === selectedCategory;
      const matchesFasting = !fastingOnly || item.isFasting;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.nameEn.toLowerCase().includes(q) ||
        (item.nameAm && item.nameAm.toLowerCase().includes(q)) ||
        (item.descriptionEn && item.descriptionEn.toLowerCase().includes(q)) ||
        (item.descriptionAm && item.descriptionAm.toLowerCase().includes(q));

      return matchesCategory && matchesFasting && matchesSearch;
    });
  }, [items, selectedCategory, fastingOnly, searchQuery]);

  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";

  const branding = (restaurant as any)?.branding;

  const bgStyle = useMemo(() => {
    return getMenuBackgroundStyle({
      bgColor: branding?.menuBgColor || "#080b14",
      bgColorLight: branding?.menuBgColorLight,
      bgOpacity: 0,
      pattern: "NONE",
      patternCount: 0,
      isLightMode: isLight,
    });
  }, [branding, isLight]);

  return (
    <div
      style={{
        minHeight: "100vh",
        ...bgStyle,
        color: "var(--text-primary)",
        fontFamily:
          "DM Sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        paddingBottom: selectedTable ? "110px" : "60px",
        margin: 0,
      }}
    >
      {/* Toast Notice Banner for Service Bell */}
      {bellNotice && (
        <div
          style={{
            position: "fixed",
            top: 68,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 90,
            background: "var(--success)",
            color: "var(--text-inverse)",
            padding: "10px 18px",
            borderRadius: "var(--radius-full)",
            fontSize: 13,
            fontWeight: 700,
            border: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Bell size={15} />
          <span>{bellNotice}</span>
        </div>
      )}

      {/* Top Floating Glass Navigation Header */}
      <header className="customer-menu-header">
        <div className="customer-menu-header-inner">
          {/* Café Brand & Seating Info */}
          <div className="customer-menu-brand">
            <div
              className="customer-menu-brand-logo"
              style={{
                width: 54,
                height: 54,
                borderRadius: "14px",
                overflow: "hidden",
                border: "1.5px solid rgba(255, 255, 255, 0.2)",
                background: "var(--bg-elevated)",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 4px 14px rgba(0, 0, 0, 0.35)",
              }}
            >
              {restaurant?.logo ? (
                <img
                  src={restaurant.logo}
                  alt={restaurant.name}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              ) : (
                <UtensilsCrossed size={28} style={{ color: "var(--accent)" }} />
              )}
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="customer-menu-brand-name">
                {restaurant?.name || "Café Dining"}
              </div>

              {/* Interactive Seating & Table Indicator with live pulse */}
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
                {selectedTable ? (
                  <button
                    type="button"
                    className="customer-menu-table-btn"
                    onClick={() => {
                      setTempTableInput(selectedTable);
                      setShowTableModal(true);
                    }}
                    style={{
                      background: "var(--success-subtle)",
                      border: "1px solid rgba(34, 197, 94, 0.35)",
                      color: "var(--success)",
                      borderRadius: "var(--radius-full)",
                      padding: "2px 8px",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      transition: "all 0.15s ease",
                    }}
                    title="Change Table Number"
                  >
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        background: "var(--success)",
                        boxShadow: "0 0 8px var(--success)",
                        display: "inline-block",
                        flexShrink: 0,
                      }}
                    />
                    <span>{language === "AM" ? `ጠረጴዛ #${selectedTable}` : `Table #${selectedTable}`}</span>
                    <span className="customer-menu-table-edit-text" style={{ fontSize: 9.5, opacity: 0.7, marginLeft: 1 }}>
                      • {language === "AM" ? "ቀይር" : "Edit"}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="customer-menu-table-btn"
                    onClick={() => setShowTableModal(true)}
                    style={{
                      background: "rgba(59, 130, 246, 0.12)",
                      border: "1px solid rgba(59, 130, 246, 0.3)",
                      color: "#93c5fd",
                      borderRadius: "var(--radius-full)",
                      padding: "2px 8px",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      transition: "all 0.15s ease",
                    }}
                  >
                    <Receipt size={11} />
                    <span>{language === "AM" ? "+ ጠረጴዛ" : "+ Table"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons: Customer Reviews + Hotel Rooms + Service Bell + Pay Bill + Language Switcher + Aux Icons */}
          <div className="customer-menu-actions">
            {/* Customer Ratings & Reviews Button */}
            <button
              type="button"
              className="customer-menu-action-btn"
              onClick={() => {
                setReviewInitialTab("LIST");
                setShowReviewsModal(true);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 11px",
                borderRadius: "var(--radius-full)",
                background: "rgba(245, 158, 11, 0.14)",
                border: "1px solid rgba(245, 158, 11, 0.35)",
                color: "#fbbf24",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(245, 158, 11, 0.2)",
                transition: "all 0.15s ease",
              }}
              title={language === "AM" ? "የደንበኞች ደረጃ እና አስተያየት" : "Customer Ratings & Reviews"}
            >
              <Star size={13} style={{ fill: "#fbbf24", color: "#fbbf24", flexShrink: 0 }} />
              <span style={{ fontWeight: 800 }}>{reviewStats?.averageRating || 5.0}</span>
              <span style={{ opacity: 0.75, fontSize: 10 }}>({reviewStats?.totalReviews || 0})</span>
              <span className="customer-menu-btn-label" style={{ borderLeft: "1px solid rgba(245, 158, 11, 0.3)", paddingLeft: 4, marginLeft: 2 }}>
                {language === "AM" ? "አስተያየት" : "Reviews"}
              </span>
            </button>

            {/* Direct Link to Hotel Room Reservations */}
            <a
              href={`/book/${slug}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 11px",
                borderRadius: "var(--radius-full)",
                background: "rgba(139, 92, 246, 0.12)",
                border: "1px solid rgba(139, 92, 246, 0.3)",
                color: "#c084fc",
                fontSize: 11.5,
                fontWeight: 700,
                textDecoration: "none",
                transition: "all 0.15s ease",
              }}
              title={language === "AM" ? "የሆቴል ክፍሎች ማስያዣ ይመልከቱ" : "View Hotel Room Reservations"}
            >
              <BedDouble size={13} style={{ color: "#c084fc" }} />
              <span className="customer-menu-btn-label">
                {language === "AM" ? "ክፍሎች" : "Rooms"}
              </span>
            </a>

            {/* Service Chime / Call Waiter Button */}
            <button
              type="button"
              className="customer-menu-action-btn"
              onClick={() => {
                if (!selectedTable) {
                  setShowTableModal(true);
                } else {
                  setShowBellModal(true);
                }
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 10px",
                borderRadius: "var(--radius-full)",
                background: "var(--warning-subtle)",
                border: "1px solid rgba(245, 158, 11, 0.4)",
                color: "#fbbf24",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(245, 158, 11, 0.2)",
                transition: "all 0.15s ease",
              }}
              title="Call Attendant / Waiter"
            >
              <Bell size={13} style={{ flexShrink: 0 }} />
              <span className="customer-menu-btn-label">{language === "AM" ? "አስተናጋጅ" : "Server"}</span>
            </button>

            {/* Pay Bill quick button */}
            <button
              type="button"
              className="customer-menu-action-btn"
              onClick={() => {
                if (!selectedTable) {
                  setShowTableModal(true);
                } else if (tableBill) {
                  setShowPayModal(true);
                } else {
                  setShowTableModal(true);
                }
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 11px",
                borderRadius: "var(--radius-full)",
                background: tableBill
                  ? "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)"
                  : "rgba(255, 255, 255, 0.06)",
                border: tableBill
                  ? "1px solid #3b82f6"
                  : "1px solid rgba(255, 255, 255, 0.12)",
                color: "#ffffff",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: tableBill ? "0 2px 10px rgba(37, 99, 235, 0.45)" : "none",
                transition: "all 0.15s ease",
              }}
              title="Table Bill & Digital Checkout"
            >
              <Smartphone size={13} style={{ color: tableBill ? "#ffffff" : "#60a5fa" }} />
              <span style={{ fontVariantNumeric: "tabular-nums" }}>
                {tableBill
                  ? `${tableBill.totalETB} ETB`
                  : language === "AM"
                  ? "ሂሳብ"
                  : "Bill"}
              </span>
            </button>

            {/* Language Switch */}
            <button
              type="button"
              className="customer-menu-action-btn"
              onClick={() => setLanguage(language === "EN" ? "AM" : "EN")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "6px 10px",
                borderRadius: "var(--radius-full)",
                background: "rgba(255, 255, 255, 0.06)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                color: "#f0f4ff",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              title="Change Language (English / አማርኛ)"
            >
              <Languages size={12} style={{ color: "#93c5fd" }} />
              <span>{language === "EN" ? "አማ" : "EN"}</span>
            </button>

            {/* Auxiliary Tools: Theme Toggle & Share */}
            <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
              <ThemeToggle
                style={{
                  width: 30,
                  height: 30,
                  padding: 0,
                  borderRadius: "50%",
                  background: "rgba(255, 255, 255, 0.06)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                }}
              />

              <button
                type="button"
                onClick={handleShare}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  background: "rgba(255, 255, 255, 0.06)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  color: copied ? "#22c55e" : "#cbd5e1",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.15s ease",
                }}
                title="Share Menu"
              >
                {copied ? <Check size={13} /> : <Share2 size={13} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main style={{ maxWidth: 640, margin: "0 auto", padding: "16px 16px 0" }}>
        {/* Café Welcome Banner */}
        <div
          style={{
            background: "linear-gradient(135deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.02) 100%)",
            border: "1px solid rgba(255, 255, 255, 0.09)",
            borderRadius: "16px",
            padding: "20px 24px",
            marginBottom: 16,
            backdropFilter: "blur(12px)",
            boxShadow: "0 4px 20px rgba(0, 0, 0, 0.2)",
          }}
        >
          {selectedTable && (
            <div style={{ marginBottom: 6 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: "2px 8px",
                  borderRadius: "6px",
                  background: "rgba(59, 130, 246, 0.12)",
                  border: "1px solid rgba(59, 130, 246, 0.25)",
                  color: "#93c5fd",
                }}
              >
                {language === "AM" ? `ጠረጴዛ #${selectedTable}` : `Table #${selectedTable}`}
              </span>
            </div>
          )}

          <h2
            style={{
              fontSize: 20,
              fontWeight: 800,
              margin: "0 0 6px",
              color: "#ffffff",
              letterSpacing: "-0.02em",
            }}
          >
            {language === "AM"
              ? `እንኳን ወደ ${restaurant?.name || "ምግብ ቤታችን"} በደህና መጡ`
              : `Welcome to ${restaurant?.name || "Our Café & Restaurant"}`}
          </h2>
          <p
            style={{
              fontSize: 13,
              color: "var(--text-secondary)",
              margin: 0,
              lineHeight: 1.45,
            }}
          >
            {language === "AM"
              ? "ትኩስ ምግቦች፣ መጠጦች እና ባህላዊ ቡና ከጠረጴዛዎ በቀጥታ ይዘዙ።"
              : "Order freshly prepared dishes, beverages, and traditional coffee directly from your table."}
          </p>

          {/* Social Proof & Rating Action Bar */}
          <div
            style={{
              marginTop: 14,
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setReviewInitialTab("LIST");
                setShowReviewsModal(true);
              }}
              style={{
                background: "rgba(245, 158, 11, 0.12)",
                border: "1px solid rgba(245, 158, 11, 0.3)",
                borderRadius: "20px",
                padding: "5px 11px",
                color: "#fbbf24",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                transition: "all 0.15s ease",
              }}
            >
              <Star size={13} style={{ fill: "#fbbf24", color: "#fbbf24" }} />
              <span>{reviewStats?.averageRating || 5.0} / 5.0</span>
              <span style={{ color: "#d1d5db", fontWeight: 500, fontSize: 11.5 }}>
                ({reviewStats?.totalReviews || 0} {language === "AM" ? "የተረጋገጡ አስተያየቶች" : "verified reviews"})
              </span>
              <span style={{ color: "#60a5fa", fontSize: 11, marginLeft: 2 }}>• {language === "AM" ? "ይመልከቱ" : "View"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setReviewInitialTab("WRITE");
                setReviewVerifiedVisit(Boolean(selectedTable));
                setShowReviewsModal(true);
              }}
              style={{
                background: "rgba(255, 255, 255, 0.05)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                borderRadius: "20px",
                padding: "5px 12px",
                color: "#f3f4f6",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                transition: "all 0.15s ease",
              }}
            >
              <Sparkles size={12} style={{ color: "#fbbf24" }} />
              <span>{language === "AM" ? "አስተያየት ይስጡ" : "Rate Visit"}</span>
            </button>

            {luckySpinEnabled && (
              <button
                type="button"
                onClick={() => setShowLuckySpinModal(true)}
                style={{
                  background: "linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(217, 119, 6, 0.15) 100%)",
                  border: "1px solid rgba(251, 191, 36, 0.4)",
                  borderRadius: "20px",
                  padding: "5px 12px",
                  color: "#fef3c7",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  boxShadow: "0 2px 10px rgba(245, 158, 11, 0.2)",
                }}
              >
                <Gift size={12} style={{ color: "#fbbf24" }} />
                <span>{language === "AM" ? "የዕድል ስፒን 🎁" : "Lucky Spin 🎁"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Featured Upcoming Event Invitation Card */}
        {upcomingEvents.length > 0 && (
          <div
            style={{
              background: "linear-gradient(135deg, rgba(245, 158, 11, 0.18) 0%, rgba(217, 119, 6, 0.08) 100%)",
              border: "1px solid rgba(245, 158, 11, 0.4)",
              borderRadius: "16px",
              padding: "14px 18px",
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              boxShadow: "0 4px 16px rgba(245, 158, 11, 0.15)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: "10px",
                  overflow: "hidden",
                  flexShrink: 0,
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  background: "#1f2937",
                }}
              >
                <img
                  src={upcomingEvents[0].posterUrl}
                  alt={upcomingEvents[0].title}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#fbbf24", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {language === "AM" ? "ልዩ የቀጥታ ዝግጅት" : "Special Upcoming Event"}
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#ffffff" }}>
                  {language === "AM" && upcomingEvents[0].titleAm ? upcomingEvents[0].titleAm : upcomingEvents[0].title}
                </div>
                <div style={{ fontSize: 11.5, color: "#cbd5e1" }}>
                  {new Date(upcomingEvents[0].startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })} • {upcomingEvents[0].location}
                </div>
              </div>
            </div>

            <a
              href={`/events/${upcomingEvents[0].slug}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: "8px 14px",
                borderRadius: "10px",
                background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                border: "none",
                color: "#ffffff",
                fontSize: 12.5,
                fontWeight: 800,
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                flexShrink: 0,
                boxShadow: "0 2px 10px rgba(245, 158, 11, 0.35)",
              }}
            >
              <span>{language === "AM" ? "ቦታ ያስይዙ" : "RSVP Now"}</span>
              <ArrowRight size={13} />
            </a>
          </div>
        )}

        {/* Lucky Spin & Win Promo Banner (Qualifying bills >= 1,500 ETB) */}
        {luckySpinEnabled && (
          <div
            onClick={() => setShowLuckySpinModal(true)}
            style={{
              background: "linear-gradient(135deg, rgba(245, 158, 11, 0.16) 0%, rgba(180, 83, 9, 0.08) 100%)",
              border: "1px solid rgba(251, 191, 36, 0.35)",
              borderRadius: "16px",
              padding: "12px 16px",
              marginBottom: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              cursor: "pointer",
              boxShadow: "0 4px 20px rgba(245, 158, 11, 0.12)",
              transition: "transform 0.15s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 2px 10px rgba(245, 158, 11, 0.4)",
                  flexShrink: 0,
                }}
              >
                <Gift size={20} style={{ color: "#ffffff" }} />
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#fbbf24", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {language === "AM" ? `ከ ${luckySpinMinSpend} ብር በላይ ላዘዙ` : `Bills Over ${luckySpinMinSpend} ETB`}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: "#ffffff" }}>
                  {language === "AM" ? "የዕድል ስፒን ይሽከረከሩ እና በነጻ ያሸንፉ!" : "Spin the Lucky Wheel & Win Free Prizes!"}
                </div>
                <div style={{ fontSize: 11, color: "#cbd5e1" }}>
                  {language === "AM" ? "የአስተናጋጁን ስፒን ኮድ በመጠቀም ይሽከረከሩ" : "Have your waiter's code? Tap to spin now"}
                </div>
              </div>
            </div>

            <div
              style={{
                padding: "8px 14px",
                borderRadius: "10px",
                background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                color: "#ffffff",
                fontSize: 12,
                fontWeight: 800,
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                flexShrink: 0,
                boxShadow: "0 2px 10px rgba(245, 158, 11, 0.35)",
              }}
            >
              <span>{language === "AM" ? "አሽከርክር" : "Spin Now"}</span>
              <Sparkles size={13} />
            </div>
          </div>
        )}

        {/* Orthodox Fasting Mode (Ye-Tsom) Switch & Wednesday/Friday Notice */}
        <div
          onClick={() => setFastingOnly(!fastingOnly)}
          style={{
            background: fastingOnly
              ? "linear-gradient(135deg, rgba(16, 185, 129, 0.18) 0%, rgba(5, 150, 105, 0.1) 100%)"
              : "rgba(255, 255, 255, 0.03)",
            border: fastingOnly
              ? "1px solid rgba(16, 185, 129, 0.45)"
              : "1px solid rgba(255, 255, 255, 0.07)",
            borderRadius: "14px",
            padding: "12px 14px",
            marginBottom: 14,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            cursor: "pointer",
            transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
            boxShadow: fastingOnly
              ? "0 4px 20px rgba(16, 185, 129, 0.12)"
              : "none",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "8px",
                background: fastingOnly
                  ? "rgba(16, 185, 129, 0.3)"
                  : "rgba(255, 255, 255, 0.06)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: fastingOnly ? "#34d399" : "#8b9ab8",
              }}
            >
              <Leaf size={16} />
            </div>
            <div>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: fastingOnly ? "#a7f3d0" : "#f0f4ff",
                  lineHeight: 1.2,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span>{language === "AM" ? "የጾም ምግብ ብቻ (Ye-Tsom)" : "Orthodox Fasting Mode"}</span>
                {isWednesdayOrFriday && (
                  <span
                    style={{
                      fontSize: 10,
                      background: "rgba(16, 185, 129, 0.25)",
                      color: "#34d399",
                      padding: "1px 6px",
                      borderRadius: "4px",
                      fontWeight: 700,
                    }}
                  >
                    {language === "AM" ? "ዛሬ የጾም ቀን ነው" : "Fasting Day"}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11.5, color: "#8b9ab8", marginTop: 2 }}>
                {language === "AM"
                  ? "ስጋ እና የወተት ተዋጽኦ የሌላቸው የጾም ምግቦች"
                  : "Vegetarian & vegan dishes (Wednesdays, Fridays, Fasting)"}
              </div>
            </div>
          </div>

          <div
            style={{
              width: 22,
              height: 22,
              borderRadius: "50%",
              border: fastingOnly
                ? "2px solid #10b981"
                : "2px solid rgba(255, 255, 255, 0.25)",
              background: fastingOnly ? "#10b981" : "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.2s ease",
            }}
          >
            {fastingOnly && <Check size={13} color="#ffffff" strokeWidth={3} />}
          </div>
        </div>

        {/* Search Input Bar */}
        <div style={{ position: "relative", marginBottom: 14 }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              left: 14,
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-muted)",
            }}
          />
          <input
            type="text"
            placeholder={
              language === "AM"
                ? "የምግብ ወይም የመጠጥ ስም ይፈልጉ..."
                : "Search dishes, drinks, tibs..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: "100%",
              height: 42,
              paddingLeft: 40,
              paddingRight: searchQuery ? 36 : 14,
              background: "rgba(255, 255, 255, 0.04)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "12px",
              color: "#ffffff",
              fontSize: 13.5,
              outline: "none",
              boxSizing: "border-box",
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              style={{
                position: "absolute",
                right: 12,
                top: "50%",
                transform: "translateY(-50%)",
                background: "transparent",
                border: "none",
                color: "#8b9ab8",
                cursor: "pointer",
                padding: 4,
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Horizontal Category Navigation */}
        <div
          style={{
            display: "flex",
            gap: 8,
            overflowX: "auto",
            paddingBottom: 10,
            marginBottom: 16,
            scrollbarWidth: "none",
          }}
        >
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
                  whiteSpace: "nowrap",
                  padding: "7px 14px",
                  borderRadius: "20px",
                  fontSize: 12.5,
                  fontWeight: active ? 600 : 500,
                  border: active
                    ? "1px solid var(--accent, #36c819)"
                    : "1px solid rgba(255, 255, 255, 0.08)",
                  background: active
                    ? "var(--accent-glow, rgba(54, 200, 25, 0.22))"
                    : "rgba(255, 255, 255, 0.03)",
                  color: active ? "#ffffff" : "#8b9ab8",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                <Icon size={13} style={{ color: active ? "var(--accent)" : "var(--text-muted)" }} />
                <span>{language === "AM" ? cat.labelAm : cat.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Content Feed */}
        {loading ? (
          <CustomerMenuSkeleton count={6} />
        ) : error ? (
          <div
            style={{
              padding: "24px 20px",
              textAlign: "center",
              background: "rgba(239, 68, 68, 0.08)",
              border: "1px solid rgba(239, 68, 68, 0.25)",
              borderRadius: "14px",
              color: "#f87171",
              fontSize: 13.5,
            }}
          >
            <AlertCircle size={24} style={{ marginBottom: 8 }} />
            <div>{error}</div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div
            style={{
              padding: "48px 20px",
              textAlign: "center",
              background: "rgba(255, 255, 255, 0.02)",
              border: "1px solid rgba(255, 255, 255, 0.06)",
              borderRadius: "16px",
              color: "#8b9ab8",
            }}
          >
            <UtensilsCrossed size={36} style={{ opacity: 0.25, marginBottom: 12 }} />
            <div
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: "#ffffff",
                marginBottom: 6,
              }}
            >
              {language === "AM" ? "ምንም አይነት ምግብ አልተገኘም" : "No dishes found"}
            </div>
            <div style={{ fontSize: 13 }}>
              {searchQuery || selectedCategory !== "ALL" || fastingOnly
                ? language === "AM"
                  ? "ለተመረጡት ማጣሪያዎች የሚስማማ ምግብ የለም። ማጣሪያውን ያጽዱ።"
                  : "No items match your active search or filter."
                : language === "AM"
                ? "ምግብ ቤቱ አዲስ ምግቦችን እያዘጋጀ ነው። እባክዎ በቅርቡ ይመለሱ።"
                : "The café is currently curating dishes for the digital menu."}
            </div>
          </div>
        ) : (
          /* Dish Cards Grid - Large Hero Images */
          <div
            className="anim-fade-in"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: 16,
            }}
          >
            {filteredItems.map((item) => {
              const primaryName =
                language === "AM" && item.nameAm ? item.nameAm : item.nameEn;
              const secondaryName =
                language === "AM"
                  ? item.nameEn
                  : item.nameAm && item.nameAm !== item.nameEn
                  ? item.nameAm
                  : null;
              const description =
                language === "AM" && item.descriptionAm
                  ? item.descriptionAm
                  : item.descriptionEn;

              return (
                <div
                  key={item.id}
                  onClick={() => setActiveItemDetails(item)}
                  style={{
                    background: "var(--bg-card)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-lg)",
                    overflow: "hidden",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    transition: "transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease",
                    boxShadow: "var(--shadow-sm)",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "var(--border-focus)";
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow = "var(--shadow-md)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "var(--border)";
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = "var(--shadow-sm)";
                  }}
                >
                  {/* Large Hero Image Banner */}
                  <div
                    style={{
                      width: "100%",
                      height: 220,
                      background: "var(--bg-elevated)",
                      position: "relative",
                      overflow: "hidden",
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

                    {/* Subtle Gradient Vignette at bottom */}
                    <div
                      style={{
                        position: "absolute",
                        inset: "auto 0 0 0",
                        height: 70,
                        background: "linear-gradient(to top, rgba(8, 11, 20, 0.85) 0%, transparent 100%)",
                        pointerEvents: "none",
                      }}
                    />

                    {/* Top Left Floating Category Badge */}
                    <div
                      style={{
                        position: "absolute",
                        top: 10,
                        left: 10,
                        zIndex: 2,
                      }}
                    >
                      <span
                        className="badge"
                        style={{
                          background: "rgba(8, 11, 20, 0.85)",
                          backdropFilter: "blur(6px)",
                          color: "#ffffff",
                          fontSize: 11,
                          border: "1px solid rgba(255, 255, 255, 0.15)",
                        }}
                      >
                        {item.category}
                      </span>
                    </div>

                    {/* Top Right Floating Fasting (Ye-Tsom) Badge */}
                    {item.isFasting && (
                      <div
                        style={{
                          position: "absolute",
                          top: 10,
                          right: 10,
                          zIndex: 2,
                        }}
                      >
                        <span
                          className="badge"
                          style={{
                            background: "rgba(16, 185, 129, 0.92)",
                            backdropFilter: "blur(6px)",
                            color: "#ffffff",
                            fontSize: 10.5,
                            fontWeight: 700,
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            border: "1px solid rgba(255, 255, 255, 0.2)",
                            boxShadow: "0 2px 8px rgba(16, 185, 129, 0.3)",
                          }}
                        >
                          <Leaf size={11} />
                          <span>{language === "AM" ? "የጾም" : "Ye-Tsom"}</span>
                        </span>
                      </div>
                    )}

                    {/* Bottom Right Floating Price Badge (Anchored over bottom dark vignette) */}
                    <div
                      style={{
                        position: "absolute",
                        bottom: 10,
                        right: 10,
                        background: "rgba(8, 11, 20, 0.88)",
                        backdropFilter: "blur(8px)",
                        border: "1px solid var(--accent-glow, rgba(54, 200, 25, 0.45))",
                        borderRadius: "var(--radius-full)",
                        padding: "4px 10px",
                        display: "flex",
                        alignItems: "baseline",
                        gap: 4,
                        zIndex: 2,
                        boxShadow: "0 2px 10px rgba(0, 0, 0, 0.45)",
                      }}
                    >
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 800,
                          color: "var(--accent)",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {item.priceETB.toLocaleString()} ETB
                      </span>
                      <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                        {item.pricingModel === "BY_WEIGHT"
                          ? language === "AM"
                            ? "/ ኪሎ"
                            : "/ kg"
                          : language === "AM"
                          ? "/ እቃ"
                          : "/ portion"}
                      </span>
                    </div>
                  </div>

                  {/* Dish Body Content */}
                  <div
                    style={{
                      padding: "16px",
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "var(--text-primary)",
                          lineHeight: 1.25,
                          letterSpacing: "-0.01em",
                        }}
                      >
                        {primaryName}
                      </div>
                      {secondaryName && (
                        <div
                          style={{
                            fontSize: 12.5,
                            color: "var(--text-secondary)",
                            marginTop: 2,
                          }}
                        >
                          {secondaryName}
                        </div>
                      )}

                      {description && (
                        <p
                          className="clamp-2"
                          style={{
                            fontSize: 12.5,
                            color: "var(--text-secondary)",
                            margin: "8px 0 0",
                            lineHeight: 1.45,
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {description}
                        </p>
                      )}
                    </div>

                    {/* Bottom Metadata & Tap Prompt */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "flex-end",
                        paddingTop: 10,
                        borderTop: "1px solid var(--border-subtle)",
                        marginTop: 6,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: "var(--accent)",
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <span>{language === "AM" ? "ዝርዝር እይ" : "View Details"}</span>
                        <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal: Service Bell ("Call Waiter / Extra Injera / Bring Bill") */}
        {showBellModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.8)",
              backdropFilter: "blur(8px)",
              zIndex: 65,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              className="anim-modal-in"
              style={{
                width: "100%",
                maxWidth: 400,
                background: "var(--bg-card)",
                borderRadius: "16px",
                border: "1px solid var(--border)",
                padding: 22,
                boxShadow: "0 12px 40px rgba(0, 0, 0, 0.85)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Bell size={18} style={{ color: "#fbbf24" }} />
                  <span>{language === "AM" ? `ጠረጴዛ #${selectedTable} ጥሪ` : `Table #${selectedTable} Service`}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowBellModal(false)}
                  style={{ background: "transparent", border: "none", color: "#8b9ab8", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <button
                  type="button"
                  disabled={callingBell}
                  onClick={() => triggerServiceBell("CALL_WAITER")}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "12px",
                    background: "rgba(255, 255, 255, 0.05)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    textAlign: "left",
                  }}
                >
                  <Bell size={18} style={{ color: "#60a5fa" }} />
                  <div>
                    <div>{language === "AM" ? "አስተናጋጅ ጥራ" : "Call Attendant"}</div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={callingBell}
                  onClick={() => triggerServiceBell("EXTRA_INJERA")}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "12px",
                    background: "rgba(245, 158, 11, 0.1)",
                    border: "1px solid rgba(245, 158, 11, 0.3)",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    textAlign: "left",
                  }}
                >
                  <UtensilsCrossed size={18} style={{ color: "#fbbf24" }} />
                  <div>
                    <div>{language === "AM" ? "ተጨማሪ እንጀራ አምጡ" : "Request Extra Injera"}</div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={callingBell}
                  onClick={() => triggerServiceBell("WATER_REFILL")}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "12px",
                    background: "rgba(59, 130, 246, 0.1)",
                    border: "1px solid rgba(59, 130, 246, 0.3)",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    textAlign: "left",
                  }}
                >
                  <Droplets size={18} style={{ color: "#60a5fa" }} />
                  <div>
                    <div>{language === "AM" ? "ውሃ / መጠጥ አምጡ" : "Water / Drinks Refill"}</div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={callingBell}
                  onClick={() => triggerServiceBell("CASH_BILL")}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "12px",
                    background: "rgba(16, 185, 129, 0.1)",
                    border: "1px solid rgba(16, 185, 129, 0.3)",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    textAlign: "left",
                  }}
                >
                  <DollarSign size={18} style={{ color: "#34d399" }} />
                  <div>
                    <div>{language === "AM" ? "የጥሬ ገንዘብ ደረሰኝ አምጡ" : "Request Cash Receipt at Table"}</div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Select or Change Table Number */}
        {showTableModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.8)",
              backdropFilter: "blur(8px)",
              zIndex: 60,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              className="anim-modal-in"
              style={{
                width: "100%",
                maxWidth: 420,
                background: "var(--bg-card)",
                borderRadius: "16px",
                border: "1px solid var(--border)",
                padding: 22,
                boxShadow: "0 12px 40px rgba(0, 0, 0, 0.8)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
                  {language === "AM" ? "የጠረጴዛ ቁጥር ይምረጡ" : "Select Your Table"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowTableModal(false)}
                  style={{ background: "transparent", border: "none", color: "#8b9ab8", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Quick Select Table Chips */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 16 }}>
                {["1", "2", "3", "4", "5", "6", "7", "8"].map((tNum) => (
                  <button
                    key={tNum}
                    type="button"
                    onClick={() => confirmTableChange(tNum)}
                    style={{
                      padding: "10px 0",
                      borderRadius: "10px",
                      background:
                        selectedTable === tNum
                          ? "rgba(59, 130, 246, 0.25)"
                          : "rgba(255, 255, 255, 0.04)",
                      border:
                        selectedTable === tNum
                          ? "1.5px solid #3b82f6"
                          : "1px solid rgba(255, 255, 255, 0.08)",
                      color: selectedTable === tNum ? "#93c5fd" : "#f0f4ff",
                      fontSize: 13.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    #{tNum}
                  </button>
                ))}
              </div>

              {/* Custom Table Input */}
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                <input
                  type="number"
                  placeholder={language === "AM" ? "ሌላ የጠረጴዛ ቁጥር #" : "Other Table #"}
                  value={tempTableInput}
                  onChange={(e) => setTempTableInput(e.target.value)}
                  style={{
                    flex: 1,
                    height: 42,
                    padding: "0 12px",
                    background: "rgba(255, 255, 255, 0.04)",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    borderRadius: "10px",
                    color: "#ffffff",
                    fontSize: 14,
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  onClick={() => confirmTableChange(tempTableInput)}
                  style={{
                    padding: "0 18px",
                    background: "#2563eb",
                    border: "none",
                    borderRadius: "10px",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  {language === "AM" ? "አረጋግጥ" : "Set"}
                </button>
              </div>

              {selectedTable && (
                <button
                  type="button"
                  onClick={() => confirmTableChange("")}
                  style={{
                    width: "100%",
                    padding: "9px",
                    background: "transparent",
                    border: "1px dashed rgba(255, 255, 255, 0.15)",
                    borderRadius: "8px",
                    color: "#8b9ab8",
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {language === "AM" ? "የጠረጴዛ ምርጫን ሰርዝ (ማየት ብቻ)" : "Clear Table Selection (Browse only)"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Floating Table Live Bill Dock (Always present when a table is active) */}
        {selectedTable && (
          <div
            style={{
              position: "fixed",
              bottom: 16,
              left: "50%",
              transform: "translateX(-50%)",
              width: "calc(100% - 24px)",
              maxWidth: 540,
              background: "rgba(10, 14, 24, 0.95)",
              backdropFilter: "blur(20px)",
              WebkitBackdropFilter: "blur(20px)",
              border: tableBill
                ? "1px solid var(--accent)"
                : "1px solid var(--border)",
              borderRadius: "16px",
              padding: "12px 18px",
              boxShadow: "0 12px 40px rgba(0, 0, 0, 0.8)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              zIndex: 35,
            }}
          >
            {/* Left: Table Status / Bill Total */}
            <div>
              <div
                style={{
                  fontSize: 11,
                  color: "#93c5fd",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span>
                  {language === "AM" ? `ጠረጴዛ #${selectedTable} ሂሳብ` : `Table #${selectedTable} Bill`}
                </span>
                {tablePolling && (
                  <RefreshCw size={10} style={{ animation: "spin 1s linear infinite" }} />
                )}
              </div>

              {tableBill ? (
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 1 }}>
                  <div
                    style={{
                      fontSize: 19,
                      fontWeight: 800,
                      color: "#ffffff",
                    }}
                  >
                    {tableBill.totalETB} ETB
                  </div>
                  <div style={{ fontSize: 11, color: "#8b9ab8" }}>
                    ({tableBill.items.length}{" "}
                    {language === "AM"
                      ? "ምግቦች"
                      : tableBill.items.length === 1
                      ? "dish"
                      : "dishes"}{" "}
                    • {language === "AM" ? "15% ቫትን ጨምሮ" : "incl. 15% VAT"})
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 12.5, color: "#8b9ab8", marginTop: 2 }}>
                  {tableStatus === "OCCUPIED"
                    ? language === "AM"
                      ? "ትዕዛዝ በዝግጅት ላይ..."
                      : "Order in preparation..."
                    : language === "AM"
                    ? "እስካሁን ሂሳብ የለም • አስተናጋጅ ይጠብቁ"
                    : "No bill yet • Ready for waiter"}
                </div>
              )}
            </div>

            {/* Right: Action Buttons (Service Bell + Pay Bill) */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                onClick={() => setShowBellModal(true)}
                style={{
                  background: "rgba(245, 158, 11, 0.15)",
                  border: "1px solid rgba(245, 158, 11, 0.4)",
                  color: "#fbbf24",
                  padding: "9px 12px",
                  borderRadius: "12px",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Bell size={14} />
                <span>{language === "AM" ? "ጥራ" : "Call"}</span>
              </button>

              {tableBill ? (
                <button
                  type="button"
                  onClick={() => {
                    setPayError("");
                    setShowPayModal(true);
                  }}
                  style={{
                    background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
                    border: "none",
                    color: "#ffffff",
                    padding: "10px 16px",
                    borderRadius: "12px",
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    boxShadow: "0 4px 16px rgba(37, 99, 235, 0.4)",
                  }}
                >
                  <Smartphone size={15} />
                  <span>{language === "AM" ? "ክፈል" : "Pay Bill"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowTableModal(true)}
                  style={{
                    background: "rgba(255, 255, 255, 0.07)",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    color: "#93c5fd",
                    padding: "8px 14px",
                    borderRadius: "10px",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {language === "AM" ? "ጠረጴዛ ቀይር" : "Switch Table"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Modal: Full Payment & Checkout Drawer */}
        {showPayModal && tableBill && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.8)",
              backdropFilter: "blur(10px)",
              WebkitBackdropFilter: "blur(10px)",
              zIndex: 55,
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
            }}
          >
            <div
              className="anim-modal-in"
              style={{
                width: "100%",
                maxWidth: 480,
                background: "#0c101a",
                borderTopLeftRadius: "22px",
                borderTopRightRadius: "22px",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                padding: "20px 20px 30px",
                maxHeight: "92vh",
                overflowY: "auto",
                boxShadow: "0 -10px 40px rgba(0,0,0,0.85)",
              }}
            >
              {/* Header */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                <div>
                  <h3 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>
                    {language === "AM"
                      ? `ጠረጴዛ #${selectedTable} የሂሳብ ክፍያ`
                      : `Settle Table #${selectedTable} Bill`}
                  </h3>
                  <div style={{ fontSize: 12, color: "#8b9ab8", marginTop: 2 }}>
                    {restaurant?.name || "Café Dining"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  style={{
                    background: "rgba(255, 255, 255, 0.06)",
                    border: "none",
                    borderRadius: "50%",
                    width: 32,
                    height: 32,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#8b9ab8",
                    cursor: "pointer",
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Itemized Bill Breakdown */}
              <div
                style={{
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  borderRadius: 14,
                  padding: "12px 14px",
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: 11.5, fontWeight: 700, color: "#8b9ab8", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>
                  {language === "AM" ? "የታዘዙ ምግቦች ዝርዝር" : "Order Summary"}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 150, overflowY: "auto", paddingRight: 4 }}>
                  {tableBill.items.map((it, idx) => (
                    <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
                      <div>
                        <span style={{ fontWeight: 600, color: "#ffffff" }}>
                          {language === "AM" && it.nameAm ? it.nameAm : it.nameEn}
                        </span>
                        <span style={{ color: "#8b9ab8", fontSize: 12, marginLeft: 6 }}>
                          x{it.quantity}
                        </span>
                      </div>
                      <div style={{ fontWeight: 700, color: "#93c5fd" }}>
                        {it.priceETB * it.quantity} ETB
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ height: 1, background: "rgba(255, 255, 255, 0.08)", margin: "10px 0" }} />

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#8b9ab8", marginBottom: 3 }}>
                  <span>{language === "AM" ? "ንዑስ ድምር" : "Subtotal"}</span>
                  <span>{tableBill.subtotalETB} ETB</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#8b9ab8", marginBottom: 3 }}>
                  <span>{language === "AM" ? "የተጨማሪ እሴት ታክስ (15% VAT)" : "Ethiopian VAT (15%)"}</span>
                  <span>{tableBill.vatAmountETB} ETB</span>
                </div>
                {tipAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#34d399", marginBottom: 3 }}>
                    <span>{language === "AM" ? "የአስተናጋጅ ጉርሻ" : "Waiter Tip"}</span>
                    <span>+{tipAmount} ETB</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800, color: "#ffffff", marginTop: 6 }}>
                  <span>{language === "AM" ? "አጠቃላይ ድምር" : "Grand Total"}</span>
                  <span style={{ color: "#60a5fa" }}>{tableBill.totalETB + tipAmount} ETB</span>
                </div>
              </div>

              {/* Waiter Tip Selector */}
              <div style={{ marginBottom: 16 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#8b9ab8",
                    marginBottom: 8,
                  }}
                >
                  {language === "AM" ? "የአስተናጋጅ ጉርሻ (Waiter Tip)" : "Add Waiter Tip"}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  {[0, 50, 100, 200].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTipAmount(t)}
                      style={{
                        flex: 1,
                        padding: "8px 0",
                        borderRadius: "8px",
                        border:
                          tipAmount === t
                            ? "1.5px solid #3b82f6"
                            : "1px solid rgba(255, 255, 255, 0.1)",
                        background:
                          tipAmount === t
                            ? "rgba(59, 130, 246, 0.22)"
                            : "rgba(255, 255, 255, 0.03)",
                        color: tipAmount === t ? "#ffffff" : "#8b9ab8",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {t === 0
                        ? language === "AM"
                          ? "ያለ ጉርሻ"
                          : "No Tip"
                        : `+${t} ETB`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Method Selector */}
              <div style={{ marginBottom: 16 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#8b9ab8",
                    marginBottom: 8,
                  }}
                >
                  {language === "AM" ? "የክፍያ ዘዴ ይምረጡ" : "Choose Payment Method"}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("TELEBIRR")}
                    style={{
                      padding: "10px 8px",
                      borderRadius: "10px",
                      background:
                        paymentMethod === "TELEBIRR"
                          ? "rgba(37, 99, 235, 0.25)"
                          : "rgba(255, 255, 255, 0.03)",
                      border:
                        paymentMethod === "TELEBIRR"
                          ? "1.5px solid #2563eb"
                          : "1px solid rgba(255, 255, 255, 0.08)",
                      color: "#ffffff",
                      cursor: "pointer",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#60a5fa" }}>Telebirr</div>
                    <div style={{ fontSize: 10, color: "#8b9ab8", marginTop: 2 }}>
                      {language === "AM" ? "ፈጣን ክፍያ" : "USSD Push"}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("CHAPA")}
                    style={{
                      padding: "10px 8px",
                      borderRadius: "10px",
                      background:
                        paymentMethod === "CHAPA"
                          ? "rgba(16, 185, 129, 0.25)"
                          : "rgba(255, 255, 255, 0.03)",
                      border:
                        paymentMethod === "CHAPA"
                          ? "1.5px solid #10b981"
                          : "1px solid rgba(255, 255, 255, 0.08)",
                      color: "#ffffff",
                      cursor: "pointer",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#34d399" }}>Chapa</div>
                    <div style={{ fontSize: 10, color: "#8b9ab8", marginTop: 2 }}>
                      {language === "AM" ? "ካርድና ባንክ" : "Cards & Banks"}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("CBE_BIRR")}
                    style={{
                      padding: "10px 8px",
                      borderRadius: "10px",
                      background:
                        paymentMethod === "CBE_BIRR"
                          ? "rgba(168, 85, 247, 0.25)"
                          : "rgba(255, 255, 255, 0.03)",
                      border:
                        paymentMethod === "CBE_BIRR"
                          ? "1.5px solid #a855f7"
                          : "1px solid rgba(255, 255, 255, 0.08)",
                      color: "#ffffff",
                      cursor: "pointer",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#c084fc" }}>CBE Birr</div>
                    <div style={{ fontSize: 10, color: "#8b9ab8", marginTop: 2 }}>
                      {language === "AM" ? "ቀጥታ ባንክ" : "Direct Bank"}
                    </div>
                  </button>
                </div>
              </div>

              {/* Customer Phone Number Input */}
              <div style={{ marginBottom: 18 }}>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#8b9ab8",
                    marginBottom: 6,
                  }}
                >
                  {language === "AM"
                    ? "የሞባይል ስልክ ቁጥር (የክፍያ ፈቃድ የሚላክበት)"
                    : "Mobile Number (For payment confirmation)"}
                </label>
                <div style={{ position: "relative" }}>
                  <span
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      fontSize: 13,
                      fontWeight: 600,
                      color: "#93c5fd",
                    }}
                  >
                    +251
                  </span>
                  <input
                    type="tel"
                    placeholder="0911223344"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    style={{
                      width: "100%",
                      height: 44,
                      paddingLeft: 56,
                      paddingRight: 12,
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.12)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 14,
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              </div>

              {/* Error Banner */}
              {payError && (
                <div
                  style={{
                    padding: "8px 12px",
                    borderRadius: "8px",
                    background: "rgba(239, 68, 68, 0.15)",
                    border: "1px solid rgba(239, 68, 68, 0.3)",
                    color: "#f87171",
                    fontSize: 12,
                    marginBottom: 14,
                  }}
                >
                  {payError}
                </div>
              )}

              {/* Submit Button */}
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  style={{
                    flex: 1,
                    padding: "12px",
                    borderRadius: "10px",
                    background: "rgba(255, 255, 255, 0.06)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    color: "#f0f4ff",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {language === "AM" ? "ሰርዝ" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={paying}
                  onClick={handleProcessPayment}
                  style={{
                    flex: 2,
                    padding: "12px",
                    borderRadius: "10px",
                    background:
                      paymentMethod === "CHAPA"
                        ? "var(--success)"
                        : paymentMethod === "CBE_BIRR"
                        ? "var(--purple)"
                        : "var(--accent)",
                    border: "none",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    boxShadow: "0 4px 16px rgba(0, 0, 0, 0.3)",
                  }}
                >
                  {paying ? (
                    <>
                      <RefreshCw size={15} style={{ animation: "spin 1s linear infinite" }} />
                      <span>{language === "AM" ? "በማስተናገድ ላይ..." : "Processing..."}</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {language === "AM"
                          ? `${tableBill.totalETB + tipAmount} ብር ክፈል`
                          : `Pay ${tableBill.totalETB + tipAmount} ETB`}
                      </span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Digital Receipt on Payment Success */}
        {receipt && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.85)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              zIndex: 70,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              className="anim-modal-in"
              style={{
                width: "100%",
                maxWidth: 420,
                background: "#0d1322",
                borderRadius: "20px",
                border: "1.5px solid rgba(16, 185, 129, 0.4)",
                padding: 24,
                boxShadow: "0 16px 50px rgba(0, 0, 0, 0.9)",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: "50%",
                  background: "rgba(16, 185, 129, 0.2)",
                  border: "2px solid #10b981",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#34d399",
                  margin: "0 auto 14px",
                }}
              >
                <Check size={28} strokeWidth={3} />
              </div>

              <h3 style={{ fontSize: 19, fontWeight: 800, margin: "0 0 4px", color: "#ffffff" }}>
                {language === "AM" ? "ክፍያው ተሳክቷል!" : "Payment Confirmed!"}
              </h3>
              <p style={{ fontSize: 13, color: "#8b9ab8", margin: "0 0 16px" }}>
                {language === "AM"
                  ? "እናመሰግናለን! ሂሳብዎ በተሳካ ሁኔታ ተፈጽሟል።"
                  : "Thank you for dining with us! Your table bill has been settled."}
              </p>

              <div
                style={{
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px dashed rgba(255, 255, 255, 0.15)",
                  borderRadius: "12px",
                  padding: 14,
                  textAlign: "left",
                  fontSize: 12,
                  marginBottom: 18,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ color: "#8b9ab8" }}>
                    {language === "AM" ? "የግብይት መለያ:" : "Transaction Ref:"}
                  </span>
                  <span style={{ fontWeight: 700, color: "#93c5fd" }}>{receipt.txRef}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ color: "#8b9ab8" }}>{language === "AM" ? "ካፌ:" : "Café:"}</span>
                  <span style={{ fontWeight: 600, color: "#ffffff" }}>{receipt.cafeName}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ color: "#8b9ab8" }}>{language === "AM" ? "ጠረጴዛ:" : "Table:"}</span>
                  <span style={{ fontWeight: 600, color: "#ffffff" }}>#{receipt.tableNumber}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ color: "#8b9ab8" }}>
                    {language === "AM" ? "የተከፈለበት:" : "Paid via:"}
                  </span>
                  <span style={{ fontWeight: 600, color: "#34d399" }}>{receipt.paymentMethod}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ color: "#8b9ab8" }}>
                    {language === "AM" ? "የደንበኛ ስልክ:" : "Customer Mobile:"}
                  </span>
                  <span style={{ fontWeight: 600, color: "#ffffff" }}>{receipt.customerPhone}</span>
                </div>

                <div style={{ height: 1, background: "rgba(255, 255, 255, 0.08)", margin: "8px 0" }} />

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800 }}>
                  <span>{language === "AM" ? "አጠቃላይ የተከፈለ:" : "Total Settled:"}</span>
                  <span style={{ color: "#60a5fa" }}>{receipt.totalETB} ETB</span>
                </div>
              </div>

              {/* Verified Dining Experience Review Callout */}
              <div
                style={{
                  background: "linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(217, 119, 6, 0.06) 100%)",
                  border: "1px solid rgba(245, 158, 11, 0.35)",
                  borderRadius: "12px",
                  padding: "12px 14px",
                  marginBottom: 14,
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: "#fbbf24", marginBottom: 6 }}>
                  {language === "AM" ? "ምግብዎን ወደዱት? ደረጃ ይስጡን!" : "Enjoyed your meal? Rate your experience!"}
                </div>
                <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 8 }}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setReviewInitialTab("WRITE");
                        setReviewVerifiedVisit(true);
                        setShowReviewsModal(true);
                      }}
                      style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}
                    >
                      <Star size={22} style={{ fill: "#fbbf24", color: "#fbbf24" }} />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReviewInitialTab("WRITE");
                    setReviewVerifiedVisit(true);
                    setShowReviewsModal(true);
                  }}
                  style={{
                    background: "rgba(245, 158, 11, 0.2)",
                    border: "1px solid rgba(245, 158, 11, 0.4)",
                    color: "#fcd34d",
                    padding: "4px 12px",
                    borderRadius: "20px",
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {language === "AM" ? "የተረጋገጠ አስተያየት ይፃፉ" : "Write Verified Review ⭐"}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  router.replace(`/menu/${slug}`);
                }}
                style={{
                  width: "100%",
                  padding: "11px",
                  borderRadius: "10px",
                  background: "#2563eb",
                  border: "none",
                  color: "#ffffff",
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {language === "AM" ? "ተጠናቋል" : "Done"}
              </button>
            </div>
          </div>
        )}

        {/* Modal: Item Details Dialog */}
        {activeItemDetails && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.8)",
              backdropFilter: "blur(10px)",
              WebkitBackdropFilter: "blur(10px)",
              zIndex: 60,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              className="anim-modal-in"
              style={{
                width: "100%",
                maxWidth: 420,
                background: "#0c101a",
                borderRadius: "20px",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                overflow: "hidden",
                boxShadow: "0 16px 50px rgba(0, 0, 0, 0.9)",
              }}
            >
              {activeItemDetails.imageUrl && (
                <div style={{ width: "100%", height: 260, position: "relative", overflow: "hidden" }}>
                  <img
                    src={activeItemDetails.imageUrl}
                    alt={activeItemDetails.nameEn}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "linear-gradient(180deg, rgba(0,0,0,0.4) 0%, transparent 40%, rgba(12, 16, 26, 0.7) 100%)",
                      pointerEvents: "none",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setActiveItemDetails(null)}
                    style={{
                      position: "absolute",
                      top: 12,
                      right: 12,
                      background: "rgba(0, 0, 0, 0.65)",
                      border: "1px solid rgba(255, 255, 255, 0.15)",
                      borderRadius: "50%",
                      width: 34,
                      height: 34,
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      zIndex: 2,
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
              <div style={{ padding: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 8 }}>
                  <div>
                    <h3 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#ffffff" }}>
                      {language === "AM" && activeItemDetails.nameAm ? activeItemDetails.nameAm : activeItemDetails.nameEn}
                    </h3>
                    {activeItemDetails.nameAm && (
                      <div style={{ fontSize: 13, color: "#8b9ab8", marginTop: 2 }}>
                        {language === "AM" ? activeItemDetails.nameEn : activeItemDetails.nameAm}
                      </div>
                    )}
                  </div>
                  {!activeItemDetails.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setActiveItemDetails(null)}
                      style={{
                        background: "rgba(255, 255, 255, 0.08)",
                        border: "none",
                        borderRadius: "50%",
                        width: 30,
                        height: 30,
                        color: "#8b9ab8",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                      }}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 10, marginBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                    <span style={{ fontSize: 20, fontWeight: 800, color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
                      {activeItemDetails.priceETB.toLocaleString()} ETB
                    </span>
                    <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                      {activeItemDetails.pricingModel === "BY_WEIGHT"
                        ? (language === "AM" ? "/ ኪሎ ግራም" : "/ kg")
                        : (language === "AM" ? "/ እቃ" : "/ portion")}
                    </span>
                  </div>
                  {activeItemDetails.isFasting && (
                    <span
                      style={{
                        background: "var(--success-subtle)",
                        border: "1px solid rgba(34, 197, 94, 0.4)",
                        borderRadius: "var(--radius-sm)",
                        padding: "3px 8px",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "var(--success)",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <Leaf size={11} />
                      <span>{language === "AM" ? "የጾም ምግብ" : "Fasting Compliant"}</span>
                    </span>
                  )}
                </div>

                {(activeItemDetails.descriptionAm || activeItemDetails.descriptionEn) && (
                  <p style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.5, margin: "0 0 16px" }}>
                    {language === "AM" && activeItemDetails.descriptionAm
                      ? activeItemDetails.descriptionAm
                      : activeItemDetails.descriptionEn || activeItemDetails.descriptionAm}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setActiveItemDetails(null)}
                  style={{
                    width: "100%",
                    padding: "11px",
                    borderRadius: "10px",
                    background: "rgba(255, 255, 255, 0.08)",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    color: "#ffffff",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {language === "AM" ? "ዝጋ" : "Close"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Customer Reviews & Bot-Protected Feedback Modal */}
        <CustomerReviewsModal
          slug={slug}
          restaurantName={restaurant?.name || "Café & Restaurant"}
          selectedTable={selectedTable}
          language={language}
          isOpen={showReviewsModal}
          initialTab={reviewInitialTab}
          verifiedVisit={reviewVerifiedVisit}
          onClose={() => setShowReviewsModal(false)}
          onReviewSubmitted={(updatedStats) => {
            setReviewStats(updatedStats);
          }}
        />

        {/* Lucky Spin & Win Wheel Modal */}
        <LuckySpinModal
          isOpen={showLuckySpinModal}
          onClose={() => setShowLuckySpinModal(false)}
          orgSlug={slug}
          restaurantName={restaurant?.name}
          language={language}
        />
      </main>
    </div>
  );
}
