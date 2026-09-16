"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";
import { playNotificationSound } from "@/lib/notifications-client";
import {
  Monitor,
  Plus,
  Minus,
  Trash2,
  Search,
  Leaf,
  UtensilsCrossed,
  Send,
  CheckCircle2,
  DollarSign,
  Smartphone,
  CreditCard,
  Banknote,
  AlertCircle,
  X,
  Clock,
  Bell,
  Lock,
  Unlock,
  Receipt,
  RotateCcw,
  Check,
  DoorClosed,
  BedDouble,
  Utensils,
  RefreshCw,
  Printer,
  FileText,
  ShieldCheck,
  Cpu,
  Gift,
} from "lucide-react";
import { MenuItem } from "@/lib/features/menu";
import { RestaurantTable } from "@/lib/features/tables";
import { useLanguage } from "@/lib/i18n";
import { PosGridSkeleton } from "@/components/skeletons";
import { formatEthiopianTime } from "@/lib/time";
import InfoTooltip from "@/components/info-tooltip";
import ManagerPinModal from "@/components/manager-pin-modal";
import FiscalReceiptModal from "@/components/fiscal-receipt-modal";
import { FiscalReceipt, FiscalSettings, FiscalCounters } from "@/lib/features/fiscal";

interface CartItem {
  menuItemId: string;
  nameEn: string;
  nameAm?: string;
  priceETB: number;
  quantity: number;
  station: MenuItem["station"];
  notes?: string;
}

interface ServiceCallItem {
  id: string;
  tableNumber: number;
  tableName: string;
  type: string;
  status: string;
  createdAt: string;
}

const CATEGORIES = [
  { id: "ALL", label: "All", key: "allCategories" },
  { id: "TIBS", label: "Tibs & Meat", key: "categoryTibs" },
  { id: "WOT", label: "Wot & Stews", key: "categoryWot" },
  { id: "FASTING", label: "Fasting", key: "categoryFasting" },
  { id: "BEVERAGE", label: "Beverages", key: "categoryBeverage" },
  { id: "COFFEE", label: "Coffee", key: "categoryCoffee" },
  { id: "EXTRAS", label: "Sides", key: "categorySides" },
];

export default function PosRegisterPage() {
  const tenant = useTenant();
  const orgId = tenant?.org?.id;
  const { locale, t } = useLanguage();
  const hasRooms = tenant?.planCapabilities?.hasRooms === true;

  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Active Order / Cart State
  const [orderDestination, setOrderDestination] = useState<"TABLE" | "ROOM">("TABLE");
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>("");
  const [selectedTableId, setSelectedTableId] = useState<string>("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [fastingOnly, setFastingOnly] = useState(false);

  // Service Bell calls
  const [activeCalls, setActiveCalls] = useState<ServiceCallItem[]>([]);

  // Settle modal
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "TELEBIRR" | "CBE_BIRR" | "ROOM_CHARGE">("TELEBIRR");
  const [tipAmount, setTipAmount] = useState("");
  const [cashTendered, setCashTendered] = useState("");
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Anti-Theft: Manager PIN Void Modal
  const [showVoidPinModal, setShowVoidPinModal] = useState(false);
  const [managerPin, setManagerPin] = useState("");
  const [voidReason, setVoidReason] = useState("Customer cancellation");
  const [pendingVoidAction, setPendingVoidAction] = useState<(() => void) | null>(null);
  const [pinError, setPinError] = useState("");

  // Anti-Theft: Petty Cash Outflow Modal
  const [showPettyCashModal, setShowPettyCashModal] = useState(false);
  const [pettyAmount, setPettyAmount] = useState("");
  const [pettyCategory, setPettyCategory] = useState<string>("CHARCOAL");
  const [pettyNature, setPettyNature] = useState<"INVENTORY_RESTOCK" | "OPERATING_EXPENSE">("INVENTORY_RESTOCK");
  const [pettyNotes, setPettyNotes] = useState("");
  const [pettyLoading, setPettyLoading] = useState(false);

  // Anti-Theft: Shift Sessions & Z-Report Modal (Shifts do NOT auto-open!)
  const [activeShift, setActiveShift] = useState<any>(null);
  const [showOpenShiftModal, setShowOpenShiftModal] = useState(false);
  const [openCashierName, setOpenCashierName] = useState(tenant?.user?.name || "Cashier");
  const [openFloatInput, setOpenFloatInput] = useState("500");
  const [openNotesInput, setOpenNotesInput] = useState("");
  const [openShiftSubmitting, setOpenShiftSubmitting] = useState(false);
  const [showZReportModal, setShowZReportModal] = useState(false);
  const [shiftSummary, setShiftSummary] = useState<any>(null);
  const [openingFloat, setOpeningFloat] = useState("500");
  const [actualCashCounted, setActualCashCounted] = useState("");
  const [zReportLoading, setZReportLoading] = useState(false);
  const [finalZReport, setFinalZReport] = useState<any>(null);

  // Denomination Counter & Blind Reconciliation State
  const [useDenominations, setUseDenominations] = useState(true);
  const [denominations, setDenominations] = useState({
    n200: "",
    n100: "",
    n50: "",
    n10: "",
    n5: "",
    coins: "",
  });
  const [retainedFloat, setRetainedFloat] = useState("500");
  const [closeNotes, setCloseNotes] = useState("");
  const [showPrintSlipModal, setShowPrintSlipModal] = useState(false);
  const [printSlipReport, setPrintSlipReport] = useState<any>(null);

  // Mid-Shift X-Report State
  const [showXReportModal, setShowXReportModal] = useState(false);
  const [showXReportPinModal, setShowXReportPinModal] = useState(false);
  const [xReportLoading, setXReportLoading] = useState(false);
  const [xReportSummary, setXReportSummary] = useState<any>(null);

  // Ethiopian MOR Fiscal Machine State
  const [fiscalSettings, setFiscalSettings] = useState<FiscalSettings | null>(null);
  const [fiscalCounters, setFiscalCounters] = useState<FiscalCounters | null>(null);
  const [activeFiscalReceipt, setActiveFiscalReceipt] = useState<FiscalReceipt | null>(null);
  const [showFiscalModal, setShowFiscalModal] = useState(false);

  // Lucky Spin POS Integration
  const [settledSpinCode, setSettledSpinCode] = useState<string | null>(null);
  const [showLuckySpinPosModal, setShowLuckySpinPosModal] = useState(false);
  const [manualSpinAmount, setManualSpinAmount] = useState("");
  const [manualSpinLoading, setManualSpinLoading] = useState(false);
  const [manualSpinResult, setManualSpinResult] = useState<string | null>(null);
  const [posClaimCodeInput, setPosClaimCodeInput] = useState("");
  const [posClaimLoading, setPosClaimLoading] = useState(false);
  const [posClaimResult, setPosClaimResult] = useState<{ success: boolean; message: string } | null>(null);
  const [luckySpinEnabled, setLuckySpinEnabled] = useState(false);
  const [luckySpinMinSpend, setLuckySpinMinSpend] = useState(1500);

  const handleIssueLuckySpin = async (amount: number, orderId?: string, tableNumber?: string) => {
    if (!orgId || !luckySpinEnabled || amount < luckySpinMinSpend) return;
    try {
      const res = await fetch("/api/organization/lucky-spin/codes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId || "",
        },
        body: JSON.stringify({
          organizationId: orgId,
          billAmountETB: amount,
          orderId,
          tableNumber,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.spinCode) {
          setSettledSpinCode(data.spinCode.code);
        }
      }
    } catch (err) {
      console.error("Failed to auto-issue Lucky Spin code:", err);
    }
  };

  const handlePosRedeemClaim = async () => {
    const clean = posClaimCodeInput.trim().toUpperCase();
    if (!clean || !orgId) return;
    try {
      setPosClaimLoading(true);
      setPosClaimResult(null);
      const res = await fetch("/api/organization/lucky-spin/codes", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId || "",
        },
        body: JSON.stringify({
          organizationId: orgId,
          claimCode: clean,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to redeem voucher");
      setPosClaimResult({
        success: true,
        message: `Redeemed: ${data.claim.prizeTitle}! Please serve the guest.`,
      });
      setPosClaimCodeInput("");
    } catch (err: any) {
      setPosClaimResult({
        success: false,
        message: err.message || "Failed to redeem voucher.",
      });
    } finally {
      setPosClaimLoading(false);
    }
  };

  const calculatedDenominationTotal = useMemo(() => {
    const c200 = (parseInt(denominations.n200) || 0) * 200;
    const c100 = (parseInt(denominations.n100) || 0) * 100;
    const c50 = (parseInt(denominations.n50) || 0) * 50;
    const c10 = (parseInt(denominations.n10) || 0) * 10;
    const c5 = (parseInt(denominations.n5) || 0) * 5;
    const coins = parseFloat(denominations.coins) || 0;
    return c200 + c100 + c50 + c10 + c5 + coins;
  }, [denominations]);

  const effectiveCashCounted = useMemo(() => {
    return useDenominations ? calculatedDenominationTotal : (parseFloat(actualCashCounted) || 0);
  }, [useDenominations, calculatedDenominationTotal, actualCashCounted]);

  const calculatedSafeDrop = useMemo(() => {
    const ret = parseFloat(retainedFloat) || 0;
    return Math.max(0, effectiveCashCounted - ret);
  }, [effectiveCashCounted, retainedFloat]);

  const fetchData = async () => {
    if (!orgId) return;
    try {
      setLoading(true);
      const [tRes, mRes, zRes, fRes] = await Promise.all([
        fetch(`/api/tables?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/menu?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/cash/z-report?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/fiscal/settings?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
      ]);

      if (tRes.ok && mRes.ok) {
        const tData = await tRes.json();
        const mData = await mRes.json();
        setTables(tData.tables || []);
        setMenuItems((mData.items || []).filter((i: MenuItem) => i.inStock));

        if (tData.tables?.length > 0 && !selectedTableId) {
          setSelectedTableId(tData.tables[0].id);
        }
      }

      if (zRes && zRes.ok) {
        const zData = await zRes.json();
        setActiveShift(zData.activeShift || null);
        if (zData.activeShift?.openingFloatETB !== undefined) {
          setOpeningFloat(String(zData.activeShift.openingFloatETB));
        }
      }

      if (fRes && fRes.ok) {
        const fData = await fRes.json();
        setFiscalSettings(fData.settings || null);
        setFiscalCounters(fData.counters || null);
      }

      // Fetch Lucky Spin campaign status
      try {
        const lsRes = await fetch("/api/organization/lucky-spin", {
          headers: { "x-organization-id": orgId },
        });
        if (lsRes.ok) {
          const lsData = await lsRes.json();
          setLuckySpinEnabled(Boolean(lsData.config?.enabled));
          if (lsData.config?.minSpendETB) {
            setLuckySpinMinSpend(lsData.config.minSpendETB);
          }
        }
      } catch (lsErr) {
        // Silently continue
      }
    } catch (err) {
      console.error("Failed to load POS data", err);
    } finally {
      setLoading(false);
    }
  };

  // Poll Service Calls every 6s
  const prevServiceCallsRef = useRef<Set<string>>(new Set());
  const initialCallsLoadedRef = useRef(false);

  const fetchServiceCalls = async () => {
    if (!orgId) return;
    if (typeof document !== "undefined" && document.hidden) return;
    try {
      const res = await fetch(`/api/service-calls?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        const pending: ServiceCallItem[] = data.calls?.filter((c: any) => c.status === "PENDING") || [];

        // Play chime if new calls arrived
        if (initialCallsLoadedRef.current) {
          const hasNew = pending.some((c) => !prevServiceCallsRef.current.has(c.id));
          if (hasNew) {
            playNotificationSound("service_bell");
          }
        }

        prevServiceCallsRef.current = new Set(pending.map((c) => c.id));
        initialCallsLoadedRef.current = true;
        setActiveCalls(pending);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchData();
    fetchServiceCalls();
    const timer = setInterval(fetchServiceCalls, 6000);
    const handleVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchServiceCalls();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [orgId]);

  const acknowledgeCall = async (callId: string) => {
    if (!orgId) return;
    try {
      await fetch("/api/service-calls", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: orgId,
          callId,
          status: "ACKNOWLEDGED",
          staffName: tenant?.user?.name || "Server",
        }),
      });
      setActiveCalls((prev) => prev.filter((c) => c.id !== callId));
    } catch {
      // ignore
    }
  };

  const selectedTable = useMemo(() => {
    return tables.find((t) => t.id === selectedTableId) || null;
  }, [tables, selectedTableId]);

  const dynamicHotelRooms = useMemo(() => {
    const dbRooms = tables
      .filter((t) => t.section === "ROOMS" || t.name?.toLowerCase().includes("room"))
      .map((t) => (t.name?.toLowerCase().startsWith("room") ? t.name.replace(/[^0-9]/g, "") : t.tableNumber.toString()))
      .filter(Boolean);
    return Array.from(new Set(dbRooms)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [tables]);

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((ci) => ci.menuItemId === item.id);
      if (existing) {
        return prev.map((ci) =>
          ci.menuItemId === item.id ? { ...ci, quantity: ci.quantity + 1 } : ci
        );
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          nameEn: item.nameEn,
          nameAm: item.nameAm,
          priceETB: item.priceETB,
          quantity: 1,
          station: item.station,
        },
      ];
    });
  };

  const updateQuantity = (menuItemId: string, delta: number) => {
    setCart((prev) => {
      return prev
        .map((ci) => {
          if (ci.menuItemId === menuItemId) {
            const next = ci.quantity + delta;
            return next > 0 ? { ...ci, quantity: next } : null;
          }
          return ci;
        })
        .filter(Boolean) as CartItem[];
    });
  };

  // Anti-Theft Protected: Request Manager PIN before clearing cart or voiding
  const requestClearCartWithPin = () => {
    if (cart.length === 0) return;
    setPendingVoidAction(() => () => {
      setCart([]);
    });
    setManagerPin("");
    setPinError("");
    setShowVoidPinModal(true);
  };

  const handleVerifyManagerPin = async () => {
    const configuredPin = (tenant?.org?.branding as any)?.managerPin || (tenant?.org as any)?.metadata?.managerPin;
    if (!configuredPin) {
      // If the hotel has not yet set a security PIN in settings, guide them
      setPinError("No Manager PIN configured yet. Set a PIN in Staff & Hotel Settings.");
      return;
    }

    if (managerPin.trim() !== configuredPin.trim()) {
      setPinError("Invalid Manager PIN. Contact the supervisor or floor manager.");
      return;
    }

    // Log the void into audit trail
    if (orgId && cart.length > 0) {
      try {
        const itemSummary = cart.map((c) => `${c.nameEn} x${c.quantity}`).join(", ");
        const amountETB = cart.reduce((acc, c) => acc + c.priceETB * c.quantity, 0);

        await fetch("/api/cash/void-log", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            organizationId: orgId,
            tableNumber: selectedTable?.tableNumber,
            itemSummary,
            amountETB,
            reason: voidReason,
            staffName: tenant?.user?.name || "Server",
          }),
        });
      } catch (err) {
        console.error("Failed to log void audit", err);
      }
    }

    if (pendingVoidAction) {
      pendingVoidAction();
    }

    setShowVoidPinModal(false);
    setMessage({ text: "Action authorized by manager PIN and logged.", type: "success" });
  };

  const totals = useMemo(() => {
    const subtotal = cart.reduce((acc, it) => acc + it.priceETB * it.quantity, 0);
    const serviceCharge = orderDestination === "ROOM" ? Math.round(subtotal * 0.10 * 100) / 100 : 0;
    const vat = Math.round(subtotal * 0.15 * 100) / 100;
    const total = subtotal + serviceCharge + vat;
    return { subtotal, serviceCharge, vat, total };
  }, [cart, orderDestination]);

  // Next standard Ethiopian currency banknote for 1-tap tender change calculation
  const nextRoundNote = useMemo(() => {
    const tot = totals.total;
    if (tot <= 0) return null;
    const notes = [50, 100, 200, 500, 1000];
    for (const n of notes) {
      if (n > tot) return n;
    }
    return Math.ceil(tot / 500) * 500;
  }, [totals.total]);

  // Send Order to Kitchen / KDS
  const handleSendToKitchen = async () => {
    const isRoom = orderDestination === "ROOM";
    if ((!isRoom && !selectedTable) || cart.length === 0 || !orgId) return;
    try {
      setProcessing(true);
      const targetTableId = isRoom ? `room-${selectedRoomNumber}` : selectedTable!.id;
      const targetTableNumber = isRoom ? (parseInt(selectedRoomNumber) || 100) : selectedTable!.tableNumber;
      const targetTableName = isRoom ? `Room ${selectedRoomNumber}` : selectedTable!.name;

      const res = await fetch(`/api/orders?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          tableId: targetTableId,
          tableNumber: targetTableNumber,
          tableName: targetTableName,
          orderType: isRoom ? "ROOM_SERVICE" : "DINE_IN",
          roomNumber: isRoom ? selectedRoomNumber : undefined,
          serviceChargeRate: isRoom ? 0.10 : 0,
          items: cart,
        }),
      });

      if (!res.ok) throw new Error("Failed to send order to kitchen");

      setMessage({
        text: isRoom
          ? `Room Service ticket sent to kitchen for Room #${selectedRoomNumber}!`
          : `Order routed to Kitchen/Bar for Table #${selectedTable?.tableNumber}!`,
        type: "success",
      });
      setCart([]);
      await fetchData();
    } catch (err: any) {
      setMessage({ text: err.message || "Failed to dispatch order", type: "error" });
    } finally {
      setProcessing(false);
    }
  };

  // Settle Order Directly from POS
  const handleSettleOrder = async () => {
    if (!activeShift) {
      setShowOpenShiftModal(true);
      setMessage({ text: t("shiftGateBanner") || "Till Register Closed: Please open a cashier shift to record float and begin taking orders.", type: "error" });
      return;
    }
    const isRoom = orderDestination === "ROOM";
    if ((!isRoom && !selectedTable) || cart.length === 0 || !orgId) return;
    try {
      setProcessing(true);
      const targetTableId = isRoom ? `room-${selectedRoomNumber}` : selectedTable!.id;
      const targetTableNumber = isRoom ? (parseInt(selectedRoomNumber) || 100) : selectedTable!.tableNumber;
      const targetTableName = isRoom ? `Room ${selectedRoomNumber}` : selectedTable!.name;

      const orderRes = await fetch(`/api/orders?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          tableId: targetTableId,
          tableNumber: targetTableNumber,
          tableName: targetTableName,
          orderType: isRoom ? "ROOM_SERVICE" : "DINE_IN",
          roomNumber: isRoom ? selectedRoomNumber : undefined,
          serviceChargeRate: isRoom ? 0.10 : 0,
          items: cart,
        }),
      });

      if (!orderRes.ok) throw new Error("Could not initialize order");
      const { order } = await orderRes.json();

      const settleRes = await fetch(`/api/orders/${order.id}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          action: "settle",
          paymentMethod,
          tipAmountETB: parseFloat(tipAmount) || 0,
        }),
      });

      if (!settleRes.ok) throw new Error("Could not settle payment");

      // Auto-issue official MOR Fiscal Receipt with sequential FS No. and QR verification
      try {
        const fiscalRes = await fetch("/api/fiscal/receipt", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify({
            organizationId: orgId,
            orderId: order.id,
            cashTenderedETB: parseFloat(cashTendered) || undefined,
            cashierName: tenant?.user?.name || "Cashier",
          }),
        });
        if (fiscalRes.ok) {
          const fData = await fiscalRes.json();
          if (fData.receipt) {
            setActiveFiscalReceipt(fData.receipt);
            setShowFiscalModal(true);
            setFiscalCounters((prev: any) => ({
              ...prev,
              lastFsNumber: fData.receipt.fsNumber,
              grandTotalETB: (prev?.grandTotalETB || 0) + fData.receipt.totalETB,
            }));
          }
        }
      } catch (fErr) {
        console.error("Fiscal receipt issuance failed:", fErr);
      }

      // Check if bill qualifies for Lucky Spin (>= minSpend ETB and campaign enabled)
      const billTotal = Number(order.totalETB) || 0;
      if (luckySpinEnabled && billTotal >= luckySpinMinSpend) {
        handleIssueLuckySpin(billTotal, order.id, isRoom ? selectedRoomNumber : (selectedTable?.tableNumber ? String(selectedTable.tableNumber) : undefined));
      }

      setMessage({
        text: isRoom
          ? (paymentMethod === "ROOM_CHARGE"
              ? `Room #${selectedRoomNumber} charged to room folio!`
              : `Room #${selectedRoomNumber} bill settled via ${paymentMethod}!`)
          : `Table #${selectedTable?.tableNumber} bill settled successfully!`,
        type: "success",
      });
      setCart([]);
      setShowSettleModal(false);
      setTipAmount("");
      setCashTendered("");
      await fetchData();
    } catch (err: any) {
      setMessage({ text: err.message || "Settlement failed", type: "error" });
    } finally {
      setProcessing(false);
    }
  };

  // Instant 1-Tap Quick Settle for peak morning rush
  const handleQuickDirectSettle = async (method: "CASH" | "TELEBIRR", tenderedAmount?: number) => {
    if (!activeShift) {
      setShowOpenShiftModal(true);
      setMessage({ text: t("shiftGateBanner") || "Till Register Closed: Please open a cashier shift to record float and begin taking orders.", type: "error" });
      return;
    }
    const isRoom = orderDestination === "ROOM";
    if ((!isRoom && !selectedTable) || cart.length === 0 || !orgId) return;
    try {
      setProcessing(true);
      const targetTableId = isRoom ? `room-${selectedRoomNumber}` : selectedTable!.id;
      const targetTableNumber = isRoom ? (parseInt(selectedRoomNumber) || 100) : selectedTable!.tableNumber;
      const targetTableName = isRoom ? `Room ${selectedRoomNumber}` : selectedTable!.name;

      const orderRes = await fetch(`/api/orders?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          tableId: targetTableId,
          tableNumber: targetTableNumber,
          tableName: targetTableName,
          orderType: isRoom ? "ROOM_SERVICE" : "DINE_IN",
          roomNumber: isRoom ? selectedRoomNumber : undefined,
          serviceChargeRate: isRoom ? 0.10 : 0,
          items: cart,
        }),
      });

      if (!orderRes.ok) throw new Error("Could not initialize order");
      const { order } = await orderRes.json();

      const settleRes = await fetch(`/api/orders/${order.id}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          action: "settle",
          paymentMethod: method,
          tipAmountETB: 0,
        }),
      });

      if (!settleRes.ok) throw new Error("Could not settle payment");

      // Auto-issue official MOR Fiscal Receipt for quick 1-tap settlement
      try {
        const fiscalRes = await fetch("/api/fiscal/receipt", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify({
            organizationId: orgId,
            orderId: order.id,
            cashTenderedETB: tenderedAmount || undefined,
            cashierName: tenant?.user?.name || "Cashier",
          }),
        });
        if (fiscalRes.ok) {
          const fData = await fiscalRes.json();
          if (fData.receipt) {
            setActiveFiscalReceipt(fData.receipt);
            setShowFiscalModal(true);
            setFiscalCounters((prev: any) => ({
              ...prev,
              lastFsNumber: fData.receipt.fsNumber,
              grandTotalETB: (prev?.grandTotalETB || 0) + fData.receipt.totalETB,
            }));
          }
        }
      } catch (fErr) {
        console.error("Quick fiscal receipt issuance failed:", fErr);
      }

      // Check if bill qualifies for Lucky Spin (>= minSpend ETB and campaign enabled)
      if (luckySpinEnabled && totals.total >= luckySpinMinSpend) {
        handleIssueLuckySpin(totals.total, order.id, selectedTable?.tableNumber ? String(selectedTable.tableNumber) : undefined);
      }

      const change = tenderedAmount && tenderedAmount > totals.total ? (tenderedAmount - totals.total).toFixed(2) : "0.00";
      const changeMsg = parseFloat(change) > 0 ? ` • Change: ${change} ETB` : "";

      setMessage({
        text: `Settled via ${method}! Total: ${totals.total.toFixed(2)} ETB${changeMsg}`,
        type: "success",
      });
      setCart([]);
      await fetchData();
    } catch (err: any) {
      setMessage({ text: err.message || "Quick settle failed", type: "error" });
    } finally {
      setProcessing(false);
    }
  };

  // Handle Petty Cash Outflow Submission
  const handleRecordPettyCash = async () => {
    if (!orgId || !pettyAmount) return;
    try {
      setPettyLoading(true);
      const res = await fetch("/api/cash/outflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: orgId,
          amountETB: parseFloat(pettyAmount),
          category: pettyCategory,
          nature: pettyNature,
          notes: pettyNotes,
          recordedBy: tenant?.user?.name || "Cashier",
        }),
      });
      if (!res.ok) throw new Error("Failed to record petty cash");
      setShowPettyCashModal(false);
      setPettyAmount("");
      setPettyNotes("");
      setMessage({ text: `Recorded ${pettyAmount} ETB petty cash payout for ${pettyCategory} (${pettyNature === "INVENTORY_RESTOCK" ? "Restock" : "OPEX"})`, type: "success" });
    } catch (err: any) {
      setMessage({ text: err.message || "Failed to record outflow", type: "error" });
    } finally {
      setPettyLoading(false);
    }
  };

  // Explicitly Open Cashier Shift (Shifts do NOT auto-open!)
  const handleStartShift = async () => {
    if (!orgId) return;
    try {
      setOpenShiftSubmitting(true);
      const res = await fetch("/api/cash/z-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "OPEN",
          organizationId: orgId,
          cashierName: openCashierName.trim() || tenant?.user?.name || "Cashier",
          openingFloatETB: parseFloat(openFloatInput) || 0,
          notes: openNotesInput,
        }),
      });
      if (!res.ok) throw new Error("Failed to open shift");
      const data = await res.json();
      setActiveShift(data.activeShift);
      if (data.activeShift?.openingFloatETB !== undefined) {
        setOpeningFloat(String(data.activeShift.openingFloatETB));
        setRetainedFloat(String(data.activeShift.openingFloatETB));
      }
      setShowOpenShiftModal(false);
      setMessage({ text: t("shiftOpenedSuccess") || "Shift opened successfully!", type: "success" });
    } catch (err: any) {
      setMessage({ text: err.message || "Failed to open shift", type: "error" });
    } finally {
      setOpenShiftSubmitting(false);
    }
  };

  // Open Shift Z-Report Drawer & Load Metrics (Blind Close Mode)
  const handleOpenZReport = async () => {
    if (!orgId) return;
    try {
      setShowZReportModal(true);
      setFinalZReport(null);
      setActualCashCounted("");
      setDenominations({ n200: "", n100: "", n50: "", n10: "", n5: "", coins: "" });
      setCloseNotes("");
      const res = await fetch(`/api/cash/z-report?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        setShiftSummary(data.summary);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Open Mid-Shift X-Report (Audit without closing)
  const handleOpenXReport = async () => {
    if (!orgId) return;
    try {
      setXReportLoading(true);
      const res = await fetch(`/api/cash/z-report?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        setXReportSummary(data.summary);
        setShowXReportModal(true);
      }
    } catch (err) {
      console.error("Failed to load X-report", err);
    } finally {
      setXReportLoading(false);
    }
  };

  // Finalize Shift Z-Report
  const handleFinalizeZReport = async () => {
    if (!orgId) return;
    const retFloat = parseFloat(retainedFloat) || 0;
    const safeDrop = Math.max(0, effectiveCashCounted - retFloat);

    try {
      setZReportLoading(true);
      const res = await fetch("/api/cash/z-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: orgId,
          cashierName: tenant?.user?.name || activeShift?.cashierName || "Cashier",
          openingFloatETB: parseFloat(openingFloat) || 0,
          actualCashCountedETB: effectiveCashCounted,
          retainedFloatETB: retFloat,
          safeDropETB: safeDrop,
          cashDenominations: useDenominations
            ? {
                n200: parseInt(denominations.n200) || 0,
                n100: parseInt(denominations.n100) || 0,
                n50: parseInt(denominations.n50) || 0,
                n10: parseInt(denominations.n10) || 0,
                n5: parseInt(denominations.n5) || 0,
                coins: parseFloat(denominations.coins) || 0,
              }
            : undefined,
          notes: closeNotes || "End of shift drawer close",
        }),
      });
      if (!res.ok) throw new Error("Failed to close shift");
      const data = await res.json();
      setFinalZReport(data.zReport);
      setActiveShift(null); // Shift is closed - shifts do NOT auto-open!
      setMessage({ text: "Shift closed & Z-Report balanced successfully!", type: "success" });
    } catch (err: any) {
      setMessage({ text: err.message || "Failed to finalize shift", type: "error" });
    } finally {
      setZReportLoading(false);
    }
  };

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchesCategory = selectedCategory === "ALL" || item.category === selectedCategory;
      const matchesFasting = !fastingOnly || item.isFasting;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.nameEn.toLowerCase().includes(q) ||
        (item.nameAm && item.nameAm.toLowerCase().includes(q));

      return matchesCategory && matchesFasting && matchesSearch;
    });
  }, [menuItems, selectedCategory, fastingOnly, searchQuery]);

  return (
    <>
      <Header
        title={t("posSpeedTill")}
        subtitle={t("posSubtitle")}
      />

      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "16px 24px" }}>
        {/* Top Control Bar: Petty Cash & Shift Z-Report */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{t("cashControls")}:</span>
              <InfoTooltip
                title="Petty Cash & Shift Drawers"
                titleAm="የጥቃቅን ወጪ እና ፈረቃ መዝጊያ"
                description="Record mid-shift payouts (milk, charcoal, transport) so your expected cash balances at shift end."
                descriptionAm="በፈረቃ መሃል የሚወጡ ጥቃቅን ወጪዎችን (ከሰል፣ ወተት) ይመዝግቡ፤ ይህም በፈረቃ መጨረሻ የካዝና ሂሳብ ትክክል እንዲሆን ያደርጋል።"
                tip="Unrecorded cash payouts are the #1 cause of shift closing discrepancies."
                tipAm="ያልተመዘገቡ ጥቃቅን ወጪዎች ለፈረቃ መዝጊያ የገንዘብ ጉድለት ዋና ምክንያት ናቸው።"
                side="bottom"
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowPettyCashModal(true)}
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
            >
              <Banknote size={14} style={{ color: "var(--warning)" }} />
              <span>{t("pettyCashPayout")}</span>
            </button>
            {!activeShift ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowOpenShiftModal(true)}
                style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
              >
                <Unlock size={14} />
                <span>{t("openShiftBtn")}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowXReportPinModal(true)}
                  style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
                  title="Mid-Shift Till Audit (Non-destructive)"
                >
                  <FileText size={14} style={{ color: "var(--info, #38bdf8)" }} />
                  <span>{t("xReportAction")}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleOpenZReport}
                  style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
                >
                  <Receipt size={14} style={{ color: "var(--accent)" }} />
                  <span>{t("shiftZReport")} (#{activeShift.shiftNumber})</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowLuckySpinPosModal(true)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    background: "rgba(245, 158, 11, 0.12)",
                    border: "1px solid rgba(251, 191, 36, 0.3)",
                    color: "#fbbf24",
                  }}
                  title="Lucky Spin Code Generator & Voucher Redemption"
                >
                  <Gift size={14} />
                  <span>Lucky Spin</span>
                </button>
              </>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {/* Ethiopian Ministry of Revenues Fiscal Device Status Pill */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "3px 9px",
                borderRadius: 12,
                background: fiscalSettings?.mode === "HARDWARE_FISCAL_PRINTER"
                  ? "var(--success-subtle, rgba(16, 185, 129, 0.12))"
                  : fiscalSettings?.mode === "TRAINING_NON_FISCAL"
                  ? "var(--warning-subtle, rgba(245, 158, 11, 0.12))"
                  : "var(--accent-subtle, rgba(54, 200, 25, 0.12))",
                border: "1px solid var(--border-subtle)",
                fontSize: 11.5,
              }}
              title={fiscalSettings?.mrc ? `MRC: ${fiscalSettings.mrc} • TIN: ${fiscalSettings.tinNumber}` : "MOR Fiscal Register"}
            >
              <ShieldCheck
                size={13}
                style={{
                  color: fiscalSettings?.mode === "TRAINING_NON_FISCAL"
                    ? "var(--warning)"
                    : fiscalSettings?.mode === "HARDWARE_FISCAL_PRINTER"
                    ? "var(--success)"
                    : "var(--accent)",
                }}
              />
              <span style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                {fiscalSettings?.mode === "HARDWARE_FISCAL_PRINTER"
                  ? "MOR Hardware POS"
                  : fiscalSettings?.mode === "TRAINING_NON_FISCAL"
                  ? "Training Mode"
                  : "Virtual MOR Mode"}
              </span>
              <span style={{ color: "var(--text-muted)", fontSize: 10.5 }}>
                (FS #{fiscalCounters?.lastFsNumber || 0})
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-muted)" }}>
              <span>{t("antiTheftVoidGuard")}:</span>
              <span style={{ color: "var(--success)", fontWeight: 600 }}>{t("activePinProtected")}</span>
              <InfoTooltip
                title="Anti-Theft Void Guard"
                titleAm="ስርቆት መከላከያ የሰረዛ ቁልፍ"
                description="Prevents cashiers from clearing or voiding ordered tickets after taking cash without supervisor authorization."
                descriptionAm="ገንዘብ ተቀባዮች ከደንበኛ ገንዘብ ከተቀበሉ በኋላ ያዘዙትን ትኬት ያለሱፐርቫይዘር ፈቃድ እንዳይሰርዙ ወይም እንዳያጠፉ ይከላከላል።"
                tip="All void attempts are recorded in the owner audit log."
                tipAm="ሁሉም የሰረዛ ሙከራዎች በባለቤቱ የኦዲት መዝገብ ላይ ይመዘገባሉ።"
                side="bottom"
              />
            </div>
          </div>
        </div>

        {/* Till Closed Shift Gate Alert */}
        {!activeShift && (
          <div
            style={{
              background: "rgba(245, 158, 11, 0.10)",
              border: "1.5px solid var(--warning)",
              borderRadius: "var(--radius-md)",
              padding: "12px 18px",
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Lock size={18} style={{ color: "var(--warning)" }} />
              <div>
                <span style={{ fontWeight: 700, fontSize: 13.5, color: "var(--text-primary)" }}>
                  {t("shiftGateBanner")}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowOpenShiftModal(true)}
              style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}
            >
              <Unlock size={14} />
              <span>{t("openShiftBtn")}</span>
            </button>
          </div>
        )}

        {/* Live Service Bell Notifications Ticker */}
        {activeCalls.length > 0 && (
          <div
            style={{
              background: "var(--warning-subtle)",
              border: "1px solid var(--warning)",
              borderRadius: "var(--radius-md)",
              padding: "10px 16px",
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Bell size={18} style={{ color: "var(--warning)" }} />
              <div>
                <span style={{ fontWeight: 700, color: "var(--text-primary)", fontSize: 13.5 }}>
                  {t("customerServiceCalls")} ({activeCalls.length}):
                </span>
                <span style={{ fontSize: 13, color: "var(--text-secondary)", marginLeft: 8 }}>
                  {activeCalls.map((c) => `Table #${c.tableNumber} (${c.type.replace("_", " ")})`).join(" • ")}
                </span>
              </div>
            </div>

            <div style={{ display: "flex", gap: 6 }}>
              {activeCalls.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => acknowledgeCall(c.id)}
                  style={{
                    background: "var(--warning)",
                    color: "var(--text-inverse)",
                    fontWeight: 700,
                    fontSize: 11,
                    padding: "4px 8px",
                  }}
                >
                  {t("attendTable")} #{c.tableNumber}
                </button>
              ))}
            </div>
          </div>
        )}

        {message && (
          <div
            style={{
              padding: "10px 16px",
              borderRadius: "var(--radius-md)",
              marginBottom: 16,
              fontSize: 13.5,
              display: "flex",
              alignItems: "center",
              gap: 8,
              background: message.type === "success" ? "var(--success-subtle)" : "var(--danger-subtle)",
              color: message.type === "success" ? "var(--success)" : "var(--danger)",
              border: `1px solid ${message.type === "success" ? "var(--success)" : "var(--danger)"}`,
            }}
          >
            {message.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{message.text}</span>
          </div>
        )}

        <div className="pos-main-grid">
          {/* Left Panel: Table Selector & Menu Grid */}
          <div>
            {/* Table / Room Selector Bar */}
            <div className="card" style={{ padding: 14, marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                {hasRooms ? (
                  <div style={{ display: "flex", gap: 6, background: "var(--bg-elevated)", padding: 3, borderRadius: "var(--radius-sm)" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderDestination("TABLE");
                        setPaymentMethod("TELEBIRR");
                      }}
                      style={{
                        padding: "5px 12px",
                        borderRadius: "var(--radius-sm)",
                        border: "none",
                        background: orderDestination === "TABLE" ? "var(--accent)" : "transparent",
                        color: orderDestination === "TABLE" ? "#fff" : "var(--text-secondary)",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <Utensils size={13} />
                      <span>{t("diningTables")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderDestination("ROOM");
                        setPaymentMethod("ROOM_CHARGE");
                      }}
                      style={{
                        padding: "5px 12px",
                        borderRadius: "var(--radius-sm)",
                        border: "none",
                        background: orderDestination === "ROOM" ? "var(--accent)" : "transparent",
                        color: orderDestination === "ROOM" ? "#fff" : "var(--text-secondary)",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <BedDouble size={13} />
                      <span>{t("hotelRoomsService")}</span>
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-primary)", fontWeight: 700, fontSize: 13 }}>
                    <Utensils size={15} style={{ color: "var(--accent)" }} />
                    <span>{t("diningTables")}</span>
                  </div>
                )}

                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  {hasRooms && orderDestination === "ROOM" ? (
                    <span style={{ color: "var(--purple)", fontWeight: 600 }}>{t("serviceChargeIncluded")}</span>
                  ) : (
                    t("standardDineIn")
                  )}
                </div>
              </div>

              {orderDestination === "TABLE" ? (
                tables.length === 0 ? (
                  <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                    {t("noTablesFound")}
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                    {tables.map((t) => {
                      const active = selectedTableId === t.id;
                      const isOccupied = t.status === "OCCUPIED" || t.status === "BILL_REQUESTED";
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelectedTableId(t.id);
                            setCart([]);
                          }}
                          style={{
                            padding: "8px 14px",
                            borderRadius: "var(--radius-md)",
                            fontSize: 13,
                            fontWeight: active ? 700 : 500,
                            background: active
                              ? "var(--accent)"
                              : isOccupied
                              ? "var(--warning-subtle)"
                              : "var(--bg-elevated)",
                            color: active ? "#ffffff" : isOccupied ? "var(--warning)" : "var(--text-primary)",
                            border: active
                              ? "1px solid var(--accent)"
                              : isOccupied
                              ? "1px solid var(--warning)"
                              : "1px solid var(--border-subtle)",
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <span>#{t.tableNumber}</span>
                          <span style={{ fontSize: 11, opacity: 0.8 }}>({t.name})</span>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>{t("roomNumber")}:</label>
                      <input
                        type="text"
                        placeholder={t("enterRoomNumberPlaceholder")}
                        className="form-input"
                        style={{ height: 36, width: 140, fontSize: 13, fontWeight: 700 }}
                        value={selectedRoomNumber}
                        onChange={(e) => {
                          setSelectedRoomNumber(e.target.value.trim());
                          setCart([]);
                        }}
                      />
                    </div>

                    {dynamicHotelRooms.length > 0 && (
                      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
                        {dynamicHotelRooms.map((room) => {
                          const active = selectedRoomNumber === room;
                          return (
                            <button
                              key={room}
                              type="button"
                              onClick={() => {
                                setSelectedRoomNumber(room);
                                setCart([]);
                              }}
                              style={{
                                padding: "6px 12px",
                                borderRadius: "var(--radius-md)",
                                fontSize: 12.5,
                                fontWeight: active ? 700 : 500,
                                background: active ? "var(--accent)" : "var(--bg-elevated)",
                                color: active ? "#ffffff" : "var(--text-primary)",
                                border: active ? "1px solid var(--accent)" : "1px solid var(--border-subtle)",
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                                display: "flex",
                                alignItems: "center",
                                gap: 5,
                              }}
                            >
                              <DoorClosed size={12} style={{ opacity: active ? 1 : 0.6 }} />
                              <span>{locale === "am" ? `ክፍል ${room}` : `Room ${room}`}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {!selectedRoomNumber && (
                    <div style={{ fontSize: 12, color: "var(--warning)", fontStyle: "italic" }}>
                      {locale === "am" ? "የትዕዛዝ ክፍል ቁጥር ከላይ ያስገቡ ወይም ክፍል ይምረጡ።" : "Enter a hotel room number above or choose a room pill to take an order."}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Filter & Search Bar */}
            <div style={{ display: "flex", gap: 12, marginBottom: 14, alignItems: "center" }}>
              <div style={{ position: "relative", flex: 1 }}>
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
                  placeholder={t("searchDishesPlaceholder")}
                  className="form-input"
                  style={{ paddingLeft: 36, height: 38 }}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${fastingOnly ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setFastingOnly(!fastingOnly)}
                  style={{ display: "flex", alignItems: "center", gap: 6, height: 38 }}
                >
                  <Leaf size={14} />
                  <span>{t("yeTsomOnly")}</span>
                </button>
                <InfoTooltip
                  title="Ethiopian Fasting Filter"
                  titleAm="የጾም ምግብ ማጣሪያ"
                  description="Instantly hides meat and dairy dishes during Wednesday, Friday, and Orthodox fasting seasons (Tsome)."
                  descriptionAm="በረቡዕ፣ አርብ እና በጾም ወቅት የስጋና የወተት ምግቦችን በቅጽበት በመደበቅ የጾም ምግቦችን ብቻ ያሳያል።"
                  tip="Helps waiters avoid accidentally ringing up non-fasting items during Lent."
                  tipAm="አስተናጋጆች በጾም ወቅት ስህተት እንዳይሰሩ ይረዳል።"
                  side="top"
                />
              </div>
            </div>

            {/* Category Tabs */}
            <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 6, marginBottom: 16 }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "20px",
                    fontSize: 12,
                    fontWeight: selectedCategory === cat.id ? 600 : 500,
                    background: selectedCategory === cat.id ? "var(--accent)" : "var(--bg-elevated)",
                    color: selectedCategory === cat.id ? "#ffffff" : "var(--text-secondary)",
                    border: "1px solid var(--border-subtle)",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {t(cat.key as any) || cat.label}
                </button>
              ))}
            </div>

            {/* Dish Grid */}
            {loading ? (
              <PosGridSkeleton count={8} />
            ) : filteredItems.length === 0 ? (
              <div style={{ textAlign: "center", padding: "48px 0", color: "var(--text-muted)" }}>
                {t("noDishesFound")}
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
                {filteredItems.map((item) => (
                  <div
                    key={item.id}
                    className="card card-hover"
                    onClick={() => addToCart(item)}
                    style={{
                      padding: 12,
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      userSelect: "none",
                    }}
                  >
                    <div>
                      {item.imageUrl ? (
                        <div
                          style={{
                            width: "100%",
                            height: 90,
                            borderRadius: "var(--radius-sm)",
                            overflow: "hidden",
                            marginBottom: 8,
                            background: "var(--bg-elevated)",
                          }}
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.nameEn}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                            }}
                          />
                        </div>
                      ) : null}

                      <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)", lineHeight: 1.2 }}>
                        {locale === "am" && item.nameAm ? item.nameAm : item.nameEn}
                      </div>
                      {locale === "am" ? (
                        <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 2 }}>
                          {item.nameEn}
                        </div>
                      ) : item.nameAm ? (
                        <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 2 }}>
                          {item.nameAm}
                        </div>
                      ) : null}
                    </div>

                    <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--accent)" }}>
                        {item.priceETB} ETB
                      </div>
                      <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                        {item.pricingModel === "BY_WEIGHT" ? `/ ${t("kilogram")}` : ""}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Panel: Current Ticket / Order Cart */}
          <div
            className="card"
            style={{
              padding: 18,
              display: "flex",
              flexDirection: "column",
              height: "calc(100vh - 120px)",
              position: "sticky",
              top: 20,
            }}
          >
            {/* Ticket Header */}
            <div style={{ borderBottom: "1px solid var(--border-subtle)", paddingBottom: 12, marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
                  {orderDestination === "ROOM"
                    ? `${t("roomNumber")} #${selectedRoomNumber}`
                    : selectedTable
                    ? selectedTable.name
                    : t("selectTable")}
                </div>
                {orderDestination === "ROOM" ? (
                  <span
                    className="badge"
                    style={{
                      fontSize: 11,
                      background: "var(--purple-subtle)",
                      color: "var(--purple)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    {t("roomService")}
                  </span>
                ) : selectedTable ? (
                  <span className="badge" style={{ fontSize: 11 }}>
                    {selectedTable.section}
                  </span>
                ) : null}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("orderItems")}</div>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={requestClearCartWithPin}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--danger)",
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Lock size={11} />
                    <span>{t("voidCart")}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Ticket Line Items */}
            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, paddingRight: 4 }}>
              {cart.length === 0 ? (
                <div style={{ textAlign: "center", padding: "48px 0", color: "var(--text-muted)", fontSize: 13 }}>
                  {t("tapDishesToAdd")}
                </div>
              ) : (
                cart.map((ci) => (
                  <div
                    key={ci.menuItemId}
                    style={{
                      background: "var(--bg-elevated)",
                      borderRadius: "var(--radius-md)",
                      padding: "8px 10px",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>
                        {locale === "am" && ci.nameAm ? ci.nameAm : ci.nameEn}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>
                        {ci.priceETB * ci.quantity} ETB
                      </div>
                    </div>

                    {/* Quantity controls & Quick Multipliers */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        {[2, 3, 5].map((mult) => (
                          <button
                            key={mult}
                            type="button"
                            onClick={() => {
                              setCart((prev) =>
                                prev.map((item) =>
                                  item.menuItemId === ci.menuItemId ? { ...item, quantity: mult } : item
                                )
                              );
                            }}
                            style={{
                              padding: "2px 5px",
                              fontSize: 10.5,
                              fontWeight: 700,
                              borderRadius: "var(--radius-sm)",
                              border: "1px solid var(--border)",
                              background: ci.quantity === mult ? "var(--accent)" : "var(--bg-base)",
                              color: ci.quantity === mult ? "#ffffff" : "var(--text-muted)",
                              cursor: "pointer",
                            }}
                            title={`Set quantity to ${mult}`}
                          >
                            x{mult}
                          </button>
                        ))}
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: "2px 6px", height: 24 }}
                          onClick={() => updateQuantity(ci.menuItemId, -1)}
                        >
                          <Minus size={12} />
                        </button>
                        <span style={{ fontSize: 12, fontWeight: 600, minWidth: 16, textAlign: "center" }}>
                          {ci.quantity}
                        </span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: "2px 6px", height: 24 }}
                          onClick={() => updateQuantity(ci.menuItemId, 1)}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Totals & Actions */}
            <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 14, marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-secondary)", marginBottom: 4 }}>
                <span>{t("subtotal")}</span>
                <span>{totals.subtotal.toFixed(2)} ETB</span>
              </div>
              {orderDestination === "ROOM" && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--purple)", marginBottom: 4 }}>
                  <span>{t("hotelServiceCharge")}</span>
                  <span>+{totals.serviceCharge.toFixed(2)} ETB</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-secondary)", marginBottom: 6 }}>
                <span>{t("ethiopianVat")}</span>
                <span>{totals.vat.toFixed(2)} ETB</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 12 }}>
                <span>{t("total")}</span>
                <span style={{ color: "var(--accent)" }}>{totals.total.toFixed(2)} ETB</span>
              </div>

              {/* 1-Tap Quick Tender Bar (Rush Counter Mode) */}
              {cart.length > 0 && (
                <div style={{ marginBottom: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                    {locale === "am" ? "ፈጣን ክፍያ (1-ንክኪ):" : "1-Tap Quick Tender:"}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: nextRoundNote ? "1fr 1fr 1fr" : "1fr 1fr", gap: 6 }}>
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => handleQuickDirectSettle("CASH", totals.total)}
                      style={{
                        padding: "8px 4px",
                        fontSize: 11.5,
                        fontWeight: 700,
                        borderRadius: "var(--radius-sm)",
                        background: "var(--bg-elevated)",
                        border: "1px solid var(--accent)",
                        color: "var(--accent)",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 2,
                      }}
                      title="Settle exact cash immediately"
                    >
                      <span>Exact</span>
                      <span>{Math.round(totals.total)} ETB</span>
                    </button>
                    {nextRoundNote && (
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() => handleQuickDirectSettle("CASH", nextRoundNote)}
                        style={{
                          padding: "8px 4px",
                          fontSize: 11.5,
                          fontWeight: 700,
                          borderRadius: "var(--radius-sm)",
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border)",
                          color: "var(--text-primary)",
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 2,
                        }}
                        title={`Customer tenders ${nextRoundNote} ETB banknote`}
                      >
                        <span>Note</span>
                        <span>{nextRoundNote} ETB</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => handleQuickDirectSettle("TELEBIRR", totals.total)}
                      style={{
                        padding: "8px 4px",
                        fontSize: 11.5,
                        fontWeight: 700,
                        borderRadius: "var(--radius-sm)",
                        background: "var(--accent-subtle)",
                        border: "1px solid var(--accent)",
                        color: "var(--accent)",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 2,
                      }}
                      title="Instant Telebirr SuperApp settlement"
                    >
                      <span>Telebirr</span>
                      <span>Instant QR</span>
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={cart.length === 0 || processing}
                  onClick={handleSendToKitchen}
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 40 }}
                >
                  <Send size={14} />
                  <span>{t("toKitchen")}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={cart.length === 0 || processing}
                  onClick={() => setShowSettleModal(true)}
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 40 }}
                >
                  <DollarSign size={14} />
                  <span>{t("settleBill")}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Modal: Anti-Theft Manager PIN Override for Voids */}
        {showVoidPinModal && (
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
            <div className="card" style={{ width: "100%", maxWidth: 380, padding: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    background: "rgba(239, 68, 68, 0.15)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--danger)",
                  }}
                >
                  <Lock size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>{t("managerVoidOverride")}</h3>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{t("antiTheftGuard")}</div>
                </div>
              </div>

              <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 14px" }}>
                {t("staffCancelNotice")}
              </p>

              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label" style={{ fontSize: 12 }}>{t("reasonForCancellation")}</label>
                <select
                  className="form-select"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                >
                  <option value="Customer cancellation">{locale === "am" ? "የደንበኛ ስረዛ" : "Customer cancellation"}</option>
                  <option value="Order entered by mistake">{locale === "am" ? "በስህተት የገባ ትዕዛዝ" : "Order entered by mistake"}</option>
                  <option value="Kitchen out of ingredients">{locale === "am" ? "ግብዓት ኩሽና ውስጥ አልቋል" : "Kitchen out of ingredients"}</option>
                  <option value="Wrong table entered">{locale === "am" ? "የተሳሳተ ጠረጴዛ ተመርጧል" : "Wrong table entered"}</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label" style={{ fontSize: 12 }}>{t("enter4DigitPin")}</label>
                <input
                  type="password"
                  maxLength={6}
                  placeholder="••••"
                  className="form-input"
                  style={{ textAlign: "center", fontSize: 20, letterSpacing: 8 }}
                  value={managerPin}
                  onChange={(e) => setManagerPin(e.target.value)}
                />
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4, textAlign: "center" }}>
                  {t("defaultManagerPin")}
                </div>
              </div>

              {pinError && (
                <div style={{ color: "var(--danger)", fontSize: 12, marginBottom: 12, textAlign: "center" }}>
                  {pinError}
                </div>
              )}

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => setShowVoidPinModal(false)}
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  style={{ flex: 1 }}
                  onClick={handleVerifyManagerPin}
                >
                  {t("authorizeVoid")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Petty Cash Outflow */}
        {showPettyCashModal && (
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
            <div className="card" style={{ width: "100%", maxWidth: 420, padding: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Banknote size={18} style={{ color: "var(--warning)" }} />
                  <span>{t("pettyCashDrawerPayout")}</span>
                </h3>
                <button
                  type="button"
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                  onClick={() => setShowPettyCashModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label" style={{ fontSize: 12 }}>{t("amountEtb")}</label>
                <input
                  type="number"
                  placeholder="e.g. 300"
                  className="form-input"
                  value={pettyAmount}
                  onChange={(e) => setPettyAmount(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label" style={{ fontSize: 12 }}>{t("category")}</label>
                <select
                  className="form-select"
                  value={pettyCategory}
                  onChange={(e) => {
                    const cat = e.target.value;
                    setPettyCategory(cat);
                    if (cat === "DAIRY_MILK" || cat === "CHARCOAL" || cat === "LEMONS_ICE" || cat === "SPICES") {
                      setPettyNature("INVENTORY_RESTOCK");
                    } else {
                      setPettyNature("OPERATING_EXPENSE");
                    }
                  }}
                >
                  <option value="CHARCOAL">{locale === "am" ? "ከሰል" : "Charcoal (ከሰል)"}</option>
                  <option value="LEMONS_ICE">{locale === "am" ? "ሎሚ እና በረዶ" : "Fresh Lemons & Ice (ሎሚ እና በረዶ)"}</option>
                  <option value="DAIRY_MILK">{locale === "am" ? "ወተት እና የወተት ውጤቶች" : "Milk & Dairy (ወተት)"}</option>
                  <option value="CLEANING">{locale === "am" ? "የፅዳት እቃዎች / ሳሙና" : "Cleaning Supplies (ሳሙና / ፅዳት)"}</option>
                  <option value="SPICES">{locale === "am" ? "ቅመማ ቅመም" : "Spices & Herbs (ቅመማ ቅመም)"}</option>
                  <option value="OTHER">{locale === "am" ? "ሌላ ወጪ" : "Other Expense (ሌላ ወጪ)"}</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label" style={{ fontSize: 12 }}>{t("pettyCashNature")}</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${pettyNature === "INVENTORY_RESTOCK" ? "btn-primary" : "btn-secondary"}`}
                    style={{ fontSize: 11, padding: "6px 8px", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}
                    onClick={() => setPettyNature("INVENTORY_RESTOCK")}
                  >
                    <span>📦</span>
                    <span>{locale === "am" ? "የስቶክ ማሟያ" : "Restock (Asset)"}</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${pettyNature === "OPERATING_EXPENSE" ? "btn-primary" : "btn-secondary"}`}
                    style={{ fontSize: 11, padding: "6px 8px", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}
                    onClick={() => setPettyNature("OPERATING_EXPENSE")}
                  >
                    <span>💼</span>
                    <span>{locale === "am" ? "አጠቃላይ ወጪ" : "OPEX (Expense)"}</span>
                  </button>
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                  {pettyNature === "INVENTORY_RESTOCK" ? (
                    <span style={{ color: "var(--success)" }}>✓ {t("restockNotice")}</span>
                  ) : (
                    <span>{locale === "am" ? "ከፈረቃው የተጣራ የስራ ትርፍ ላይ በቀጥታ ይቀነሳል።" : "Deducted from shift net operating profit."}</span>
                  )}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label" style={{ fontSize: 12 }}>{t("notesOptional")}</label>
                <input
                  type="text"
                  placeholder="e.g. 1 sack charcoal from local kiosk"
                  className="form-input"
                  value={pettyNotes}
                  onChange={(e) => setPettyNotes(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowPettyCashModal(false)}
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={pettyLoading || !pettyAmount}
                  onClick={handleRecordPettyCash}
                >
                  {pettyLoading ? t("recordingPayout") : t("savePayout")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Explicit Open Shift (Shifts do NOT auto-open!) */}
        {showOpenShiftModal && (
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
            <div className="card" style={{ width: "100%", maxWidth: 440, padding: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Unlock size={18} style={{ color: "var(--accent)" }} />
                  <span>{t("openShiftModalTitle")}</span>
                </h3>
                <button
                  type="button"
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                  onClick={() => setShowOpenShiftModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 18, lineHeight: 1.5 }}>
                {t("openShiftDesc")}
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: 12 }}>
                    {locale === "am" ? "የገንዘብ ተቀባይ ስም" : "Cashier Name"}
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={openCashierName}
                    onChange={(e) => setOpenCashierName(e.target.value)}
                    placeholder={locale === "am" ? "ስም ያስገቡ..." : "Enter cashier name..."}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: 12 }}>
                    {t("startingFloatETB")}
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={openFloatInput}
                    onChange={(e) => setOpenFloatInput(e.target.value)}
                    placeholder="500"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: 12 }}>
                    {locale === "am" ? "ማስታወሻ (አማራጭ)" : "Notes (Optional)"}
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={openNotesInput}
                    onChange={(e) => setOpenNotesInput(e.target.value)}
                    placeholder={locale === "am" ? "ማስታወሻ..." : "e.g. Morning opening shift"}
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowOpenShiftModal(false)}
                  disabled={openShiftSubmitting}
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={openShiftSubmitting || !openCashierName.trim()}
                  onClick={handleStartShift}
                >
                  {openShiftSubmitting ? (
                    <RefreshCw size={13} className="spin" />
                  ) : (
                    <Unlock size={13} />
                  )}
                  &nbsp;{t("startShiftAction")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Shift Z-Report / Drawer Balancing */}
        {showZReportModal && (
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
            <div className="card" style={{ width: "100%", maxWidth: 500, maxHeight: "92vh", overflowY: "auto", padding: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Receipt size={18} style={{ color: "var(--accent)" }} />
                  <span>{t("shiftCloseDrawerBalancing")}</span>
                </h3>
                <button
                  type="button"
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                  onClick={() => setShowZReportModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              {finalZReport ? (
                /* Post-Close Finalized Summary View */
                <div style={{ textAlign: "center" }}>
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: "50%",
                      background: "var(--success-subtle)",
                      color: "var(--success)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      margin: "0 auto 12px",
                    }}
                  >
                    <Check size={24} strokeWidth={3} />
                  </div>
                  <h4 style={{ fontSize: 17, fontWeight: 700, margin: "0 0 6px" }}>
                    {locale === "am" ? `ፈረቃ #${finalZReport.shiftNumber} ` : `Shift #${finalZReport.shiftNumber} `}{t("shiftFinalized")}
                  </h4>
                  <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 16px" }}>
                    {t("cashier")}: {finalZReport.cashierName} • {formatEthiopianTime(finalZReport.openedAt, locale)} - {formatEthiopianTime(finalZReport.closedAt, locale)}
                  </p>

                  <div
                    style={{
                      background: "var(--bg-elevated)",
                      borderRadius: "var(--radius-md)",
                      padding: 14,
                      textAlign: "left",
                      fontSize: 13,
                      marginBottom: 16,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("openingFloat")}:</span>
                      <span>{finalZReport.openingFloatETB} ETB</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("cashSales")}:</span>
                      <span>+{finalZReport.cashSalesETB} ETB</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("pettyCashOutflows")}:</span>
                      <span>-{finalZReport.pettyCashOutflowsETB} ETB</span>
                    </div>
                    <div style={{ height: 1, background: "var(--border-subtle)", margin: "8px 0" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("expectedInDrawer")}:</span>
                      <span style={{ fontWeight: 600 }}>{finalZReport.expectedCashETB} ETB</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("actualCashCounted")}:</span>
                      <span style={{ fontWeight: 600 }}>{finalZReport.actualCashCountedETB} ETB</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, marginTop: 4 }}>
                      <span>{t("drawerVariance")}:</span>
                      <span
                        style={{
                          color:
                            finalZReport.varianceETB === 0
                              ? "var(--success)"
                              : finalZReport.varianceETB > 0
                              ? "var(--accent)"
                              : "var(--danger)",
                        }}
                      >
                        {finalZReport.varianceETB === 0
                          ? t("exactVariance")
                          : finalZReport.varianceETB > 0
                          ? `+${finalZReport.varianceETB} ETB (${t("overVariance")})`
                          : `${finalZReport.varianceETB} ETB (${t("shortVariance")})`}
                      </span>
                    </div>

                    <div style={{ height: 1, background: "var(--border-subtle)", margin: "8px 0" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("retainedFloatNextShift")}:</span>
                      <span style={{ fontWeight: 600, color: "var(--accent)" }}>{finalZReport.retainedFloatETB || finalZReport.openingFloatETB} ETB</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("safeDepositDrop")}:</span>
                      <span style={{ fontWeight: 700, color: "var(--success)" }}>{finalZReport.safeDropETB || 0} ETB</span>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                      onClick={() => {
                        setPrintSlipReport(finalZReport);
                        setShowPrintSlipModal(true);
                      }}
                    >
                      <Printer size={14} />
                      <span>{t("printShiftSlipAction")}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => {
                        setShowZReportModal(false);
                        fetchData();
                      }}
                    >
                      {t("done")}
                    </button>
                  </div>
                </div>
              ) : (
                /* Blind Entry Form */
                <div>
                  {/* Blind Notice Banner */}
                  <div
                    style={{
                      background: "rgba(59, 130, 246, 0.10)",
                      border: "1px solid rgba(59, 130, 246, 0.3)",
                      borderRadius: "var(--radius-md)",
                      padding: "10px 14px",
                      fontSize: 12,
                      color: "var(--text-secondary)",
                      marginBottom: 14,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <Lock size={15} style={{ color: "var(--accent)", flexShrink: 0 }} />
                    <div>
                      <strong style={{ color: "var(--text-primary)" }}>{t("blindCountTitle")}: </strong>
                      <span>{t("blindCountNotice")}</span>
                    </div>
                  </div>

                  {/* Active Orders Warning */}
                  {shiftSummary && shiftSummary.unsettledOrdersCount > 0 && (
                    <div
                      style={{
                        background: "rgba(245, 158, 11, 0.12)",
                        border: "1px solid var(--warning)",
                        borderRadius: "var(--radius-md)",
                        padding: "10px 14px",
                        fontSize: 12,
                        color: "var(--text-primary)",
                        marginBottom: 14,
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <AlertCircle size={16} style={{ color: "var(--warning)", flexShrink: 0 }} />
                      <div>
                        <strong>{t("activeUnsettledWarning")}: </strong>
                        <span>
                          {shiftSummary.unsettledOrdersCount} {t("activeUnsettledNotice")} ({shiftSummary.unsettledOrdersAmountETB} ETB).
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Shift Context Pill */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: "var(--bg-elevated)",
                      padding: "8px 12px",
                      borderRadius: "var(--radius-md)",
                      marginBottom: 14,
                      fontSize: 12,
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <span>
                      <strong>{locale === "am" ? `ፈረቃ #${activeShift?.shiftNumber || 1}` : `Shift #${activeShift?.shiftNumber || 1}`}</strong>
                      &nbsp;•&nbsp;{activeShift?.cashierName || tenant?.user?.name || "Cashier"}
                    </span>
                    <span style={{ color: "var(--text-muted)" }}>
                      {locale === "am" ? "የመነሻ ካሳ: " : "Opening Float: "}
                      <strong style={{ color: "var(--text-primary)" }}>{openingFloat} ETB</strong>
                    </span>
                  </div>

                  {/* Count Mode Tabs */}
                  <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${useDenominations ? "btn-primary" : "btn-secondary"}`}
                      style={{ flex: 1, fontSize: 11.5 }}
                      onClick={() => setUseDenominations(true)}
                    >
                      {t("useDenominationCounter")}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${!useDenominations ? "btn-primary" : "btn-secondary"}`}
                      style={{ flex: 1, fontSize: 11.5 }}
                      onClick={() => setUseDenominations(false)}
                    >
                      {t("useManualTotal")}
                    </button>
                  </div>

                  {useDenominations ? (
                    /* Ethiopian Birr Denomination Table */
                    <div
                      style={{
                        background: "var(--bg-elevated)",
                        borderRadius: "var(--radius-md)",
                        padding: "10px 14px",
                        marginBottom: 14,
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 90px", gap: 8, alignItems: "center", marginBottom: 6, fontSize: 11, color: "var(--text-muted)", borderBottom: "1px solid var(--border-subtle)", paddingBottom: 4 }}>
                        <span>Denomination</span>
                        <span>Quantity (Count)</span>
                        <span style={{ textAlign: "right" }}>Subtotal</span>
                      </div>

                      {/* 200 ETB */}
                      <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 90px", gap: 8, alignItems: "center", marginBottom: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 600 }}>200 ETB</span>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          className="form-input"
                          style={{ padding: "4px 8px", height: 32, fontSize: 12 }}
                          value={denominations.n200}
                          onChange={(e) => setDenominations({ ...denominations, n200: e.target.value })}
                        />
                        <span style={{ textAlign: "right", fontSize: 12 }}>
                          {((parseInt(denominations.n200) || 0) * 200).toLocaleString()} ETB
                        </span>
                      </div>

                      {/* 100 ETB */}
                      <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 90px", gap: 8, alignItems: "center", marginBottom: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 600 }}>100 ETB</span>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          className="form-input"
                          style={{ padding: "4px 8px", height: 32, fontSize: 12 }}
                          value={denominations.n100}
                          onChange={(e) => setDenominations({ ...denominations, n100: e.target.value })}
                        />
                        <span style={{ textAlign: "right", fontSize: 12 }}>
                          {((parseInt(denominations.n100) || 0) * 100).toLocaleString()} ETB
                        </span>
                      </div>

                      {/* 50 ETB */}
                      <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 90px", gap: 8, alignItems: "center", marginBottom: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 600 }}>50 ETB</span>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          className="form-input"
                          style={{ padding: "4px 8px", height: 32, fontSize: 12 }}
                          value={denominations.n50}
                          onChange={(e) => setDenominations({ ...denominations, n50: e.target.value })}
                        />
                        <span style={{ textAlign: "right", fontSize: 12 }}>
                          {((parseInt(denominations.n50) || 0) * 50).toLocaleString()} ETB
                        </span>
                      </div>

                      {/* 10 ETB */}
                      <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 90px", gap: 8, alignItems: "center", marginBottom: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 600 }}>10 ETB</span>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          className="form-input"
                          style={{ padding: "4px 8px", height: 32, fontSize: 12 }}
                          value={denominations.n10}
                          onChange={(e) => setDenominations({ ...denominations, n10: e.target.value })}
                        />
                        <span style={{ textAlign: "right", fontSize: 12 }}>
                          {((parseInt(denominations.n10) || 0) * 10).toLocaleString()} ETB
                        </span>
                      </div>

                      {/* 5 ETB */}
                      <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 90px", gap: 8, alignItems: "center", marginBottom: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 600 }}>5 ETB</span>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          className="form-input"
                          style={{ padding: "4px 8px", height: 32, fontSize: 12 }}
                          value={denominations.n5}
                          onChange={(e) => setDenominations({ ...denominations, n5: e.target.value })}
                        />
                        <span style={{ textAlign: "right", fontSize: 12 }}>
                          {((parseInt(denominations.n5) || 0) * 5).toLocaleString()} ETB
                        </span>
                      </div>

                      {/* Coins / Loose Change */}
                      <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 90px", gap: 8, alignItems: "center" }}>
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Coins/Loose</span>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0.00"
                          className="form-input"
                          style={{ padding: "4px 8px", height: 32, fontSize: 12 }}
                          value={denominations.coins}
                          onChange={(e) => setDenominations({ ...denominations, coins: e.target.value })}
                        />
                        <span style={{ textAlign: "right", fontSize: 12 }}>
                          {(parseFloat(denominations.coins) || 0).toLocaleString()} ETB
                        </span>
                      </div>

                      <div style={{ height: 1, background: "var(--border-subtle)", margin: "8px 0" }} />
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700 }}>
                        <span style={{ fontSize: 12.5 }}>{t("actualCashCounted")}:</span>
                        <span style={{ fontSize: 15, color: "var(--accent)" }}>
                          {calculatedDenominationTotal.toLocaleString()} ETB
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Lump Sum Raw Cash Input */
                    <div className="form-group" style={{ marginBottom: 14 }}>
                      <label className="form-label" style={{ fontSize: 12 }}>
                        {t("physicalCashCounted")}
                      </label>
                      <input
                        type="number"
                        placeholder={locale === "am" ? "ጥሬ ገንዘብ ቆጥረው ያስገቡ..." : "Count and enter physical cash..."}
                        className="form-input"
                        value={actualCashCounted}
                        onChange={(e) => setActualCashCounted(e.target.value)}
                      />
                    </div>
                  )}

                  {/* Float Retained & Safe Drop Allocation */}
                  <div
                    style={{
                      background: "var(--bg-elevated)",
                      borderRadius: "var(--radius-md)",
                      padding: "10px 14px",
                      marginBottom: 14,
                      border: "1px solid var(--border)",
                      fontSize: 12,
                    }}
                  >
                    <div className="form-group" style={{ marginBottom: 8 }}>
                      <label className="form-label" style={{ fontSize: 11, marginBottom: 4 }}>
                        {t("retainedFloatNextShift")}
                      </label>
                      <input
                        type="number"
                        className="form-input"
                        style={{ height: 32, fontSize: 12 }}
                        value={retainedFloat}
                        onChange={(e) => setRetainedFloat(e.target.value)}
                      />
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("safeDepositDrop")}:</span>
                      <strong style={{ color: calculatedSafeDrop > 0 ? "var(--success)" : "var(--text-muted)", fontSize: 13 }}>
                        {calculatedSafeDrop.toLocaleString()} ETB
                      </strong>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="form-group" style={{ marginBottom: 16 }}>
                    <label className="form-label" style={{ fontSize: 11 }}>{t("notesOptional")}</label>
                    <input
                      type="text"
                      placeholder="e.g. Handover to Aster"
                      className="form-input"
                      style={{ height: 32, fontSize: 12 }}
                      value={closeNotes}
                      onChange={(e) => setCloseNotes(e.target.value)}
                    />
                  </div>

                  <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowZReportModal(false)}
                    >
                      {t("cancel")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={zReportLoading || effectiveCashCounted <= 0}
                      onClick={handleFinalizeZReport}
                    >
                      {zReportLoading ? t("balancing") : t("finalizeCloseShift")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal: Mid-Shift X-Report (Audit without closing) */}
        {showXReportModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.75)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1100,
              padding: 16,
            }}
          >
            <div className="card" style={{ width: "100%", maxWidth: 440, padding: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <FileText size={18} style={{ color: "var(--info, #38bdf8)" }} />
                  <span>{t("xReportModalTitle")}</span>
                </h3>
                <button
                  type="button"
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                  onClick={() => setShowXReportModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 14px" }}>
                {t("xReportSubtitle")}
              </p>

              {xReportSummary ? (
                <div>
                  <div
                    style={{
                      background: "var(--bg-elevated)",
                      borderRadius: "var(--radius-md)",
                      padding: 14,
                      fontSize: 12.5,
                      marginBottom: 16,
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, paddingBottom: 6, borderBottom: "1px solid var(--border-subtle)" }}>
                      <span style={{ fontWeight: 700, color: "var(--info, #38bdf8)" }}>
                        {locale === "am" ? `ፈረቃ #${activeShift?.shiftNumber || 1}` : `Shift #${activeShift?.shiftNumber || 1}`} ({activeShift?.cashierName || "Live"})
                      </span>
                      <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {activeShift?.openedAt ? formatEthiopianTime(activeShift.openedAt, locale) : ""}
                      </span>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("openingFloat")}:</span>
                      <span>{activeShift?.openingFloatETB || openingFloat} ETB</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("cashSales")}:</span>
                      <strong style={{ color: "var(--success)" }}>+{xReportSummary.cashSalesETB} ETB</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>• Telebirr:</span>
                      <span>{xReportSummary.telebirrSalesETB || 0} ETB</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>• CBE Birr / Card:</span>
                      <span>{(xReportSummary.cbeBirrSalesETB || 0) + (xReportSummary.chapaSalesETB || 0)} ETB</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: "var(--text-muted)" }}>{t("pettyCashOutflows")}:</span>
                      <span style={{ color: "var(--danger)" }}>-{xReportSummary.pettyCashOutflowsETB} ETB</span>
                    </div>

                    <div style={{ height: 1, background: "var(--border-subtle)", margin: "8px 0" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                      <span>{t("expectedInDrawer")}:</span>
                      <span style={{ color: "var(--accent)", fontSize: 14 }}>
                        {(Number(activeShift?.openingFloatETB || openingFloat) + xReportSummary.cashSalesETB - xReportSummary.pettyCashOutflowsETB).toLocaleString()} ETB
                      </span>
                    </div>

                    {xReportSummary.unsettledOrdersCount > 0 && (
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border-subtle)", color: "var(--warning)", fontSize: 11.5 }}>
                        ⚠️ {xReportSummary.unsettledOrdersCount} active open tables ({xReportSummary.unsettledOrdersAmountETB} ETB)
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                      onClick={() => {
                        setPrintSlipReport({
                          ...xReportSummary,
                          isXReport: true,
                          shiftNumber: activeShift?.shiftNumber || 1,
                          cashierName: activeShift?.cashierName || "Staff",
                          openedAt: activeShift?.openedAt,
                          closedAt: new Date().toISOString(),
                          openingFloatETB: activeShift?.openingFloatETB || openingFloat,
                          expectedCashETB: (Number(activeShift?.openingFloatETB || openingFloat) + xReportSummary.cashSalesETB - xReportSummary.pettyCashOutflowsETB),
                        });
                        setShowPrintSlipModal(true);
                      }}
                    >
                      <Printer size={14} />
                      <span>{t("printReceiptSlip")}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => setShowXReportModal(false)}
                    >
                      {t("done")}
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: 20 }}>
                  <RefreshCw size={20} className="spin" style={{ color: "var(--accent)" }} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Manager PIN Verification Modal for X-Report */}
        <ManagerPinModal
          isOpen={showXReportPinModal}
          onClose={() => setShowXReportPinModal(false)}
          onSuccess={() => {
            setShowXReportPinModal(false);
            handleOpenXReport();
          }}
          title={locale === "am" ? "የሱፐርቫይዘር ፈቃድ (X-ሪፖርት)" : "Supervisor PIN: X-Report"}
          subtitle={locale === "am" ? "የካዝና ኦዲት ሪፖርት ለመመልከት 4-አሃዝ PIN ያስገቡ" : "Enter 4-digit supervisor PIN to unlock mid-shift till audit"}
        />

        {/* Printable 80mm Thermal Receipt Slip Modal */}
        {showPrintSlipModal && printSlipReport && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.8)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 2000,
              padding: 16,
            }}
          >
            <div className="card" style={{ width: "100%", maxWidth: 380, maxHeight: "90vh", overflowY: "auto", padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontSize: 13, fontWeight: 700 }}>{t("printReceiptSlip")}</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => window.print()}
                    style={{ display: "flex", alignItems: "center", gap: 4 }}
                  >
                    <Printer size={13} />
                    <span>Print</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowPrintSlipModal(false)}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* 80mm Thermal Receipt Box */}
              <div
                id="printable-pos-z-report-slip"
                style={{
                  background: "#ffffff",
                  color: "#000000",
                  fontFamily: "monospace",
                  padding: "20px 16px",
                  borderRadius: 4,
                  boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                  fontSize: 12,
                  lineHeight: 1.4,
                }}
              >
                <div style={{ textAlign: "center", marginBottom: 12 }}>
                  <div style={{ fontSize: 15, fontWeight: 900, textTransform: "uppercase" }}>{tenant?.org?.name || "CAFE REGISTER"}</div>
                  <div style={{ fontSize: 11 }}>================================</div>
                  <div style={{ fontSize: 13, fontWeight: 800, margin: "4px 0" }}>
                    {printSlipReport.isXReport ? `MID-SHIFT X-REPORT #${printSlipReport.shiftNumber}` : `SHIFT Z-REPORT #${printSlipReport.shiftNumber}`}
                  </div>
                  <div style={{ fontSize: 11 }}>================================</div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span>Cashier:</span>
                  <strong>{printSlipReport.cashierName || "Staff"}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span>Opened:</span>
                  <span>{printSlipReport.openedAt ? formatEthiopianTime(printSlipReport.openedAt, locale) : "--"}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span>{printSlipReport.isXReport ? "Audit Time:" : "Closed:"}</span>
                  <span>{formatEthiopianTime(printSlipReport.closedAt || new Date(), locale)}</span>
                </div>

                <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span>Cash Sales:</span>
                  <strong>{(printSlipReport.cashSalesETB || 0).toLocaleString()} ETB</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span>Telebirr Sales:</span>
                  <strong>{(printSlipReport.telebirrSalesETB || 0).toLocaleString()} ETB</strong>
                </div>
                {(printSlipReport.cbeBirrSalesETB > 0 || printSlipReport.chapaSalesETB > 0) && (
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                    <span>CBE / Card:</span>
                    <strong>{((printSlipReport.cbeBirrSalesETB || 0) + (printSlipReport.chapaSalesETB || 0)).toLocaleString()} ETB</strong>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span>Petty Cash Spent:</span>
                  <span>-{(printSlipReport.pettyCashOutflowsETB || 0).toLocaleString()} ETB</span>
                </div>

                <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span>Opening Float:</span>
                  <span>{(printSlipReport.openingFloatETB || 0).toLocaleString()} ETB</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span>Expected Cash:</span>
                  <strong>{(printSlipReport.expectedCashETB || 0).toLocaleString()} ETB</strong>
                </div>
                {!printSlipReport.isXReport && (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                      <span>Actual Counted:</span>
                      <strong>{(printSlipReport.actualCashCountedETB || 0).toLocaleString()} ETB</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, margin: "4px 0" }}>
                      <span>Variance:</span>
                      <span>
                        {printSlipReport.varianceETB === 0
                          ? "EXACT (0 ETB)"
                          : printSlipReport.varianceETB > 0
                          ? `+${printSlipReport.varianceETB} ETB (OVER)`
                          : `${printSlipReport.varianceETB} ETB (SHORT)`}
                      </span>
                    </div>
                    <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                      <span>Next Shift Float:</span>
                      <strong>{(printSlipReport.retainedFloatETB || printSlipReport.openingFloatETB || 0).toLocaleString()} ETB</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                      <span>Safe Deposit Drop:</span>
                      <strong>{(printSlipReport.safeDropETB || 0).toLocaleString()} ETB</strong>
                    </div>
                  </>
                )}

                {/* Official ERCA / MOR Fiscal Summary */}
                <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
                <div style={{ textAlign: "center", fontSize: 9.5, fontWeight: 900, letterSpacing: 0.5, marginBottom: 4 }}>
                  የገቢዎች ይፋዊ ዜድ ማጠቃለያ / MOR FISCAL SUMMARY
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
                  <span>TIN (የግብር ከፋይ መለያ):</span>
                  <strong>{fiscalSettings?.tinNumber || "0000000000"}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
                  <span>MRC (ማሽን መለያ):</span>
                  <strong>{fiscalSettings?.mrc || "ETB00000000"}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
                  <span>Z-Counter (የዜድ ቆጣሪ):</span>
                  <strong>Z-{String(fiscalCounters?.lastZNumber || 1).padStart(4, "0")}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
                  <span>Taxable Base *A (የታክስ መነሻ):</span>
                  <strong>{((printSlipReport.totalSalesETB || 0) / 1.15).toFixed(2)} ETB</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
                  <span>15% VAT *A (ተጨማሪ እሴት ታክስ):</span>
                  <strong>{((printSlipReport.totalSalesETB || 0) - ((printSlipReport.totalSalesETB || 0) / 1.15)).toFixed(2)} ETB</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 900, marginTop: 3 }}>
                  <span>Grand Total GT (ድምር ጠቅላላ):</span>
                  <span>{(fiscalCounters?.grandTotalETB || printSlipReport.totalSalesETB || 0).toLocaleString()} ETB</span>
                </div>

                <div style={{ textAlign: "center", marginTop: 12, fontSize: 10, color: "var(--text-muted)" }}>
                  *** END OF REPORT ***
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Settlement */}
        {showSettleModal && (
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
            <div className="card" style={{ width: "100%", maxWidth: 440, padding: 24 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
                  {t("settleBillTitle")} — {orderDestination === "ROOM" ? `${t("roomNumber")} #${selectedRoomNumber}` : `${t("tableNumber")} #${selectedTable?.tableNumber}`}
                </h3>
                <button
                  type="button"
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                  onClick={() => setShowSettleModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Bill Totals Box */}
              <div
                style={{
                  background: "var(--bg-elevated)",
                  borderRadius: "var(--radius-md)",
                  padding: 14,
                  marginBottom: 16,
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--text-muted)", marginBottom: 4 }}>
                  <span>{t("subtotal")}</span>
                  <span>{totals.subtotal.toFixed(2)} ETB</span>
                </div>
                {orderDestination === "ROOM" && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--purple)", marginBottom: 4 }}>
                    <span>{t("hotelServiceCharge")}</span>
                    <span>+{totals.serviceCharge.toFixed(2)} ETB</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--text-muted)", marginBottom: 6 }}>
                  <span>{t("ethiopianVat")}</span>
                  <span>{totals.vat.toFixed(2)} ETB</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>
                  <span>{t("grandTotal")}</span>
                  <span style={{ color: "var(--accent)" }}>{totals.total.toFixed(2)} ETB</span>
                </div>
              </div>

              {/* Payment Method Selector */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", marginBottom: 8 }}>
                  {t("selectTenderMethod")}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("TELEBIRR")}
                    style={{
                      padding: "10px 8px",
                      borderRadius: "var(--radius-md)",
                      background: paymentMethod === "TELEBIRR" ? "var(--accent)" : "var(--bg-elevated)",
                      color: paymentMethod === "TELEBIRR" ? "#ffffff" : "var(--text-secondary)",
                      border: "1px solid var(--border-subtle)",
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Smartphone size={16} />
                    <span>{t("methodTelebirr")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("CASH")}
                    style={{
                      padding: "10px 8px",
                      borderRadius: "var(--radius-md)",
                      background: paymentMethod === "CASH" ? "var(--accent)" : "var(--bg-elevated)",
                      color: paymentMethod === "CASH" ? "#ffffff" : "var(--text-secondary)",
                      border: "1px solid var(--border-subtle)",
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Banknote size={16} />
                    <span>{t("methodCash")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("CBE_BIRR")}
                    style={{
                      padding: "10px 8px",
                      borderRadius: "var(--radius-md)",
                      background: paymentMethod === "CBE_BIRR" ? "var(--accent)" : "var(--bg-elevated)",
                      color: paymentMethod === "CBE_BIRR" ? "#ffffff" : "var(--text-secondary)",
                      border: "1px solid var(--border-subtle)",
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <CreditCard size={16} />
                    <span>{t("methodCbe")}</span>
                  </button>

                  {hasRooms && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("ROOM_CHARGE")}
                      style={{
                        padding: "10px 8px",
                        borderRadius: "var(--radius-md)",
                        background: paymentMethod === "ROOM_CHARGE" ? "var(--accent)" : "var(--bg-elevated)",
                        color: paymentMethod === "ROOM_CHARGE" ? "#ffffff" : "var(--text-secondary)",
                        border: "1px solid var(--border-subtle)",
                        fontSize: 12.5,
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <DoorClosed size={16} />
                      <span>{t("methodRoomCharge")}</span>
                    </button>
                  )}
                </div>

                {hasRooms && paymentMethod === "ROOM_CHARGE" && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: "8px 12px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--purple-subtle)",
                      border: "1px solid var(--border)",
                      fontSize: 12,
                      color: "var(--purple)",
                    }}
                  >
                    {orderDestination === "ROOM"
                      ? `${locale === "am" ? `${totals.total.toFixed(2)} ብር ወደ ክፍል #${selectedRoomNumber} ፎሊዮ ይጨመራል። ሪሴፕሽን ላይ ይወራረዳል።` : `Charges ${totals.total.toFixed(2)} ETB to Room #${selectedRoomNumber} guest folio. Settle at front desk.`}`
                      : `${locale === "am" ? `${totals.total.toFixed(2)} ብር ወደ እንግዳው የሆቴል ፎሊዮ ይጨመራል።` : `Charges ${totals.total.toFixed(2)} ETB to guest hotel folio.`}`}
                  </div>
                )}
              </div>

              {/* Tip Input */}
              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label" style={{ fontSize: 13, fontWeight: 600 }}>
                  {t("addTipOptional")}
                </label>
                <input
                  type="number"
                  min="0"
                  className="form-input"
                  placeholder="e.g. 50"
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                />
              </div>

              {/* Cash change calculator */}
              {paymentMethod === "CASH" && (
                <div className="form-group" style={{ marginBottom: 16 }}>
                  <label className="form-label" style={{ fontSize: 13, fontWeight: 600 }}>
                    {t("cashReceived")}
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    placeholder="e.g. 1000"
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                  />
                  {parseFloat(cashTendered) > totals.total && (
                    <div style={{ fontSize: 12.5, color: "var(--success)", marginTop: 4, fontWeight: 600 }}>
                      {t("changeToReturn")}: {(parseFloat(cashTendered) - (totals.total + (parseFloat(tipAmount) || 0))).toFixed(2)} ETB
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowSettleModal(false)}
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={processing}
                  onClick={handleSettleOrder}
                >
                  {processing ? t("settling") : t("confirmAndSettle")}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Official Ethiopian MOR Fiscal Receipt Modal */}
        {showFiscalModal && activeFiscalReceipt && (
          <FiscalReceiptModal
            receipt={activeFiscalReceipt}
            settings={fiscalSettings}
            onClose={() => {
              setShowFiscalModal(false);
              setActiveFiscalReceipt(null);
            }}
          />
        )}

        {/* Lucky Spin Waiter & Cashier Modal */}
        {showLuckySpinPosModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(0, 0, 0, 0.75)",
              backdropFilter: "blur(6px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: 440,
                background: "#0f172a",
                border: "1px solid rgba(251, 191, 36, 0.3)",
                borderRadius: 20,
                padding: "22px",
                color: "#ffffff",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Gift size={20} style={{ color: "#fbbf24" }} />
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Lucky Spin Till Desk</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLuckySpinPosModal(false)}
                  style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Section 1: Redeem Customer Voucher */}
              <div style={{ background: "rgba(255, 255, 255, 0.04)", padding: "14px", borderRadius: 12, marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#34d399", marginBottom: 6 }}>
                  Verify & Redeem Prize Claim Voucher
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="text"
                    value={posClaimCodeInput}
                    onChange={(e) => setPosClaimCodeInput(e.target.value.toUpperCase())}
                    placeholder="PRIZE-XXXXX"
                    style={{
                      flex: 1,
                      padding: "8px 10px",
                      borderRadius: 8,
                      background: "rgba(0, 0, 0, 0.4)",
                      border: "1px solid rgba(52, 211, 153, 0.4)",
                      color: "#ffffff",
                      fontSize: 13,
                      fontWeight: 800,
                      letterSpacing: "0.05em",
                      textAlign: "center",
                    }}
                  />
                  <button
                    type="button"
                    onClick={handlePosRedeemClaim}
                    disabled={posClaimLoading || !posClaimCodeInput.trim()}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 8,
                      background: "#10b981",
                      border: "none",
                      color: "#ffffff",
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    {posClaimLoading ? "..." : "Redeem"}
                  </button>
                </div>
                {posClaimResult && (
                  <div
                    style={{
                      marginTop: 8,
                      fontSize: 11.5,
                      color: posClaimResult.success ? "#34d399" : "#fca5a5",
                    }}
                  >
                    {posClaimResult.message}
                  </div>
                )}
              </div>

              {/* Section 2: Manual Spin Code Generator */}
              <div style={{ background: "rgba(255, 255, 255, 0.04)", padding: "14px", borderRadius: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#fbbf24", marginBottom: 6 }}>
                  Issue Spin Code for Bill ≥ 1,500 ETB
                </div>
                {!luckySpinEnabled && (
                  <div
                    style={{
                      padding: "8px 12px",
                      borderRadius: 8,
                      background: "rgba(239, 68, 68, 0.15)",
                      border: "1px solid rgba(239, 68, 68, 0.3)",
                      color: "#fca5a5",
                      fontSize: 12,
                      marginBottom: 10,
                    }}
                  >
                    ⏸ Lucky Draw is currently turned off by the manager in settings. Enable it in the Lucky Spin Studio to issue codes.
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    type="number"
                    placeholder={`Bill (e.g. ${luckySpinMinSpend})`}
                    value={manualSpinAmount}
                    onChange={(e) => setManualSpinAmount(e.target.value)}
                    disabled={!luckySpinEnabled}
                    style={{
                      flex: 1,
                      padding: "8px 10px",
                      borderRadius: 8,
                      background: "rgba(0, 0, 0, 0.4)",
                      border: "1px solid rgba(251, 191, 36, 0.4)",
                      color: "#ffffff",
                      fontSize: 13,
                      opacity: !luckySpinEnabled ? 0.5 : 1,
                    }}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!luckySpinEnabled) {
                        alert("Lucky Draw is currently disabled by the manager.");
                        return;
                      }
                      const amt = Number(manualSpinAmount);
                      if (amt < luckySpinMinSpend) {
                        alert(`Bill must be at least ${luckySpinMinSpend} ETB to qualify!`);
                        return;
                      }
                      setManualSpinLoading(true);
                      try {
                        const res = await fetch("/api/organization/lucky-spin/codes", {
                          method: "POST",
                          headers: { "Content-Type": "application/json", "x-organization-id": orgId || "" },
                          body: JSON.stringify({ organizationId: orgId, billAmountETB: amt }),
                        });
                        const data = await res.json();
                        if (res.ok) {
                          setManualSpinResult(data.spinCode.code);
                        } else {
                          alert(data.error || "Failed to generate spin code");
                        }
                      } finally {
                        setManualSpinLoading(false);
                      }
                    }}
                    disabled={manualSpinLoading}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 8,
                      background: "#f59e0b",
                      border: "none",
                      color: "#ffffff",
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    {manualSpinLoading ? "..." : "Generate Code"}
                  </button>
                </div>
                {manualSpinResult && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: "10px",
                      borderRadius: 8,
                      background: "rgba(245, 158, 11, 0.15)",
                      border: "1px dashed #fbbf24",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: 11, color: "#fbbf24", fontWeight: 700 }}>HAND THIS CODE TO CUSTOMER:</div>
                    <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: "0.1em", color: "#ffffff", margin: "4px 0" }}>
                      {manualSpinResult}
                    </div>
                    <div style={{ fontSize: 11, color: "#94a3b8" }}>Customer spins on table QR menu to win!</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
