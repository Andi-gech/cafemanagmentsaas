"use client";

import { useState, useEffect, useMemo } from "react";
import { useTenant } from "@/components/tenant-provider";
import { useLanguage } from "@/lib/i18n";
import Header from "@/components/header";
import {
  Bell,
  Calendar,
  Clock,
  Phone,
  Users,
  CheckCircle2,
  XCircle,
  PlusCircle,
  Search,
  UtensilsCrossed,
  X,
  CreditCard,
  DoorOpen,
  ArrowRight,
  Sparkles,
  Check,
  Building,
  BedDouble,
  ShieldCheck,
  Trash2,
  Edit3,
  Plus,
  Smartphone,
  Receipt,
  Lock,
  Share2,
  Copy,
  RotateCcw,
  RefreshCw,
  SlidersHorizontal,
  CheckCheck,
} from "lucide-react";
import Link from "next/link";
import InfoTooltip from "@/components/info-tooltip";
import { getInternationalTodayDateStr, getInternationalTomorrowDateStr, formatEthiopianTime } from "@/lib/time";
import {
  HotelRoom,
  HotelSettings,
  RoomFolioSummary,
  RoomStatus,
  RoomType,
} from "@/lib/features/rooms";

function getRoomTypeLabel(type: RoomType, locale: string): string {
  switch (type) {
    case "STANDARD":
      return locale === "am" ? "መደበኛ ክፍል (Standard)" : "Standard Room";
    case "DELUXE":
      return locale === "am" ? "ዴሉክስ ክፍል (Deluxe)" : "Deluxe Room";
    case "SUITE":
      return locale === "am" ? "ኤክስኪዩቲቭ ስዊት (Suite)" : "Executive Suite";
    case "EXECUTIVE":
      return locale === "am" ? "ፕሬዝዳንሻል ስዊት (Presidential)" : "Presidential Suite";
    case "TWIN":
      return locale === "am" ? "መንትያ አልጋ ክፍል (Twin Bed)" : "Twin Bed Room";
    default:
      return type;
  }
}

function getStatusBadge(status: RoomStatus, locale: string) {
  switch (status) {
    case "AVAILABLE":
      return { label: locale === "am" ? "ክፍት" : "Available", bg: "var(--success-subtle)", color: "var(--success)", border: "var(--border)" };
    case "OCCUPIED":
      return { label: locale === "am" ? "የተያዘ" : "Occupied", bg: "var(--accent-subtle)", color: "var(--accent)", border: "var(--border)" };
    case "CLEANING":
      return { label: locale === "am" ? "ጽዳት ላይ ያለ" : "Housekeeping / Dirty", bg: "var(--warning-subtle)", color: "var(--warning)", border: "var(--border)" };
    case "RESERVED":
      return { label: locale === "am" ? "የተያዘለት" : "Reserved / Held", bg: "var(--purple-subtle)", color: "var(--purple)", border: "var(--border)" };
    case "MAINTENANCE":
      return { label: locale === "am" ? "ጥገና ላይ ያለ" : "Out of Service", bg: "var(--danger-subtle)", color: "var(--danger)", border: "var(--border)" };
    default:
      return { label: status, bg: "var(--bg-elevated)", color: "var(--text-muted)", border: "var(--border)" };
  }
}

interface ReservationItem {
  id: string;
  guestName: string;
  guestPhone: string;
  partySize: number;
  date: string;
  time: string;
  tableNumber?: number;
  roomNumber?: string;
  notes?: string;
  status: "CONFIRMED" | "SEATED" | "CANCELLED" | "COMPLETED";
}

export default function ReceptionPortalPage() {
  const { t, locale } = useLanguage();
  const tenant = useTenant();
  const org = tenant?.org;
  const orgSlug = org?.slug || "";
  const orgId = org?.id || "";

  const [activeRole, setActiveRole] = useState<string>("owner");

  useEffect(() => {
    const syncRole = () => {
      const role = localStorage.getItem("hospitality_active_role") || "owner";
      setActiveRole(role);
    };
    syncRole();
    window.addEventListener("storage", syncRole);
    return () => window.removeEventListener("storage", syncRole);
  }, []);

  const memberRole = tenant?.membership?.role || (tenant?.user as any)?.role || (tenant as any)?.role;
  const isSuperAdmin = Boolean(tenant?.user?.isSuperAdmin);

  const isOwner = activeRole === "owner" || activeRole === "manager" || memberRole === "owner" || memberRole === "admin" || isSuperAdmin;
  const isHotelPlanActive = tenant?.planCapabilities?.hasRooms === true;

  // Tab State
  const [activeTab, setActiveTab] = useState<"ROOM_RACK" | "ACTIVE_STAYS" | "RESERVATIONS" | "ROOM_SERVICE" | "ROOM_SETUP">("ROOM_RACK");

  // Hotel Lodging Settings & Rooms State
  const [settings, setSettings] = useState<HotelSettings | null>(null);
  const [rooms, setRooms] = useState<HotelRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [updatingSettings, setUpdatingSettings] = useState(false);

  // Filters for Room Rack
  const [floorFilter, setFloorFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Table & Room reservations & Orders State
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [roomBookings, setRoomBookings] = useState<any[]>([]);
  const [dateFilter, setDateFilter] = useState(getInternationalTodayDateStr());
  const [activeOrders, setActiveOrders] = useState<any[]>([]);
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [tables, setTables] = useState<any[]>([]);
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string | null>(null);

  // Check-In Modal State
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [checkInTargetRoom, setCheckInTargetRoom] = useState<HotelRoom | null>(null);
  const [checkInForm, setCheckInForm] = useState({
    guestName: "",
    guestPhone: "",
    faydaId: "",
    checkInDate: getInternationalTodayDateStr(),
    expectedCheckOutDate: getInternationalTomorrowDateStr(),
    nightlyRateETB: "",
    advanceDepositETB: "",
    numberOfGuests: "1",
    notes: "",
  });
  const [savingCheckIn, setSavingCheckIn] = useState(false);

  // Check-Out & Folio Modal State
  const [showCheckOutModal, setShowCheckOutModal] = useState(false);
  const [checkOutRoom, setCheckOutRoom] = useState<HotelRoom | null>(null);
  const [activeFolio, setActiveFolio] = useState<RoomFolioSummary | null>(null);
  const [loadingFolio, setLoadingFolio] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "TELEBIRR" | "CBE_BIRR" | "CARD">("TELEBIRR");
  const [settlingCheckOut, setSettlingCheckOut] = useState(false);

  // Add / Edit Room Modal State
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<HotelRoom | null>(null);
  const [roomForm, setRoomForm] = useState({
    roomNumber: "",
    floor: "1",
    type: "STANDARD" as RoomType,
    pricePerNightETB: "",
    capacity: "2",
    images: "",
    descriptionEn: "",
    amenities: "",
  });
  const [savingRoom, setSavingRoom] = useState(false);

  // Room Service Cart Modal State
  const [showRoomServiceModal, setShowRoomServiceModal] = useState(false);
  const [roomServiceCart, setRoomServiceCart] = useState<{ menuItemId: string; nameEn: string; priceETB: number; quantity: number }[]>([]);
  const [sendingOrder, setSendingOrder] = useState(false);

  // Reservation Modal State
  const [showResModal, setShowResModal] = useState(false);
  const [resForm, setResForm] = useState({
    guestName: "",
    guestPhone: "",
    partySize: "2",
    date: getInternationalTodayDateStr(),
    time: "19:00",
    tableNumber: "",
    roomNumber: "",
    notes: "",
  });
  const [savingRes, setSavingRes] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  function showToast(text: string, type: "success" | "error" = "success") {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  }

  // Load Rooms & Settings
  async function fetchRoomsAndSettings() {
    if (!orgId) return;
    if (!isHotelPlanActive) {
      setLoadingRooms(false);
      return;
    }
    try {
      setLoadingRooms(true);
      const [roomsRes, settingsRes] = await Promise.all([
        fetch(`/api/rooms?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/rooms/settings?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
      ]);

      if (roomsRes.ok) {
        const rData = await roomsRes.json();
        setRooms(rData.rooms || []);
      }
      if (settingsRes.ok) {
        const sData = await settingsRes.json();
        setSettings(sData.settings || null);
      }
    } catch (err) {
      console.error("Failed to load hotel lodging data", err);
    } finally {
      setLoadingRooms(false);
    }
  }

  // Load Table & Room Reservations & F&B Orders
  async function fetchReservationsAndOrders() {
    if (!orgId) return;
    try {
      const [resRes, ordRes, mRes, tRes, roomBRes] = await Promise.all([
        fetch(`/api/reservations?organizationId=${encodeURIComponent(orgId)}&date=${encodeURIComponent(dateFilter)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/orders?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/menu?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/tables?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
        fetch(`/api/rooms/bookings?organizationId=${encodeURIComponent(orgId)}`, {
          headers: { "x-organization-id": orgId },
        }),
      ]);

      if (resRes.ok) {
        const data = await resRes.json();
        setReservations(data.reservations || []);
      }
      if (ordRes.ok) {
        const data = await ordRes.json();
        setActiveOrders(data.orders || []);
      }
      if (mRes.ok) {
        const data = await mRes.json();
        setMenuItems((data.items || []).filter((i: any) => i.inStock));
      }
      if (tRes.ok) {
        const data = await tRes.json();
        setTables(data.tables || []);
      }
      if (roomBRes && roomBRes.ok) {
        const bData = await roomBRes.json();
        setRoomBookings(bData.bookings || []);
      }
    } catch (err) {
      console.error("Failed to load reservations or orders", err);
    }
  }

  useEffect(() => {
    if (!orgId) return;
    fetchRoomsAndSettings();
    fetchReservationsAndOrders();
  }, [orgId, dateFilter]);

  // Handle Owner Toggle: hasRooms on/off
  async function handleToggleHotelRooms(hasRooms: boolean) {
    if (!orgId) return;
    if (!isHotelPlanActive && hasRooms) {
      showToast(locale === "am" ? "የግራንድ ሆቴል እና ሎጅ ፕላን ማሳደግ ያስፈልጋል" : "Grand Hotel & Lodge plan upgrade is required to enable hotel rooms", "error");
      return;
    }
    try {
      setUpdatingSettings(true);
      const res = await fetch(`/api/rooms/settings?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({ hasRooms }),
      });
      if (!res.ok) throw new Error("Failed to update lodging settings");

      showToast(hasRooms ? "Hotel Room Management ENABLED" : "Hotel Room Management DISABLED (Dining Only)");
      await fetchRoomsAndSettings();
    } catch (err: any) {
      showToast(err.message || "Failed to update toggle", "error");
    } finally {
      setUpdatingSettings(false);
    }
  }

  // Handle Owner Update: Hold minutes & payment config
  async function handleUpdateHoldSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!orgId || !settings) return;
    try {
      setUpdatingSettings(true);
      const res = await fetch(`/api/rooms/settings?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({
          hasRooms: settings.hasRooms,
          hotelName: settings.hotelName,
          holdMinutes: settings.holdMinutes,
          telebirrMerchantNumber: settings.telebirrMerchantNumber,
          cbeAccountNumber: settings.cbeAccountNumber,
        }),
      });
      if (!res.ok) throw new Error("Failed to update lodging settings");

      showToast("Lodging configuration updated successfully");
      await fetchRoomsAndSettings();
    } catch (err: any) {
      showToast(err.message || "Failed to save settings", "error");
    } finally {
      setUpdatingSettings(false);
    }
  }

  // Open Check-In Modal for a specific room
  function handleOpenCheckIn(room: HotelRoom) {
    setCheckInTargetRoom(room);
    setCheckInForm({
      guestName: "",
      guestPhone: "",
      faydaId: "",
      checkInDate: getInternationalTodayDateStr(),
      expectedCheckOutDate: getInternationalTomorrowDateStr(),
      nightlyRateETB: String(room.pricePerNightETB),
      advanceDepositETB: "0",
      numberOfGuests: "1",
      notes: "",
    });
    setShowCheckInModal(true);
  }

  // Submit Check-In
  async function handleSubmitCheckIn(e: React.FormEvent) {
    e.preventDefault();
    if (!checkInTargetRoom || !orgId) return;

    if (!checkInForm.guestName.trim() || !checkInForm.guestPhone.trim() || !checkInForm.faydaId.trim()) {
      alert("Guest Name, Phone Number, and Fayda ID (National Digital ID) are mandatory.");
      return;
    }

    try {
      setSavingCheckIn(true);
      const res = await fetch(`/api/rooms/${checkInTargetRoom.id}/check-in?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({
          guestName: checkInForm.guestName,
          guestPhone: checkInForm.guestPhone,
          faydaId: checkInForm.faydaId,
          checkInDate: checkInForm.checkInDate,
          expectedCheckOutDate: checkInForm.expectedCheckOutDate,
          nightlyRateETB: parseFloat(checkInForm.nightlyRateETB) || checkInTargetRoom.pricePerNightETB,
          advanceDepositETB: parseFloat(checkInForm.advanceDepositETB) || 0,
          numberOfGuests: parseInt(checkInForm.numberOfGuests) || 1,
          notes: checkInForm.notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to check in guest");

      showToast(`Guest ${checkInForm.guestName} checked in to Room ${checkInTargetRoom.roomNumber}!`);
      setShowCheckInModal(false);
      await fetchRoomsAndSettings();
    } catch (err: any) {
      showToast(err.message || "Failed to check in", "error");
    } finally {
      setSavingCheckIn(false);
    }
  }

  // Open Folio & Check-Out Modal
  async function handleOpenCheckOut(room: HotelRoom) {
    setCheckOutRoom(room);
    setShowCheckOutModal(true);
    try {
      setLoadingFolio(true);
      const res = await fetch(`/api/rooms/${room.id}/folio?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        setActiveFolio(data.folio || null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingFolio(false);
    }
  }

  // Submit Check-Out & Settle
  async function handleSubmitCheckOut() {
    if (!checkOutRoom || !orgId || !activeFolio) return;

    try {
      setSettlingCheckOut(true);
      const res = await fetch(`/api/rooms/${checkOutRoom.id}/check-out?organizationId=${encodeURIComponent(orgId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({
          paymentMethod,
          totalSettledETB: activeFolio.netTotalPayableETB,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to complete check out");

      showToast(`Room ${checkOutRoom.roomNumber} checked out and queued for housekeeping!`);
      setShowCheckOutModal(false);
      setActiveFolio(null);
      await fetchRoomsAndSettings();
    } catch (err: any) {
      showToast(err.message || "Check out error", "error");
    } finally {
      setSettlingCheckOut(false);
    }
  }

  // Housekeeping Status Update (e.g. CLEANING -> AVAILABLE)
  async function handleUpdateRoomStatus(roomId: string, status: RoomStatus) {
    if (!orgId) return;
    try {
      const res = await fetch(`/api/rooms/${roomId}/status?organizationId=${encodeURIComponent(orgId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        showToast(`Room marked as ${status}`);
        await fetchRoomsAndSettings();
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Save Room (Add / Edit)
  async function handleSaveRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!orgId || !roomForm.roomNumber.trim()) return;

    try {
      setSavingRoom(true);
      const imagesArr = roomForm.images.split(",").map((s) => s.trim()).filter(Boolean);
      const amenitiesArr = roomForm.amenities.split(",").map((s) => s.trim()).filter(Boolean);

      const payload = {
        roomNumber: roomForm.roomNumber.trim(),
        floor: parseInt(roomForm.floor) || 1,
        type: roomForm.type,
        pricePerNightETB: parseFloat(roomForm.pricePerNightETB) || 0,
        capacity: parseInt(roomForm.capacity) || 2,
        images: imagesArr,
        amenities: amenitiesArr,
        descriptionEn: roomForm.descriptionEn.trim(),
      };

      if (editingRoom) {
        const res = await fetch(`/api/rooms/${editingRoom.id}?organizationId=${encodeURIComponent(orgId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-organization-id": orgId },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to update room");
        showToast(`Room ${roomForm.roomNumber} updated`);
      } else {
        const res = await fetch(`/api/rooms?organizationId=${encodeURIComponent(orgId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-organization-id": orgId },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to create room");
        showToast(`Room ${roomForm.roomNumber} added to hotel inventory`);
      }

      setShowRoomModal(false);
      setEditingRoom(null);
      await fetchRoomsAndSettings();
    } catch (err: any) {
      showToast(err.message || "Failed to save room", "error");
    } finally {
      setSavingRoom(false);
    }
  }

  // Delete Room
  async function handleDeleteRoom(roomId: string) {
    if (!confirm("Are you sure you want to remove this hotel room from the registry?")) return;
    try {
      const res = await fetch(`/api/rooms/${roomId}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "DELETE",
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        showToast("Room removed");
        await fetchRoomsAndSettings();
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Room Service Dispatch
  async function handleDispatchRoomService(roomNum: string) {
    if (roomServiceCart.length === 0) {
      alert("Cart is empty");
      return;
    }
    try {
      setSendingOrder(true);
      const subtotal = roomServiceCart.reduce((sum, item) => sum + item.priceETB * item.quantity, 0);
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-organization-id": orgId },
        body: JSON.stringify({
          organizationId: orgId,
          orderType: "ROOM_SERVICE",
          roomNumber: roomNum,
          tableName: `Room ${roomNum}`,
          serverName: "Front Desk Dispatch",
          paymentMethod: "ROOM_CHARGE",
          items: roomServiceCart.map((i) => ({
            menuItemId: i.menuItemId,
            nameEn: i.nameEn,
            priceETB: i.priceETB,
            quantity: i.quantity,
            station: "KITCHEN",
            status: "SENT",
          })),
        }),
      });

      if (!res.ok) throw new Error("Failed to dispatch order");
      showToast(`Room service sent to Room ${roomNum}! Added to guest room folio.`);
      setShowRoomServiceModal(false);
      setRoomServiceCart([]);
      await fetchReservationsAndOrders();
    } catch (err: any) {
      showToast(err.message || "Dispatch failed", "error");
    } finally {
      setSendingOrder(false);
    }
  }

  // Copy public booking link
  const publicBookingUrl = typeof window !== "undefined" ? `${window.location.origin}/book/${orgSlug}` : `/book/${orgSlug}`;

  const copyBookingLink = () => {
    if (typeof navigator !== "undefined") {
      navigator.clipboard.writeText(publicBookingUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
      showToast("Online direct booking link copied to clipboard!");
    }
  };

  // Unique floors
  const floorsList = useMemo(() => {
    const set = new Set<number>();
    for (const r of rooms) set.add(r.floor);
    return Array.from(set).sort((a, b) => a - b);
  }, [rooms]);

  // Filtered rooms
  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (floorFilter !== "ALL" && r.floor !== parseInt(floorFilter)) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      return true;
    });
  }, [rooms, floorFilter, statusFilter]);

  // Active checked-in stays
  const activeOccupiedRooms = useMemo(() => {
    return rooms.filter((r) => r.status === "OCCUPIED" && r.currentStay);
  }, [rooms]);

  const hasRoomsEnabled = settings?.hasRooms !== false;

  return (
    <>
      <Header
        title={locale === "am" ? "የፊት ዴስክ እና ሆቴል አስተዳደር" : (isOwner ? "Hotel Rooms & Lodging Management" : "Front Desk & Room Service")}
        subtitle={
          locale === "am"
            ? "የክፍሎች ማሳያ ሰሌዳ፣ የፋይዳ መታወቂያ ምዝገባ፣ የክፍል ሂሳብ ማህደር እና የኦንላይን ማስያዣ ቁጥጥር።"
            : (isOwner
                ? "Executive lodging controls: room availability rack, Fayda ID guest registration, room folio audits, and online direct booking."
                : "Guest check-in with Fayda ID, room availability rack, check-out settlement, and room service.")
        }
      />

      <div style={{ maxWidth: 1300, margin: "0 auto", padding: "20px 24px 80px" }}>
        {/* Toast alert */}
        {toast && (
          <div
            className={`alert ${toast.type === "success" ? "alert-success" : "alert-error"}`}
            style={{ marginBottom: 20 }}
          >
            {toast.text}
          </div>
        )}

        {!isHotelPlanActive ? (
          <div
            className="card"
            style={{
              padding: "48px 36px",
              maxWidth: 860,
              margin: "30px auto",
              border: "1.5px solid var(--accent)",
              borderRadius: "var(--radius-lg)",
              background: "linear-gradient(180deg, var(--bg-card) 0%, rgba(99, 102, 241, 0.06) 100%)",
              boxShadow: "0 20px 40px -15px rgba(0, 0, 0, 0.3)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 14px",
                borderRadius: "var(--radius-full)",
                background: "rgba(99, 102, 241, 0.15)",
                border: "1px solid rgba(99, 102, 241, 0.3)",
                color: "var(--accent)",
                fontSize: 12,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                marginBottom: 20,
              }}
            >
              <Lock size={14} />
              <span>{locale === "am" ? "የግራንድ ሆቴል እና ሎጅ ፕላን ያስፈልጋል" : "Grand Hotel & Lodge Plan Required"}</span>
            </div>

            <h2 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 12px", color: "var(--text-primary)", letterSpacing: "-0.02em" }}>
              {locale === "am"
                ? "የሆቴል ክፍሎች እና የፊት ዴስክ አስተዳደር በግራንድ ሆቴል ፕላን ብቻ ይሰራል"
                : "Unlock Full Hotel Lodging & Front Desk PMS"}
            </h2>

            <p style={{ fontSize: 15, color: "var(--text-secondary)", lineHeight: 1.6, maxWidth: 660, margin: "0 auto 32px" }}>
              {locale === "am"
                ? `ድርጅትዎ በአሁኑ ወቅት የተመዘገበው በካፌ / ሬስቶራንት ፕላን (${tenant?.planCapabilities?.planNameEn || "Café & Bar Plan"}) ላይ ነው። የክፍል ክምችት፣ የፋይዳ መታወቂያ ምዝገባ፣ የክፍል ሂሳብ ማህደር (Room Folio) እና ኦንላይን ማስያዣዎችን ለመጠቀም ወደ ግራንድ ሆቴል እና ሎጅ ፕላን ያሳድጉ።`
                : `Your property is currently active on the ${tenant?.planCapabilities?.planNameEn || "Café & Bar Plan"}. Room inventory racks, Fayda ID guest registrations, automated room folio billing, and online direct reservations are exclusive to the Grand Hotel & Lodge plan.`}
            </p>

            {/* Feature Highlights Grid */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: 16,
                textAlign: "left",
                marginBottom: 36,
              }}
            >
              <div
                style={{
                  padding: 16,
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, color: "var(--accent)" }}>
                  <BedDouble size={20} />
                  <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>
                    {locale === "am" ? "የክፍሎች ሰሌዳ (Room Rack)" : "Live Room Rack"}
                  </strong>
                </div>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
                  {locale === "am" ? "የፎቅ ካርታ፣ የጽዳት ሁኔታ፣ ክፍት እና የተያዙ ክፍሎችን በቅጽበት መከታተያ።" : "Interactive multi-floor rack with dirty, available, and occupied live status."}
                </p>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, color: "var(--accent)" }}>
                  <ShieldCheck size={20} />
                  <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>
                    {locale === "am" ? "የፋይዳ ምዝገባ (Fayda PMS)" : "Fayda ID Check-In"}
                  </strong>
                </div>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
                  {locale === "am" ? "የእንግዳ መታወቂያ፣ የቅድመ ክፍያ ተቀማጭ እና ዲጂታል ቼክ-ኢን።" : "National ID compliance, advance guest deposits, and verified guest ledger."}
                </p>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, color: "var(--accent)" }}>
                  <Receipt size={20} />
                  <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>
                    {locale === "am" ? "የክፍል ሂሳብ (Room Folio)" : "Room Folio Billing"}
                  </strong>
                </div>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
                  {locale === "am" ? "የምግብ እና መጠጥ ሂሳብን ወደ ክፍል ማስተላለፍ እና በቴሌብር/ሲቢኢ ማጠቃለል።" : "Charge dining tabs directly to guest rooms; settle via Telebirr or CBE at check-out."}
                </p>
              </div>
            </div>

            {/* Plan Pricing & Upgrade CTA */}
            <div
              style={{
                padding: "20px 24px",
                borderRadius: "var(--radius-lg)",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 20,
              }}
            >
              <div style={{ textAlign: "left" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                  {locale === "am" ? "የግራንድ ሆቴል ምዝገባ ዋጋ" : "Grand Hotel & Lodge Subscription"}
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 4 }}>
                  <span style={{ fontSize: 26, fontWeight: 900, color: "var(--text-primary)" }}>8,500 ETB</span>
                  <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>/ {locale === "am" ? "በወር" : "month"}</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Link
                  href={`/w/${orgSlug}/pos`}
                  className="btn btn-secondary"
                  style={{ textDecoration: "none" }}
                >
                  {locale === "am" ? "ወደ POS ተመለስ" : "Back to POS"}
                </Link>

                {isOwner ? (
                  <Link
                    href={`/w/${orgSlug}/billing?upgrade=hotel`}
                    className="btn btn-primary"
                    style={{
                      textDecoration: "none",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "12px 24px",
                      fontWeight: 800,
                      boxShadow: "0 4px 18px rgba(99, 102, 241, 0.4)",
                    }}
                  >
                    <Sparkles size={16} />
                    <span>{locale === "am" ? "አሁን ወደ ሆቴል ፕላን አሳድግ" : "Upgrade to Hotel Plan"}</span>
                  </Link>
                ) : (
                  <div style={{ fontSize: 13, color: "var(--text-secondary)", fontStyle: "italic" }}>
                    {locale === "am" ? "ፕላኑን ለማሳደግ እባክዎ የስራ አስኪያጁን ያነጋግሩ።" : "Contact property owner to upgrade."}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* OWNER MASTER CONTROL BANNER */}
            <div
              className="card"
              style={{
            padding: "16px 20px",
            marginBottom: 20,
            border: "1px solid var(--border)",
            background: "linear-gradient(135deg, var(--bg-card) 0%, rgba(99, 102, 241, 0.05) 100%)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: "var(--radius-lg)",
                overflow: "hidden",
                border: "1.5px solid var(--accent-glow)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "var(--bg-elevated)",
                boxShadow: "var(--shadow-accent)",
                flexShrink: 0,
              }}
            >
              {tenant?.org?.logo ? (
                <img
                  src={tenant.org.logo}
                  alt={tenant.org.name || "Hotel"}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <Building size={30} style={{ color: "var(--accent)" }} />
              )}
            </div>

            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
                  {settings?.hotelName || tenant?.org?.name || t("hotelLodgingOperations")}
                </h1>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "3px 8px",
                    borderRadius: 12,
                    background: hasRoomsEnabled ? "rgba(34, 197, 94, 0.15)" : "rgba(255,255,255,0.08)",
                    color: hasRoomsEnabled ? "var(--success)" : "var(--text-muted)",
                  }}
                >
                  {hasRoomsEnabled ? (locale === "am" ? "የነቃ (የሆቴል ክፍሎች በርተዋል)" : "ACTIVE (Hotel & Rooms Enabled)") : (locale === "am" ? "የጠፋ (የምግብና መጠጥ ብቻ)" : "DISABLED (Dining / Cafe Only)")}
                </span>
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
                  {rooms.length} {locale === "am" ? "ክፍሎች" : "Rooms"}
                </span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                {hasRoomsEnabled
                  ? (locale === "am" ? "የቀጥታ ክፍሎች አስተዳደር እና የእንግዳ ቼክ-ኢን" : "Front Desk Room Rack, Reservations & Guest Check-In")
                  : t("diningOnlyNotice")}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {hasRoomsEnabled && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={copyBookingLink}
                style={{ display: "flex", alignItems: "center", gap: 6 }}
              >
                {copiedLink ? <CheckCheck size={14} style={{ color: "var(--success)" }} /> : <Share2 size={14} />}
                <span>{copiedLink ? t("onlineBookingUrlCopied") : t("shareOnlineBookingUrl")}</span>
              </button>
            )}

            <button
              type="button"
              disabled={updatingSettings}
              onClick={() => handleToggleHotelRooms(!hasRoomsEnabled)}
              className={`btn btn-sm ${hasRoomsEnabled ? "btn-secondary" : "btn-primary"}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 700,
                boxShadow: !hasRoomsEnabled ? "0 0 12px rgba(99, 102, 241, 0.4)" : "none",
              }}
              title={hasRoomsEnabled ? "Switch to dining-only mode" : "Enable hotel rooms and lodging operations"}
            >
              <SlidersHorizontal size={14} />
              <span>{hasRoomsEnabled ? t("turnOffLodging") : t("enableHotelRooms")}</span>
            </button>
          </div>
        </div>

        {/* If Hotel Rooms are DISABLED */}
        {!hasRoomsEnabled ? (
          <div
            className="card"
            style={{
              padding: "50px 30px",
              textAlign: "center",
              maxWidth: 700,
              margin: "40px auto",
              border: "1.5px dashed var(--accent)",
              background: "linear-gradient(180deg, var(--bg-card) 0%, rgba(99, 102, 241, 0.04) 100%)",
            }}
          >
            <Building size={48} style={{ color: "var(--accent)", margin: "0 auto 16px" }} />
            <h2 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 8px", color: "var(--text-primary)" }}>
              {t("diningOnlyMode")}
            </h2>
            <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, margin: "0 0 24px" }}>
              {t("diningOnlyNotice")}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={updatingSettings}
              onClick={() => handleToggleHotelRooms(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "12px 26px",
                fontSize: 15,
                fontWeight: 800,
                boxShadow: "0 4px 18px rgba(99, 102, 241, 0.4)",
                cursor: "pointer",
              }}
            >
              <Sparkles size={18} />
              <span>{t("enableHotelLodgingBtn")}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Tab Navigation */}
            <div style={{ display: "flex", gap: 8, marginBottom: 20, borderBottom: "1px solid var(--border)", paddingBottom: 10, overflowX: "auto" }}>
              <button
                type="button"
                onClick={() => setActiveTab("ROOM_RACK")}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-sm)",
                  border: "none",
                  background: activeTab === "ROOM_RACK" ? "var(--accent)" : "transparent",
                  color: activeTab === "ROOM_RACK" ? "#fff" : "var(--text-secondary)",
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  whiteSpace: "nowrap",
                }}
              >
                <BedDouble size={16} />
                <span>{t("availabilityRack")} ({rooms.length})</span>
              </button>

              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setActiveTab("ACTIVE_STAYS")}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "var(--radius-sm)",
                    border: "none",
                    background: activeTab === "ACTIVE_STAYS" ? "var(--accent)" : "transparent",
                    color: activeTab === "ACTIVE_STAYS" ? "#fff" : "var(--text-secondary)",
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    whiteSpace: "nowrap",
                  }}
                >
                  <Users size={16} />
                  <span>{t("activeStaysFolios")} ({activeOccupiedRooms.length})</span>
                  {activeOccupiedRooms.length > 0 && (
                    <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--accent-subtle)", color: "var(--accent)", borderRadius: "var(--radius-sm)" }}>
                      {locale === "am" ? "የተያዘ" : "Occupied"}
                    </span>
                  )}
                </button>
                <InfoTooltip
                  title="Guest Room Folio Ledger"
                  titleAm="የእንግዳ ክፍል ሂሳብ ማህደር"
                  description="Centralizes all charges: room night rate, dining orders signed from the POS, bar beverages, and room service. Settled in a single invoice at checkout."
                  descriptionAm="ሁሉንም ወጪዎች ያጠቃልላል፡ የክፍል ኪራይ፣ ከምግብ ቤቱና ከባር ወደ ክፍል የተዛወሩ ሂሳቦች እና የሩም ሰርቪስ ትዕዛዞች። በቼክ አውት ወቅት በአንድ ደረሰኝ ይዘጋል።"
                  tip="Prevents unpaid bar and restaurant tickets by tying them to room numbers."
                  tipAm="ያልተከፈሉ የምግብና መጠጥ ሂሳቦችን በቀጥታ ከክፍሉ ጋር በማገናኘት ብክነትን ይከላከላል።"
                  side="bottom"
                />
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("RESERVATIONS")}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-sm)",
                  border: "none",
                  background: activeTab === "RESERVATIONS" ? "var(--accent)" : "transparent",
                  color: activeTab === "RESERVATIONS" ? "#fff" : "var(--text-secondary)",
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  whiteSpace: "nowrap",
                }}
              >
                <Calendar size={16} />
                <span>{t("diningReservationsTab")} ({reservations.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("ROOM_SERVICE")}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-sm)",
                  border: "none",
                  background: activeTab === "ROOM_SERVICE" ? "var(--accent)" : "transparent",
                  color: activeTab === "ROOM_SERVICE" ? "#fff" : "var(--text-secondary)",
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  whiteSpace: "nowrap",
                }}
              >
                <DoorOpen size={16} />
                <span>{t("roomServiceDispatchTab")}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("ROOM_SETUP")}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-sm)",
                  border: "none",
                  background: activeTab === "ROOM_SETUP" ? "var(--accent)" : "transparent",
                  color: activeTab === "ROOM_SETUP" ? "#fff" : "var(--text-secondary)",
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  whiteSpace: "nowrap",
                  marginLeft: "auto",
                }}
              >
                <Building size={16} />
                <span>{t("roomSetupTab")}</span>
              </button>
            </div>

            {/* TAB 1: ROOM AVAILABILITY RACK */}
            {activeTab === "ROOM_RACK" && (
              <div>
                {/* Control bar */}
                <div
                  className="card"
                  style={{
                    padding: "14px 18px",
                    marginBottom: 20,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 12,
                    border: "1px solid var(--border)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-muted)" }}>
                      {t("floorLabel")}:
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => setFloorFilter("ALL")}
                        style={{
                          padding: "4px 10px",
                          borderRadius: "var(--radius-sm)",
                          border: "none",
                          background: floorFilter === "ALL" ? "var(--accent)" : "var(--bg-elevated)",
                          color: floorFilter === "ALL" ? "#fff" : "var(--text-secondary)",
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {t("allFloorsOption")}
                      </button>
                      {floorsList.map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setFloorFilter(String(f))}
                          style={{
                            padding: "4px 10px",
                            borderRadius: "var(--radius-sm)",
                            border: "none",
                            background: floorFilter === String(f) ? "var(--accent)" : "var(--bg-elevated)",
                            color: floorFilter === String(f) ? "#fff" : "var(--text-secondary)",
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {locale === "am" ? `ፎቅ ${f}` : `Floor ${f}`}
                        </button>
                      ))}
                    </div>

                    <div style={{ height: 18, width: 1, background: "var(--border)", margin: "0 6px" }} />

                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-muted)" }}>
                      {t("roomStatus")}:
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border)",
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        fontSize: 12.5,
                      }}
                    >
                      <option value="ALL">{t("allStatusesOption")}</option>
                      <option value="AVAILABLE">{locale === "am" ? "ክፍት" : "Available"}</option>
                      <option value="OCCUPIED">{locale === "am" ? "የተያዘ" : "Occupied"}</option>
                      <option value="CLEANING">{locale === "am" ? "ጽዳት ላይ ያለ" : "Housekeeping / Dirty"}</option>
                      <option value="RESERVED">{locale === "am" ? "የተያዘለት" : "Reserved / Held"}</option>
                      <option value="MAINTENANCE">{locale === "am" ? "ጥገና ላይ ያለ" : "Out of Service"}</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setEditingRoom(null);
                      setRoomForm({
                        roomNumber: "",
                        floor: "1",
                        type: "STANDARD",
                        pricePerNightETB: "1500",
                        capacity: "2",
                        images: "",
                        descriptionEn: "",
                        amenities: "Free Wi-Fi, King Bed, Hot Shower, Smart TV",
                      });
                      setShowRoomModal(true);
                    }}
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <Plus size={15} />
                    <span>{t("addRoomBtn")}</span>
                  </button>
                </div>

                {/* Rooms Grid */}
                {loadingRooms ? (
                  <div style={{ textAlign: "center", padding: "60px 0", color: "var(--text-muted)" }}>
                    {t("loadingRoomInventory")}
                  </div>
                ) : filteredRooms.length === 0 ? (
                  <div
                    className="card"
                    style={{
                      padding: "60px 20px",
                      textAlign: "center",
                      border: "1px dashed var(--border)",
                    }}
                  >
                    <BedDouble size={40} style={{ color: "var(--text-muted)", margin: "0 auto 12px" }} />
                    <h3 style={{ fontSize: 17, fontWeight: 700, margin: "0 0 6px", color: "var(--text-primary)" }}>
                      {t("noRoomsMatch")}
                    </h3>
                    <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 18px" }}>
                      {locale === "am" ? "የመጀመሪያ ክፍልዎን በመመዝገብ ስራ ይጀምሩ።" : "Get started by adding your first room to the inventory catalog."}
                    </p>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setShowRoomModal(true)}
                    >
                      <Plus size={14} style={{ marginRight: 6 }} />
                      <span>{t("addRoomBtn")}</span>
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                      gap: 16,
                    }}
                  >
                    {filteredRooms.map((room) => {
                      const statusMeta = getStatusBadge(room.status, locale);
                      const hasActiveStay = Boolean(room.currentStay);

                      return (
                        <div
                          key={room.id}
                          className="card"
                          style={{
                            padding: "18px",
                            border: `1px solid ${statusMeta.border}`,
                            background: "var(--bg-card)",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                          }}
                        >
                          <div>
                            {/* Card Header */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                              <div>
                                <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text-primary)" }}>
                                  {locale === "am" ? `ክፍል ${room.roomNumber}` : `Room ${room.roomNumber}`}
                                </div>
                                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                                  {locale === "am" ? `ፎቅ ${room.floor}` : `Floor ${room.floor}`} • {getRoomTypeLabel(room.type, locale)}
                                </div>
                              </div>

                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  padding: "3px 8px",
                                  borderRadius: 8,
                                  background: statusMeta.bg,
                                  color: statusMeta.color,
                                  border: `1px solid ${statusMeta.border}`,
                                }}
                              >
                                {statusMeta.label}
                              </span>
                            </div>

                            {/* Nightly Rate */}
                            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--accent)", marginBottom: 12 }}>
                              {room.pricePerNightETB.toLocaleString()} ETB <span style={{ fontSize: 11, color: "var(--text-muted)" }}>/ {locale === "am" ? "ሌሊት" : "night"}</span>
                            </div>

                            {/* Upcoming Reservation Banner if room has future confirmed bookings */}
                            {room.upcomingReservations && room.upcomingReservations.length > 0 && (
                              <div
                                style={{
                                  background: "rgba(59, 130, 246, 0.08)",
                                  border: "1px dashed rgba(59, 130, 246, 0.35)",
                                  borderRadius: "var(--radius-sm)",
                                  padding: "9px 12px",
                                  marginBottom: 12,
                                  fontSize: 12,
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 3 }}>
                                  <span style={{ fontWeight: 700, color: "#60a5fa", display: "flex", alignItems: "center", gap: 5 }}>
                                    <Calendar size={13} />
                                    {locale === "am" ? "መጪ የተያዘ ክፍል" : "Upcoming Booking"}
                                  </span>
                                  <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 4, background: "rgba(59, 130, 246, 0.2)", color: "#93c5fd" }}>
                                    {room.upcomingReservations[0].checkInDate}
                                  </span>
                                </div>
                                <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                                  {room.upcomingReservations[0].guestName} ({room.upcomingReservations[0].checkInDate} → {room.upcomingReservations[0].expectedCheckOutDate})
                                </div>
                                {room.status === "AVAILABLE" && (
                                  <div style={{ fontSize: 11, color: "var(--success)", marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
                                    <span>✓</span>
                                    <span>{locale === "am" ? `እስከ ${room.upcomingReservations[0].checkInDate} ድረስ ክፍት እና የሚሸጥ` : `Vacant & sellable for walk-ins until ${room.upcomingReservations[0].checkInDate}`}</span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Active Stay Details (If Occupied) */}
                            {hasActiveStay && room.currentStay && (
                              <div
                                style={{
                                  background: "var(--bg-elevated)",
                                  border: "1px solid var(--border)",
                                  borderRadius: "var(--radius-sm)",
                                  padding: "10px 12px",
                                  marginBottom: 14,
                                  fontSize: 12,
                                }}
                              >
                                <div style={{ fontWeight: 700, color: "var(--text-primary)", marginBottom: 2 }}>
                                  {room.currentStay.guestName}
                                </div>
                                <div style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 4 }}>
                                  <Phone size={12} />
                                  <span>{room.currentStay.guestPhone}</span>
                                </div>
                                <div style={{ color: "var(--teal)", marginTop: 4, fontFamily: "monospace", fontSize: 11 }}>
                                  {locale === "am" ? "ፋይዳ" : "Fayda"}: {room.currentStay.faydaId}
                                </div>
                                <div style={{ color: "var(--text-muted)", fontSize: 11, marginTop: 4 }}>
                                  {locale === "am" ? "መግቢያ" : "In"}: {room.currentStay.checkInDate} • {locale === "am" ? "መውጫ" : "Out"}: {room.currentStay.expectedCheckOutDate}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Action Buttons */}
                          <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12, display: "flex", gap: 8, justifyContent: "flex-end" }}>
                            {room.status === "AVAILABLE" && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => handleOpenCheckIn(room)}
                                style={{ width: "100%", justifyContent: "center" }}
                              >
                                <span>{t("checkInGuestBtn")}</span>
                              </button>
                            )}

                            {room.status === "OCCUPIED" && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleOpenCheckOut(room)}
                                style={{ width: "100%", justifyContent: "center", borderColor: "var(--accent)", color: "var(--accent)" }}
                              >
                                <Receipt size={14} style={{ marginRight: 6 }} />
                                <span>{t("roomFolio")} & {t("checkOut")}</span>
                              </button>
                            )}

                            {room.status === "CLEANING" && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleUpdateRoomStatus(room.id, "AVAILABLE")}
                                style={{ width: "100%", justifyContent: "center", color: "var(--success)", borderColor: "var(--success)" }}
                              >
                                <Check size={14} style={{ marginRight: 6 }} />
                                <span>{t("markCleanReady")}</span>
                              </button>
                            )}

                            {room.status === "RESERVED" && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => handleOpenCheckIn(room)}
                                style={{ width: "100%", justifyContent: "center" }}
                              >
                                <span>{t("confirmGuestCheckIn")}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ACTIVE STAYS & FOLIOS */}
            {activeTab === "ACTIVE_STAYS" && (
              <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                      {locale === "am" ? "የአሁኑ የሆቴል እንግዶች እና ፎሊዮ መዝገብ" : "Active Hotel Guest Ledger & Folios"}
                    </h3>
                  </div>
                </div>

                {activeOccupiedRooms.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "50px 0", color: "var(--text-muted)" }}>
                    {locale === "am" ? "በአሁኑ ጊዜ ያረፈ እንግዳ የለም። ሁሉም ክፍሎች ክፍት ናቸው።" : "No guests currently checked in. All rooms are vacant."}
                  </div>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead>
                        <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)", textAlign: "left" }}>
                          <th style={{ padding: "10px 12px" }}>{t("roomNumber")}</th>
                          <th style={{ padding: "10px 12px" }}>{t("guestCol")}</th>
                          <th style={{ padding: "10px 12px" }}>{t("phone")}</th>
                          <th style={{ padding: "10px 12px" }}>{t("faydaId")}</th>
                          <th style={{ padding: "10px 12px" }}>{t("checkInDate")}</th>
                          <th style={{ padding: "10px 12px" }}>{t("nightlyRate")}</th>
                          <th style={{ padding: "10px 12px", textAlign: "right" }}>{t("actionCol")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeOccupiedRooms.map((r) => {
                          const s = r.currentStay!;
                          return (
                            <tr key={r.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                              <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                                {locale === "am" ? `ክፍል ${r.roomNumber}` : `Room ${r.roomNumber}`}
                              </td>
                              <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                                {s.guestName}
                              </td>
                              <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                                {s.guestPhone}
                              </td>
                              <td style={{ padding: "12px", fontFamily: "monospace", color: "var(--text-primary)", fontWeight: 600 }}>
                                {s.faydaId}
                              </td>
                              <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                                {s.checkInDate} → {s.expectedCheckOutDate}
                              </td>
                              <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                                {s.nightlyRateETB.toLocaleString()} ETB
                              </td>
                              <td style={{ padding: "12px", textAlign: "right" }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleOpenCheckOut(r)}
                                  style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                                >
                                  <Receipt size={13} />
                                  <span>{t("roomFolio")} & {t("settlePayment")}</span>
                                </button>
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

            {/* TAB 3: TABLE & DINING RESERVATIONS */}
            {activeTab === "RESERVATIONS" && (
              <div>
                <div
                  className="card"
                  style={{
                    padding: "16px 20px",
                    marginBottom: 20,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 12,
                    border: "1px solid var(--border)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Calendar size={18} style={{ color: "var(--accent)" }} />
                    <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>
                      {t("dateCol")}:
                    </span>
                    <input
                      type="date"
                      value={dateFilter}
                      onChange={(e) => setDateFilter(e.target.value)}
                      suppressHydrationWarning
                      style={{
                        padding: "6px 10px",
                        borderRadius: 6,
                        background: "var(--bg-elevated)",
                        border: "1px solid var(--border)",
                        color: "var(--text-primary)",
                        fontSize: 12.5,
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setShowResModal(true)}
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <Plus size={15} />
                    <span>{t("newReservationBtn")}</span>
                  </button>
                </div>

                {/* Hotel Room Bookings (Online & Direct Reservations) */}
                {isHotelPlanActive && (
                  <div className="card" style={{ padding: 20, marginBottom: 20, border: "1px solid var(--border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                      <div>
                        <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                          {locale === "am" ? "የሆቴል ክፍሎች የተረጋገጡ ማስያዣዎች" : "Hotel Room Reservations & Bookings"}
                        </h3>
                        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "4px 0 0 0" }}>
                          {locale === "am"
                            ? "በኦንላይን እና በቀጥታ የተያዙ ክፍሎች መዝገብ"
                            : "Confirmed bookings and future guest arrivals"}
                        </p>
                      </div>
                      <span className="badge" style={{ background: "rgba(59, 130, 246, 0.15)", color: "#60a5fa" }}>
                        {roomBookings.length} {locale === "am" ? "ማስያዣዎች" : "Bookings"}
                      </span>
                    </div>

                    {roomBookings.length === 0 ? (
                      <div style={{ textAlign: "center", padding: "30px 0", color: "var(--text-muted)", fontSize: 13 }}>
                        {locale === "am" ? "ምንም የተያዘ የሆቴል ክፍል የለም።" : "No upcoming room bookings recorded."}
                      </div>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                          <thead>
                            <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)", textAlign: "left" }}>
                              <th style={{ padding: "10px" }}>{locale === "am" ? "ክፍል" : "Room"}</th>
                              <th style={{ padding: "10px" }}>{locale === "am" ? "እንግዳ" : "Guest"}</th>
                              <th style={{ padding: "10px" }}>{locale === "am" ? "ስልክ" : "Phone"}</th>
                              <th style={{ padding: "10px" }}>{locale === "am" ? "ቀናት (መግቢያ - መውጫ)" : "Dates (In → Out)"}</th>
                              <th style={{ padding: "10px" }}>{locale === "am" ? "ሌሊቶች" : "Nights"}</th>
                              <th style={{ padding: "10px" }}>{locale === "am" ? "ድምር" : "Total"}</th>
                              <th style={{ padding: "10px" }}>{locale === "am" ? "ክፍያ" : "Payment"}</th>
                              <th style={{ padding: "10px" }}>{locale === "am" ? "ሁኔታ" : "Status"}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {roomBookings.map((b: any) => (
                              <tr key={b.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                                <td style={{ padding: "12px", fontWeight: 700, color: "var(--text-primary)" }}>
                                  Room {b.roomNumber}
                                  <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>{b.roomType}</div>
                                </td>
                                <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                                  {b.guestName}
                                  {b.faydaId && (
                                    <div style={{ fontSize: 11, color: "var(--teal)", fontFamily: "monospace" }}>
                                      Fayda: {b.faydaId}
                                    </div>
                                  )}
                                </td>
                                <td style={{ padding: "12px", color: "var(--text-secondary)" }}>{b.guestPhone}</td>
                                <td style={{ padding: "12px", color: "var(--text-primary)", fontWeight: 600 }}>
                                  {b.checkInDate} <span style={{ color: "var(--text-muted)" }}>→</span> {b.expectedCheckOutDate}
                                </td>
                                <td style={{ padding: "12px", color: "var(--text-secondary)" }}>{b.nights || 1}</td>
                                <td style={{ padding: "12px", fontWeight: 700, color: "var(--accent)" }}>
                                  {(b.totalPriceETB || 0).toLocaleString()} ETB
                                </td>
                                <td style={{ padding: "12px" }}>
                                  <span
                                    style={{
                                      fontSize: 11,
                                      fontWeight: 700,
                                      padding: "3px 7px",
                                      borderRadius: 4,
                                      background: b.paymentStatus === "PAID" ? "rgba(16, 185, 129, 0.15)" : "rgba(245, 158, 11, 0.15)",
                                      color: b.paymentStatus === "PAID" ? "var(--success)" : "var(--accent)",
                                    }}
                                  >
                                    {b.paymentStatus || "PENDING"} {b.paymentMethod ? `(${b.paymentMethod})` : ""}
                                  </span>
                                </td>
                                <td style={{ padding: "12px" }}>
                                  <span
                                    style={{
                                      fontSize: 11,
                                      fontWeight: 700,
                                      padding: "3px 7px",
                                      borderRadius: 4,
                                      background: "rgba(59, 130, 246, 0.15)",
                                      color: "#60a5fa",
                                    }}
                                  >
                                    {b.status || "CONFIRMED"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* Table Reservations list */}
                <div className="card" style={{ padding: 20, border: "1px solid var(--border)" }}>
                  {reservations.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
                      {locale === "am" ? `ለ ${dateFilter} ምንም የተያዘ ጠረጴዛ የለም።` : `No dining table reservations for ${dateFilter}.`}
                    </div>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                        <thead>
                          <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)", textAlign: "left" }}>
                            <th style={{ padding: "10px" }}>{t("timeCol")}</th>
                            <th style={{ padding: "10px" }}>{t("guestCol")}</th>
                            <th style={{ padding: "10px" }}>{t("phone")}</th>
                            <th style={{ padding: "10px" }}>{t("partyCol")}</th>
                            <th style={{ padding: "10px" }}>{t("tableRoomCol")}</th>
                            <th style={{ padding: "10px" }}>{t("status")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reservations.map((res) => (
                            <tr key={res.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                              <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>{res.time}</td>
                              <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>{res.guestName}</td>
                              <td style={{ padding: "12px", color: "var(--text-secondary)" }}>{res.guestPhone}</td>
                              <td style={{ padding: "12px", color: "var(--text-primary)" }}>{res.partySize} {locale === "am" ? "እንግዶች" : "guests"}</td>
                              <td style={{ padding: "12px", color: "var(--text-primary)" }}>
                                {res.tableNumber
                                  ? (locale === "am" ? `ጠረጴዛ ${res.tableNumber}` : `Table ${res.tableNumber}`)
                                  : res.roomNumber
                                  ? (locale === "am" ? `ክፍል ${res.roomNumber}` : `Room ${res.roomNumber}`)
                                  : (locale === "am" ? "ማንኛውም" : "Any")}
                              </td>
                              <td style={{ padding: "12px" }}>
                                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>
                                  {res.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: ROOM SERVICE DISPATCH */}
            {activeTab === "ROOM_SERVICE" && (
              <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                      {locale === "am" ? "የሆቴል እንግዳ ሩም ሰርቪስ አገልግሎት" : "Hotel Guest Room Service Delivery"}
                    </h3>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
                  {rooms.map((room) => {
                    const isOccupied = room.status === "OCCUPIED";
                    return (
                      <div
                        key={room.id}
                        style={{
                          padding: 16,
                          borderRadius: "var(--radius-md)",
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border)",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)" }}>
                            {locale === "am" ? `ክፍል ${room.roomNumber}` : `Room ${room.roomNumber}`}
                          </div>
                          <div style={{ fontSize: 12, color: isOccupied ? "var(--accent)" : "var(--text-muted)", marginTop: 2 }}>
                            {isOccupied && room.currentStay
                              ? `${t("guestColon")} ${room.currentStay.guestName}`
                              : (locale === "am" ? "ባዶ" : "Vacant")}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setSelectedRoomNumber(room.roomNumber);
                            setShowRoomServiceModal(true);
                          }}
                          style={{ marginTop: 14, width: "100%", justifyContent: "center" }}
                        >
                          <UtensilsCrossed size={14} style={{ marginRight: 6 }} />
                          <span>{locale === "am" ? "ሩም ሰርቪስ ላክ" : "Dispatch Room Service"}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 5: ROOM SETUP & ONLINE PHOTOS */}
            {activeTab === "ROOM_SETUP" && (
              <div>
                <div
                  className="card"
                  style={{
                    padding: "20px",
                    marginBottom: 20,
                    border: "1px solid var(--border)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
                    <div>
                      <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                        {locale === "am" ? "የቀጥታ ኦንላይን ማስያዣ እና የማቆያ ቅንብሮች" : "Online Direct Booking & Hold Settings"}
                      </h3>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={copyBookingLink}
                      style={{ display: "flex", alignItems: "center", gap: 6 }}
                    >
                      <Share2 size={14} />
                      <span>{copiedLink ? t("onlineBookingUrlCopied") : t("shareOnlineBookingUrl")}</span>
                    </button>
                  </div>

                  <form onSubmit={handleUpdateHoldSettings} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                        {locale === "am" ? "የጊዜያዊ ማቆያ ጊዜ (በደቂቃዎች)" : "Temporary Hold Window (Minutes)"}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={settings?.holdMinutes || 15}
                        onChange={(e) => setSettings(settings ? { ...settings, holdMinutes: parseInt(e.target.value) || 15 } : null)}
                        className="form-input"
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                        {locale === "am" ? "የቴሌብር ነጋዴ / ስልክ ቁጥር" : "Telebirr Merchant / Phone"}
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 0911234567"
                        value={settings?.telebirrMerchantNumber || ""}
                        onChange={(e) => setSettings(settings ? { ...settings, telebirrMerchantNumber: e.target.value } : null)}
                        className="form-input"
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                        {locale === "am" ? "የንግድ ባንክ (CBE) የሂሳብ ቁጥር" : "CBE Account Number"}
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 1000123456789"
                        value={settings?.cbeAccountNumber || ""}
                        onChange={(e) => setSettings(settings ? { ...settings, cbeAccountNumber: e.target.value } : null)}
                        className="form-input"
                      />
                    </div>

                    <div style={{ display: "flex", alignItems: "flex-end" }}>
                      <button
                        type="submit"
                        disabled={updatingSettings}
                        className="btn btn-primary"
                        style={{ width: "100%" }}
                      >
                        {updatingSettings ? t("saving") : (locale === "am" ? "ቅንብሮችን አስቀምጥ" : "Save Lodging Settings")}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Rooms Catalog Table */}
                <div className="card" style={{ padding: 22, border: "1px solid var(--border)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <div>
                      <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                        {locale === "am" ? "የተመዘገቡ የሆቴል ክፍሎች" : "Registered Hotel Rooms"} ({rooms.length})
                      </h3>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setEditingRoom(null);
                        setRoomForm({
                          roomNumber: "",
                          floor: "1",
                          type: "STANDARD",
                          pricePerNightETB: "1500",
                          capacity: "2",
                          images: "",
                          descriptionEn: "",
                          amenities: "Free Wi-Fi, King Bed, Hot Shower, Smart TV",
                        });
                        setShowRoomModal(true);
                      }}
                      style={{ display: "flex", alignItems: "center", gap: 6 }}
                    >
                      <Plus size={15} />
                      <span>{t("addRoomBtn")}</span>
                    </button>
                  </div>

                  {rooms.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
                      {locale === "am" ? "እስካሁን ምንም ክፍሎች አልተመዘገቡም።" : "No rooms registered yet."}
                    </div>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                        <thead>
                          <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)", textAlign: "left" }}>
                            <th style={{ padding: "10px 12px" }}>{t("roomNumber")}</th>
                            <th style={{ padding: "10px 12px" }}>{t("floorLabel")}</th>
                            <th style={{ padding: "10px 12px" }}>{t("roomType")}</th>
                            <th style={{ padding: "10px 12px" }}>{t("nightlyRate")} (ETB)</th>
                            <th style={{ padding: "10px 12px" }}>{t("capacity")}</th>
                            <th style={{ padding: "10px 12px" }}>{locale === "am" ? "የፎቶ ማህደር" : "Photo Gallery"}</th>
                            <th style={{ padding: "10px 12px", textAlign: "right" }}>{t("actionCol")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rooms.map((r) => (
                            <tr key={r.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                              <td style={{ padding: "12px", fontWeight: 700, color: "var(--text-primary)" }}>
                                {locale === "am" ? `ክፍል ${r.roomNumber}` : `Room ${r.roomNumber}`}
                              </td>
                              <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                                {locale === "am" ? `ፎቅ ${r.floor}` : `Floor ${r.floor}`}
                              </td>
                              <td style={{ padding: "12px" }}>
                                {getRoomTypeLabel(r.type, locale)}
                              </td>
                              <td style={{ padding: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                                {r.pricePerNightETB.toLocaleString()} ETB
                              </td>
                              <td style={{ padding: "12px", color: "var(--text-secondary)" }}>
                                {r.capacity} {locale === "am" ? "እንግዶች" : "Guests"}
                              </td>
                              <td style={{ padding: "12px" }}>
                                {r.images && r.images.length > 0 ? (
                                  <span style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 600 }}>
                                    {r.images.length} {locale === "am" ? "ፎቶ(ዎች)" : "photo(s)"}
                                  </span>
                                ) : (
                                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{locale === "am" ? "መደበኛ ፎቶ" : "Default Photo"}</span>
                                )}
                              </td>
                              <td style={{ padding: "12px", textAlign: "right" }}>
                                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => {
                                      setEditingRoom(r);
                                      setRoomForm({
                                        roomNumber: r.roomNumber,
                                        floor: String(r.floor),
                                        type: r.type,
                                        pricePerNightETB: String(r.pricePerNightETB),
                                        capacity: String(r.capacity),
                                        images: (r.images || []).join(", "),
                                        descriptionEn: r.descriptionEn || "",
                                        amenities: (r.amenities || []).join(", "),
                                      });
                                      setShowRoomModal(true);
                                    }}
                                    style={{ padding: "4px 8px" }}
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => handleDeleteRoom(r.id)}
                                    style={{ padding: "4px 8px", color: "var(--danger)" }}
                                  >
                                    <Trash2 size={13} />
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
            )}
          </>
        )}
          </>
        )}
      </div>

      {/* MODALS - ONLY FOR ACTIVE HOTEL PLAN */}
      {isHotelPlanActive && (
        <>
          {/* MODAL: Check In Guest (with Phone and Fayda ID) */}
      {showCheckInModal && checkInTargetRoom && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 500, width: "100%", padding: 24, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 800, margin: 0, color: "var(--text-primary)" }}>
                  {locale === "am" ? `እንግዳ አስገባ • ክፍል ${checkInTargetRoom.roomNumber}` : `Check In Guest • Room ${checkInTargetRoom.roomNumber}`}
                </h3>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {locale === "am" ? `ፎቅ ${checkInTargetRoom.floor}` : `Floor ${checkInTargetRoom.floor}`} • {getRoomTypeLabel(checkInTargetRoom.type, locale)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckInModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitCheckIn}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {t("guestFullName")}
                  </label>
                  <input
                    type="text"
                    required
                    value={checkInForm.guestName}
                    onChange={(e) => setCheckInForm({ ...checkInForm, guestName: e.target.value })}
                    className="form-input"
                    placeholder="e.g. Almaz Bekele"
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("phone")}
                    </label>
                    <input
                      type="tel"
                      required
                      value={checkInForm.guestPhone}
                      onChange={(e) => setCheckInForm({ ...checkInForm, guestPhone: e.target.value })}
                      className="form-input"
                      placeholder="e.g. 0911234567"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <span>{t("faydaPassportLabel")}</span>
                      <InfoTooltip
                        title="National Digital ID (Fayda)"
                        titleAm="የፋይዳ ዲጂታል መታወቂያ"
                        description="Ethiopian hospitality regulations require recording official National ID (Fayda FAN), passport, or Kebele ID before guest room keys are issued."
                        descriptionAm="በኢትዮጵያ የሆቴል ደንብ መሰረት ቁልፍ ከመሰጠቱ በፊት የፋይዳ መታወቂያ፣ ፓስፖርት ወይም የቀበሌ መታወቂያ መመዝገብ ግዴታ ነው።"
                        tip="Matches INSA security compliance for lodging registries."
                        tipAm="ለሆቴል ደህንነትና መረጃ ቁጥጥር መስፈርት የተዘጋጀ።"
                        side="top"
                      />
                    </label>
                    <input
                      type="text"
                      required
                      value={checkInForm.faydaId}
                      onChange={(e) => setCheckInForm({ ...checkInForm, faydaId: e.target.value })}
                      className="form-input"
                      placeholder="e.g. FAN-8899-7766"
                      style={{ textTransform: "uppercase" }}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("checkInDate")}
                    </label>
                    <input
                      type="date"
                      required
                      value={checkInForm.checkInDate}
                      onChange={(e) => setCheckInForm({ ...checkInForm, checkInDate: e.target.value })}
                      suppressHydrationWarning
                      className="form-input"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("checkOutDate")}
                    </label>
                    <input
                      type="date"
                      required
                      value={checkInForm.expectedCheckOutDate}
                      onChange={(e) => setCheckInForm({ ...checkInForm, expectedCheckOutDate: e.target.value })}
                      suppressHydrationWarning
                      className="form-input"
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("nightlyRate")} (ETB)
                    </label>
                    <input
                      type="number"
                      required
                      value={checkInForm.nightlyRateETB}
                      onChange={(e) => setCheckInForm({ ...checkInForm, nightlyRateETB: e.target.value })}
                      className="form-input"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("deposit")} (ETB)
                    </label>
                    <input
                      type="number"
                      value={checkInForm.advanceDepositETB}
                      onChange={(e) => setCheckInForm({ ...checkInForm, advanceDepositETB: e.target.value })}
                      className="form-input"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowCheckInModal(false)}>
                    {t("cancel")}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingCheckIn}>
                    {savingCheckIn ? t("saving") : (locale === "am" ? "ቼክ-ኢን አጠናቅቅና ቁልፍ ስጥ" : "Complete Check-In & Issue Key")}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Check Out & Settle Folio */}
      {showCheckOutModal && checkOutRoom && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.85)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 520, width: "100%", padding: 26, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "var(--text-primary)" }}>
                  {locale === "am" ? `ሂሳብ አጠናቅቅ • ክፍል ${checkOutRoom.roomNumber}` : `Check Out & Settle Folio • Room ${checkOutRoom.roomNumber}`}
                </h3>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {t("guestColon")} {checkOutRoom.currentStay?.guestName} • {locale === "am" ? "ፋይዳ" : "Fayda"}: {checkOutRoom.currentStay?.faydaId}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckOutModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            {loadingFolio ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
                {locale === "am" ? "የክፍል ፎሊዮ እና የሩም ሰርቪስ ትዕዛዞች በመመርመር ላይ..." : "Auditing room folio and room service deliveries..."}
              </div>
            ) : activeFolio ? (
              <div>
                {/* Folio Breakdown */}
                <div
                  style={{
                    background: "var(--bg-elevated)",
                    borderRadius: "var(--radius-md)",
                    padding: "16px 18px",
                    border: "1px solid var(--border)",
                    marginBottom: 20,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 13 }}>
                    <span style={{ color: "var(--text-secondary)" }}>
                      {t("roomAccommodationCharges")} ({activeFolio.nightsStayed} {locale === "am" ? "ሌሊቶች" : "nights"} x {activeFolio.stay.nightlyRateETB.toLocaleString()} ETB):
                    </span>
                    <strong style={{ color: "var(--text-primary)" }}>
                      {activeFolio.accommodationChargesETB.toLocaleString()} ETB
                    </strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 13 }}>
                    <span style={{ color: "var(--text-secondary)" }}>
                      {t("roomServiceCharges")} ({activeFolio.roomServiceOrders.length} {locale === "am" ? "ትዕዛዞች" : "deliveries"}):
                    </span>
                    <strong style={{ color: "var(--text-primary)" }}>
                      {activeFolio.totalRoomServiceETB.toLocaleString()} ETB
                    </strong>
                  </div>

                  {activeFolio.advanceDepositETB > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 13 }}>
                      <span style={{ color: "var(--success)" }}>{t("advanceDepositCredited")}:</span>
                      <strong style={{ color: "var(--success)" }}>
                        -{activeFolio.advanceDepositETB.toLocaleString()} ETB
                      </strong>
                    </div>
                  )}

                  <div
                    style={{
                      borderTop: "1px solid var(--border)",
                      marginTop: 10,
                      paddingTop: 10,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>
                      {t("netAmountPayable")}:
                    </span>
                    <strong style={{ fontSize: 18, fontWeight: 800, color: "var(--accent)" }}>
                      {activeFolio.netTotalPayableETB.toLocaleString()} ETB
                    </strong>
                  </div>
                </div>

                {/* Payment method */}
                <div style={{ marginBottom: 18 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
                    {t("selectTenderMethod")}
                  </label>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                    {(["TELEBIRR", "CBE_BIRR", "CASH", "CARD"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        style={{
                          padding: "10px 6px",
                          borderRadius: "var(--radius-sm)",
                          border: paymentMethod === m ? "2px solid var(--accent)" : "1px solid var(--border)",
                          background: paymentMethod === m ? "var(--accent-subtle)" : "var(--bg-elevated)",
                          color: paymentMethod === m ? "var(--accent)" : "var(--text-secondary)",
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: "pointer",
                          textAlign: "center",
                        }}
                      >
                        {m === "TELEBIRR" ? "Telebirr" : m === "CBE_BIRR" ? "CBE Birr" : m === "CASH" ? (locale === "am" ? "ጥሬ ገንዘብ" : "Cash") : (locale === "am" ? "ካርድ" : "Card")}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowCheckOutModal(false)}>
                    {t("cancel")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={settlingCheckOut}
                    onClick={handleSubmitCheckOut}
                  >
                    {settlingCheckOut ? t("settling") : t("completeCheckoutBtn")}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Room */}
      {showRoomModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(4px)",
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
                {editingRoom ? (locale === "am" ? `ክፍል ${editingRoom.roomNumber} አድስ` : `Edit Room ${editingRoom.roomNumber}`) : (locale === "am" ? "አዲስ የሆቴል ክፍል መዝግብ" : "New Hotel Guest Room")}
              </h3>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveRoom}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("roomNumber")}
                    </label>
                    <input
                      type="text"
                      required
                      value={roomForm.roomNumber}
                      onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })}
                      className="form-input"
                      placeholder="e.g. 101, 204, Penthouse"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("floorLabel")}
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={roomForm.floor}
                      onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                      className="form-input"
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("roomType")}
                    </label>
                    <select
                      value={roomForm.type}
                      onChange={(e) => setRoomForm({ ...roomForm, type: e.target.value as RoomType })}
                      className="form-input"
                    >
                      <option value="STANDARD">{getRoomTypeLabel("STANDARD", locale)}</option>
                      <option value="DELUXE">{getRoomTypeLabel("DELUXE", locale)}</option>
                      <option value="SUITE">{getRoomTypeLabel("SUITE", locale)}</option>
                      <option value="EXECUTIVE">{getRoomTypeLabel("EXECUTIVE", locale)}</option>
                      <option value="TWIN">{getRoomTypeLabel("TWIN", locale)}</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("nightlyRate")} (ETB)
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={roomForm.pricePerNightETB}
                      onChange={(e) => setRoomForm({ ...roomForm, pricePerNightETB: e.target.value })}
                      className="form-input"
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {locale === "am" ? "የፎቶ ሊንኮች (በኮማ የተለዩ)" : "Photo Image URLs (Comma-separated for gallery)"}
                  </label>
                  <input
                    type="text"
                    value={roomForm.images}
                    onChange={(e) => setRoomForm({ ...roomForm, images: e.target.value })}
                    className="form-input"
                    placeholder="https://images.unsplash.com/photo-..., https://..."
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {locale === "am" ? "አገልግሎቶች እና መገልገያዎች (በኮማ የተለዩ)" : "Amenities (Comma-separated)"}
                  </label>
                  <input
                    type="text"
                    value={roomForm.amenities}
                    onChange={(e) => setRoomForm({ ...roomForm, amenities: e.target.value })}
                    className="form-input"
                    placeholder="Free Wi-Fi, King Bed, Balcony, Smart TV, Room Service"
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {locale === "am" ? "መግለጫ" : "Description"}
                  </label>
                  <textarea
                    rows={2}
                    value={roomForm.descriptionEn}
                    onChange={(e) => setRoomForm({ ...roomForm, descriptionEn: e.target.value })}
                    className="form-input"
                    placeholder="e.g. Spacious modern room with city view, king-size bed, and luxury bathroom."
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowRoomModal(false)}>
                    {t("cancel")}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingRoom}>
                    {savingRoom ? t("saving") : editingRoom ? (locale === "am" ? "ክፍል አድስ" : "Update Room") : (locale === "am" ? "ወደ ሆቴል አስገባ" : "Add to Hotel")}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Room Service Cart Dispatch */}
      {showRoomServiceModal && selectedRoomNumber && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 540, width: "100%", padding: 24, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {locale === "am" ? `ምግብና መጠጥ ወደ ክፍል ${selectedRoomNumber} ላክ` : `Dispatch Food & Beverages to Room ${selectedRoomNumber}`}
                </h3>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {locale === "am" ? `ትዕዛዙ ወደ ኩሽና ተልኮ ወደ ክፍል ${selectedRoomNumber} ፎሊዮ ይታከላል።` : `Order will be sent to the kitchen and billed to Room ${selectedRoomNumber}'s folio.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomServiceModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Menu Selection */}
            <div style={{ maxHeight: 240, overflowY: "auto", border: "1px solid var(--border)", borderRadius: 8, padding: 10, marginBottom: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {menuItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setRoomServiceCart((prev) => {
                        const exists = prev.find((p) => p.menuItemId === item.id);
                        if (exists) {
                          return prev.map((p) => p.menuItemId === item.id ? { ...p, quantity: p.quantity + 1 } : p);
                        }
                        return [...prev, { menuItemId: item.id, nameEn: item.nameEn, priceETB: item.priceETB, quantity: 1 }];
                      });
                    }}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 6,
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border)",
                      color: "var(--text-primary)",
                      textAlign: "left",
                      fontSize: 12,
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span>{locale === "am" && item.nameAm ? item.nameAm : item.nameEn}</span>
                    <strong style={{ color: "var(--accent)" }}>{item.priceETB} ETB</strong>
                  </button>
                ))}
              </div>
            </div>

            {/* Cart Preview */}
            <div style={{ background: "var(--bg-elevated)", padding: 12, borderRadius: 8, marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 6 }}>
                {locale === "am" ? "የተመረጡ እቃዎች" : "Cart Items"} ({roomServiceCart.length})
              </div>
              {roomServiceCart.length === 0 ? (
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{locale === "am" ? "እቃዎችን ለመጨመር ከላይ ካለው ሜኑ ይጫኑ።" : "Click any menu item above to add to cart."}</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                  {roomServiceCart.map((c, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>{c.quantity}x {c.nameEn}</span>
                      <strong>{c.priceETB * c.quantity} ETB</strong>
                    </div>
                  ))}
                  <div style={{ borderTop: "1px solid var(--border)", paddingTop: 6, marginTop: 4, display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                    <span>{locale === "am" ? "ጠቅላላ የሩም ሰርቪስ ሂሳብ:" : "Total Room Service:"}</span>
                    <span style={{ color: "var(--accent)" }}>
                      {roomServiceCart.reduce((sum, item) => sum + item.priceETB * item.quantity, 0)} ETB
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowRoomServiceModal(false)}>
                {t("cancel")}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={sendingOrder || roomServiceCart.length === 0}
                onClick={() => handleDispatchRoomService(selectedRoomNumber)}
              >
                {sendingOrder ? (locale === "am" ? "በመላክ ላይ..." : "Dispatching...") : (locale === "am" ? "ወደ ኩሽና ላክና በፎሊዮ መዝግብ" : "Send to Kitchen & Charge to Folio")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: New Dining Table Reservation */}
      {showResModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 440, width: "100%", padding: 24, border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                {locale === "am" ? "አዲስ የመመገቢያ ጠረጴዛ ማስያዣ" : "New Dining Table Reservation"}
              </h3>
              <button
                type="button"
                onClick={() => setShowResModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  setSavingRes(true);
                  const res = await fetch("/api/reservations", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "x-organization-id": orgId },
                    body: JSON.stringify({
                      organizationId: orgId,
                      guestName: resForm.guestName,
                      guestPhone: resForm.guestPhone,
                      partySize: Number(resForm.partySize) || 2,
                      date: resForm.date,
                      time: resForm.time,
                      tableNumber: resForm.tableNumber ? Number(resForm.tableNumber) : undefined,
                      notes: resForm.notes,
                    }),
                  });
                  if (res.ok) {
                    showToast(locale === "am" ? "የጠረጴዛ ማስያዣ ተመዝግቧል" : "Table reservation created");
                    setShowResModal(false);
                    await fetchReservationsAndOrders();
                  }
                } catch (err) {
                  console.error(err);
                } finally {
                  setSavingRes(false);
                }
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {t("guestCol")}
                  </label>
                  <input
                    type="text"
                    required
                    value={resForm.guestName}
                    onChange={(e) => setResForm({ ...resForm, guestName: e.target.value })}
                    className="form-input"
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                    {t("phone")}
                  </label>
                  <input
                    type="tel"
                    required
                    value={resForm.guestPhone}
                    onChange={(e) => setResForm({ ...resForm, guestPhone: e.target.value })}
                    className="form-input"
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("dateCol")}
                    </label>
                    <input
                      type="date"
                      value={resForm.date}
                      onChange={(e) => setResForm({ ...resForm, date: e.target.value })}
                      suppressHydrationWarning
                      className="form-input"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>
                      {t("timeCol")}
                    </label>
                    <input
                      type="time"
                      value={resForm.time}
                      onChange={(e) => setResForm({ ...resForm, time: e.target.value })}
                      className="form-input"
                    />
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowResModal(false)}>
                    {t("cancel")}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingRes}>
                    {savingRes ? t("saving") : (locale === "am" ? "ማስያዣውን መዝግብ" : "Save Reservation")}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}
    </>
  );
}
