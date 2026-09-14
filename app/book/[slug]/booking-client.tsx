"use client";

import { useState, useEffect, useMemo } from "react";
import {
  BedDouble,
  Building,
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  AlertCircle,
  X,
  Phone,
  CreditCard,
  Smartphone,
  Search,
  ArrowRight,
  Check,
  Wifi,
  Tv,
  Wind,
  Coffee,
  Bell,
  Receipt,
  Download,
  Languages,
  Copy,
  ExternalLink,
  DoorOpen,
  Share2,
  UtensilsCrossed,
} from "lucide-react";
import { HotelRoom, HotelSettings, RoomHold, RoomType } from "@/lib/features/rooms";
import { getInternationalTodayDateStr, getInternationalTomorrowDateStr } from "@/lib/time";
import { useTheme } from "@/components/theme-provider";
import ThemeToggle from "@/components/theme-toggle";
import { getMenuBackgroundStyle, MenuPatternId } from "@/lib/features/menu-patterns";

const ROOM_TYPE_LABELS: Record<RoomType, { en: string; am: string }> = {
  STANDARD: { en: "Standard Room", am: "መደበኛ ክፍል" },
  DELUXE: { en: "Deluxe Room", am: "ዴሉክስ ክፍል" },
  SUITE: { en: "Suite", am: "ስዊት" },
  EXECUTIVE: { en: "Executive Suite", am: "ኤግዚክዩቲቭ ስዊት" },
  TWIN: { en: "Twin Room", am: "መንትያ አልጋ ክፍል" },
};

const DEFAULT_AMENITIES_ICONS: Record<string, typeof Wifi> = {
  wifi: Wifi,
  tv: Tv,
  ac: Wind,
  coffee: Coffee,
  service: Bell,
};

export default function PublicBookingClient({
  slug,
  initialRestaurant,
  initialRooms = [],
  initialSettings = null,
  initialHasRooms = true,
  initialTodayStr,
  initialTomorrowStr,
}: {
  slug: string;
  initialRestaurant?: {
    id?: string;
    name?: string;
    slug?: string;
    logo?: string;
    branding?: {
      primaryColor?: string;
      accentColor?: string;
      tagline?: string;
      menuBgColor?: string;
      menuBgOpacity?: number;
      menuBgPattern?: string;
      menuPatternCount?: number;
    };
  } | null;
  initialRooms?: HotelRoom[];
  initialSettings?: HotelSettings | null;
  initialHasRooms?: boolean;
  initialTodayStr?: string;
  initialTomorrowStr?: string;
}) {
  const todayStr = initialTodayStr || getInternationalTodayDateStr();
  const tomorrowStr = initialTomorrowStr || getInternationalTomorrowDateStr();

  // Language state: English vs Amharic Ge'ez
  const [language, setLanguage] = useState<"EN" | "AM">("EN");

  // Search & Reservation filters
  const [checkInDate, setCheckInDate] = useState(todayStr);
  const [checkOutDate, setCheckOutDate] = useState(tomorrowStr);
  const [guestCount, setGuestCount] = useState("1");
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Room Inventory State
  const [rooms, setRooms] = useState<HotelRoom[]>(initialRooms || []);
  const [settings, setSettings] = useState<HotelSettings | null>(initialSettings || null);
  const [restaurant, setRestaurant] = useState<{
    id?: string;
    name?: string;
    slug?: string;
    logo?: string;
    branding?: {
      primaryColor?: string;
      accentColor?: string;
      tagline?: string;
      menuBgColor?: string;
      menuBgOpacity?: number;
      menuBgPattern?: string;
      menuPatternCount?: number;
    };
  } | null>(initialRestaurant || null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [loading, setLoading] = useState(!initialRestaurant);
  const [error, setError] = useState("");
  const [isHotelLocked, setIsHotelLocked] = useState(initialHasRooms === false);
  const [seedingRooms, setSeedingRooms] = useState(false);

  // Booking Hold & Payment Modal
  const [selectedRoom, setSelectedRoom] = useState<HotelRoom | null>(null);
  const [showHoldModal, setShowHoldModal] = useState(false);
  const [activeHold, setActiveHold] = useState<RoomHold | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  // Guest booking form
  const [guestForm, setGuestForm] = useState({
    name: "",
    phone: "",
    faydaId: "",
  });
  const [holdingRoom, setHoldingRoom] = useState(false);

  // Payment settlement
  const [paymentProvider, setPaymentProvider] = useState<"TELEBIRR" | "CBE_BIRR" | "CARD">("TELEBIRR");
  const [txRef, setTxRef] = useState("");
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    bookingId: string;
    room: HotelRoom;
    hold: RoomHold;
  } | null>(null);

  // Toast
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);
  function showToast(text: string, type: "success" | "error" = "success") {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  }

  // Calculate stay duration
  const stayNights = useMemo(() => {
    const dIn = new Date(checkInDate);
    const dOut = new Date(checkOutDate);
    const diff = Math.max(0, dOut.getTime() - dIn.getTime());
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [checkInDate, checkOutDate]);

  // Fetch rooms & settings (revalidates in background without wiping UI)
  async function fetchRooms(cIn = checkInDate, cOut = checkOutDate) {
    try {
      if (!initialRestaurant) {
        setLoading(true);
      }
      setError("");
      const res = await fetch(
        `/api/rooms?slug=${encodeURIComponent(slug)}&checkInDate=${encodeURIComponent(cIn)}&checkOutDate=${encodeURIComponent(cOut)}`
      );
      if (!res.ok) {
        throw new Error("Failed to load hotel room inventory");
      }
      const data = await res.json();
      if (data.isLocked || data.hasRooms === false || data.settings?.hasRooms === false) {
        setIsHotelLocked(true);
      } else {
        setIsHotelLocked(false);
      }
      setRooms(data.rooms || []);
      setSettings(data.settings || null);
      if (data.restaurant) {
        setRestaurant(data.restaurant);
      }
    } catch (err: any) {
      if (!initialRestaurant) {
        setError(err.message || "Could not load rooms");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (slug) {
      fetchRooms(checkInDate, checkOutDate);
    }
  }, [slug, checkInDate, checkOutDate]);

  // Hold Countdown Timer Ticker
  useEffect(() => {
    if (!activeHold || secondsLeft <= 0) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          showToast(
            language === "AM"
              ? "የክፍል ማስያዣ ጊዜው አልቋል። ክፍሉ ተለቋል።"
              : "Reservation hold expired. The room has been released.",
            "error"
          );
          setActiveHold(null);
          fetchRooms();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeHold, secondsLeft, language]);

  // Detect return from Chapa Room Booking Checkout
  useEffect(() => {
    if (typeof window === "undefined" || !slug) return;
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get("payment");
    const txRefParam = params.get("tx_ref");
    const holdIdParam = params.get("holdId");

    if (paymentStatus === "chapa_success" && txRefParam && holdIdParam) {
      async function verifyChapaRoomBooking() {
        try {
          const res = await fetch("/api/rooms/hold/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              slug,
              holdId: holdIdParam,
              paymentMethod: "CHAPA",
              txRef: txRefParam,
            }),
          });
          const data = await res.json();
          if (res.ok && data.success) {
            const targetRoom = selectedRoom || rooms.find((r) => r.id === data.activeStay?.roomId) || rooms[0];
            if (targetRoom) {
              setConfirmedBooking({
                bookingId: data.bookingId || holdIdParam,
                room: targetRoom,
                hold: {
                  id: holdIdParam,
                  guestName: guestForm.name || data.activeStay?.guestName || "Guest",
                  guestPhone: guestForm.phone || data.activeStay?.guestPhone || "",
                  roomNumber: targetRoom.roomNumber,
                  totalPriceETB: targetRoom.pricePerNightETB * stayNights,
                  checkInDate,
                  expectedCheckOutDate: checkOutDate,
                  numberOfGuests: parseInt(guestCount, 10) || 1,
                } as any,
              });
            }
            showToast(
              language === "AM"
                ? "ክፍያዎ በቻፓ ተረጋግጧል! ማረጋገጫ ቫውቸር ተዘጋጅቷል።"
                : "Payment verified with Chapa! Your room booking is confirmed.",
              "success"
            );
            fetchRooms();
          } else {
            showToast(data.error || "Failed to confirm room payment", "error");
          }
        } catch (e) {
          console.error("Failed to verify room Chapa payment:", e);
        } finally {
          window.history.replaceState({}, document.title, `/book/${slug}`);
        }
      }
      verifyChapaRoomBooking();
    }
  }, [slug]);

  // Format countdown seconds MM:SS
  const formattedCountdown = useMemo(() => {
    const m = Math.floor(secondsLeft / 60);
    const s = secondsLeft % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }, [secondsLeft]);

  // Handle Step 1: Create Temporary Hold
  async function handleStartHold(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRoom) return;

    const name = guestForm.name.trim();
    const phone = guestForm.phone.trim();
    const faydaId = guestForm.faydaId.trim();

    if (!name || !phone || !faydaId) {
      showToast(
        language === "AM"
          ? "እባክዎ ስምዎን፣ ስልክዎን እና የፋይዳ መታወቂያዎን በትክክል ያስገቡ"
          : "Please fill in Guest Name, Phone number, and Fayda National ID",
        "error"
      );
      return;
    }

    try {
      setHoldingRoom(true);
      const res = await fetch("/api/rooms/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          roomId: selectedRoom.id,
          guestName: name,
          guestPhone: phone,
          faydaId,
          checkInDate,
          expectedCheckOutDate: checkOutDate,
          numberOfGuests: Number(guestCount) || 1,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Room could not be held");
      }

      setActiveHold(data.hold);
      setSecondsLeft((data.hold?.holdMinutes || 15) * 60);
      setShowHoldModal(false);
      showToast(
        language === "AM"
          ? `ክፍል ${selectedRoom.roomNumber} ለ15 ደቂቃ ተቆልፏል! ሂሳብዎን ይክፈሉ።`
          : `Room ${selectedRoom.roomNumber} locked for 15 minutes! Please settle payment.`,
        "success"
      );
    } catch (err: any) {
      showToast(err.message || "Failed to hold room", "error");
    } finally {
      setHoldingRoom(false);
    }
  }

  // Handle Step 2: Confirm Payment
  async function handleConfirmPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeHold || !selectedRoom) return;

    // If Card / Chapa selected, launch Chapa hosted checkout gateway
    if (paymentProvider === "CARD") {
      try {
        setConfirmingPayment(true);
        const res = await fetch("/api/rooms/hold/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, holdId: activeHold.id }),
        });
        const data = await res.json();
        if (res.ok && data.checkoutUrl) {
          window.location.href = data.checkoutUrl;
          return;
        }
        throw new Error(data.error || "Failed to initialize Chapa checkout");
      } catch (err: any) {
        showToast(err.message || "Failed to launch Chapa checkout", "error");
        setConfirmingPayment(false);
      }
      return;
    }

    const ref = txRef.trim();
    if (!ref) {
      showToast(
        language === "AM"
          ? "እባክዎ የቴሌብር ወይም የባንክ ማረጋገጫ ቁጥር ያስገቡ"
          : "Please enter your Telebirr / CBE transaction reference code",
        "error"
      );
      return;
    }

    try {
      setConfirmingPayment(true);
      const res = await fetch("/api/rooms/hold/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          holdId: activeHold.id,
          id: activeHold.id,
          paymentMethod: paymentProvider,
          method: paymentProvider,
          txRef: ref,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Payment verification failed");
      }

      setConfirmedBooking({
        bookingId: data.bookingId || activeHold.id,
        room: selectedRoom,
        hold: activeHold,
      });
      setActiveHold(null);
      setTxRef("");
      showToast(
        language === "AM"
          ? "ክፍያዎ ተረጋግጧል! ማረጋገጫ ቫውቸር ተዘጋጅቷል።"
          : "Payment verified! Your hotel room booking is confirmed.",
        "success"
      );
      fetchRooms();
    } catch (err: any) {
      showToast(err.message || "Failed to confirm payment", "error");
    } finally {
      setConfirmingPayment(false);
    }
  }

  // Filtered Rooms
  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      const matchesType = selectedType === "ALL" || r.type === selectedType;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        r.roomNumber.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        ROOM_TYPE_LABELS[r.type].en.toLowerCase().includes(q) ||
        ROOM_TYPE_LABELS[r.type].am.toLowerCase().includes(q) ||
        (r.amenities && r.amenities.some((a) => a.toLowerCase().includes(q))) ||
        (r.descriptionEn && r.descriptionEn.toLowerCase().includes(q));

      return matchesType && matchesSearch;
    });
  }, [rooms, selectedType, searchQuery]);

  const copyVoucherRef = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    }
  };

  const hotelDisplayName = restaurant?.name || settings?.hotelName || slug.toUpperCase().replace(/-/g, " ");

  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";

  // Menu background pattern & styling matching digital menu
  const bgStyle = useMemo(() => {
    const branding = restaurant?.branding;
    return getMenuBackgroundStyle({
      bgColor: branding?.menuBgColor || "#080b14",
      bgColorLight: (branding as any)?.menuBgColorLight,
      bgOpacity: 0,
      pattern: "NONE",
      patternCount: 0,
      isLightMode: isLight,
    });
  }, [restaurant, isLight]);

  // Social / Direct share handler
  const handleShare = () => {
    if (typeof window !== "undefined") {
      if (navigator.share) {
        navigator
          .share({
            title: hotelDisplayName,
            text: language === "AM" ? `የ${hotelDisplayName} የክፍል ማስያዣ` : `Book a stay at ${hotelDisplayName}`,
            url: window.location.href,
          })
          .catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(window.location.href);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
      }
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        ...bgStyle,
        color: "var(--text-primary)",
        fontFamily: "var(--font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
        position: "relative",
      }}
    >
      {/* Toast Banner */}
      {toast && (
        <div
          style={{
            position: "fixed",
            top: 20,
            right: 20,
            zIndex: 9999,
            padding: "12px 20px",
            borderRadius: "var(--radius-md)",
            background: toast.type === "success" ? "#15803d" : "#b91c1c",
            color: "#ffffff",
            fontSize: 13.5,
            fontWeight: 700,
            boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {toast.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Floating Glass Navigation Header */}
      <header className="booking-portal-header">
        <div className="booking-portal-header-inner">
          {/* Brand Identity & Grand Emblem */}
          <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
            <div className="booking-brand-logo">
              {restaurant?.logo ? (
                <img
                  src={restaurant.logo}
                  alt={hotelDisplayName}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              ) : (
                <Building size={28} style={{ color: "var(--accent)" }} />
              )}
            </div>

            <div style={{ minWidth: 0 }}>
              <h1
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  margin: 0,
                  letterSpacing: "-0.02em",
                  color: "var(--text-primary)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: 320,
                }}
                title={hotelDisplayName}
              >
                {hotelDisplayName}
              </h1>
              <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
                {language === "AM" ? "የክፍል ማስያዣ" : "Room Reservations"}
              </div>
            </div>
          </div>

          {/* Right Action Suite */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            {/* Direct Link to Food Menu */}
            <a
              href={`/menu/${slug}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 12px",
                borderRadius: "var(--radius-full)",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                color: "var(--text-primary)",
                fontSize: 12,
                fontWeight: 700,
                textDecoration: "none",
                transition: "all 0.15s ease",
              }}
              title={language === "AM" ? "የምግብ እና የመጠጥ ምናሌ ይመልከቱ" : "View Café & Food Menu"}
            >
              <UtensilsCrossed size={13} style={{ color: "var(--accent)" }} />
              <span className="customer-menu-btn-label">
                {language === "AM" ? "የምግብ ምናሌ" : "Food Menu"}
              </span>
            </a>

            {/* Bilingual Switcher */}
            <button
              type="button"
              onClick={() => setLanguage(language === "EN" ? "AM" : "EN")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 12px",
                borderRadius: "var(--radius-full)",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                color: "var(--text-primary)",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              title="Switch Language / ቋንቋ ይቀይሩ"
            >
              <Languages size={13} style={{ color: "var(--accent)" }} />
              <span>{language === "EN" ? "አማርኛ" : "English"}</span>
            </button>

            {/* Theme Switcher */}
            <ThemeToggle
              style={{
                width: 32,
                height: 32,
                padding: 0,
                borderRadius: "50%",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            />

            {/* Auxiliary Tools: Share */}
            <button
              type="button"
              onClick={handleShare}
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                color: copiedShare ? "var(--success)" : "var(--text-secondary)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.15s ease",
              }}
              title={copiedShare ? "Link Copied!" : "Share Room Booking"}
            >
              {copiedShare ? <Check size={14} /> : <Share2 size={14} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Feed */}
      {isHotelLocked ? (
        /* Hotel Lodging Restricted Gate */
        <div
          style={{
            maxWidth: 600,
            margin: "80px auto",
            padding: "48px 32px",
            textAlign: "center",
            background: "var(--bg-card)",
            backdropFilter: "blur(16px)",
            borderRadius: "var(--radius-xl)",
            border: "1px solid var(--border)",
            boxShadow: "var(--shadow-lg)",
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              background: "var(--accent-subtle)",
              color: "var(--accent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 20px",
            }}
          >
            <Building size={32} />
          </div>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 12px", color: "var(--text-primary)" }}>
            {hotelDisplayName}
          </h2>
          <p style={{ fontSize: 14.5, color: "var(--text-secondary)", lineHeight: 1.6, margin: "0 0 28px" }}>
            {language === "AM"
              ? "ይህ ቦታ በአሁኑ ወቅት እንደ ካፌ እና ሬስቶራንት የሚሰራ ነው። የሆቴል አልጋ ክፍሎች ማስያዣ ለጊዜው አልተከፈተም።"
              : "This property operates as a Café & Restaurant (Dining & Counter Service). Online hotel room bookings and overnight lodging reservations are currently unavailable for this location."}
          </p>
          <a
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "12px 24px",
              borderRadius: "var(--radius-md)",
              background: "var(--accent)",
              color: "#041203",
              textDecoration: "none",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {language === "AM" ? "ወደ ዋናው ገጽ ይመለሱ" : "Return to Homepage"}
          </a>
        </div>
      ) : (
        <>
          {/* Atmosphere Hero & Reservation Search Console - Redesigned like Digital Menu */}
          <div
            style={{
              padding: "24px 20px 16px",
              position: "relative",
            }}
          >
            <div style={{ maxWidth: 1200, margin: "0 auto" }}>
              {/* Grand Hospitality Welcome Banner */}
              <div
                style={{
                  background: isLight
                    ? "linear-gradient(135deg, var(--bg-card) 0%, var(--accent-subtle) 100%)"
                    : "linear-gradient(135deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.02) 100%)",
                  border: "1px solid var(--border)",
                  borderRadius: "16px",
                  padding: "22px 24px",
                  marginBottom: 24,
                  backdropFilter: "blur(16px)",
                  position: "relative",
                  overflow: "hidden",
                  boxShadow: isLight ? "var(--shadow-sm)" : "0 10px 30px rgba(0, 0, 0, 0.35)",
                }}
              >
                <div>
                  <h2
                    style={{
                      fontSize: 22,
                      fontWeight: 800,
                      margin: 0,
                      color: "var(--text-primary)",
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {language === "AM"
                      ? `እንኳን ወደ ${hotelDisplayName} በደህና መጡ`
                      : `Welcome to ${hotelDisplayName}`}
                  </h2>
                </div>
              </div>

              {/* Luxury Floating Search Card */}
              <div className="booking-search-card">
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 16,
                    alignItems: "flex-end",
                  }}
                >
                  {/* Check-In Date */}
                  <div>
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      <Calendar size={14} style={{ color: "var(--accent)" }} />
                      <span>{language === "AM" ? "የመግቢያ ቀን" : "Check-In Date"}</span>
                    </label>
                    <input
                      type="date"
                      suppressHydrationWarning
                      min={todayStr}
                      value={checkInDate}
                      onChange={(e) => setCheckInDate(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "11px 14px",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border)",
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        fontSize: 13.5,
                        fontWeight: 600,
                      }}
                    />
                  </div>

                  {/* Check-Out Date with Night Indicator */}
                  <div>
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      <Calendar size={14} style={{ color: "var(--accent)" }} />
                      <span>
                        {language === "AM"
                          ? `የመውጫ ቀን (${stayNights} ሌሊት)`
                          : `Check-Out Date (${stayNights} Night${stayNights === 1 ? "" : "s"})`}
                      </span>
                    </label>
                    <input
                      type="date"
                      suppressHydrationWarning
                      min={checkInDate}
                      value={checkOutDate}
                      onChange={(e) => setCheckOutDate(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "11px 14px",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border)",
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        fontSize: 13.5,
                        fontWeight: 600,
                      }}
                    />
                  </div>

                  {/* Guest Selector */}
                  <div>
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      <Users size={14} style={{ color: "var(--accent)" }} />
                      <span>{language === "AM" ? "እንግዶች" : "Guests & Occupancy"}</span>
                    </label>
                    <select
                      value={guestCount}
                      onChange={(e) => setGuestCount(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "11px 14px",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border)",
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        fontSize: 13.5,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <option value="1">{language === "AM" ? "1 እንግዳ" : "1 Adult"}</option>
                      <option value="2">{language === "AM" ? "2 እንግዶች (ጥንዶች)" : "2 Guests (Couple)"}</option>
                      <option value="3">{language === "AM" ? "3 እንግዶች (ቤተሰብ)" : "3 Guests (Family)"}</option>
                      <option value="4">{language === "AM" ? "4+ እንግዶች (ስዊት)" : "4+ Guests (Suite)"}</option>
                    </select>
                  </div>

                  {/* Room Search Input */}
                  <div>
                    <label
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      <Search size={14} style={{ color: "var(--accent)" }} />
                      <span>{language === "AM" ? "ክፍሎችን ይፈልጉ" : "Search Rooms & Views"}</span>
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        type="text"
                        placeholder={
                          language === "AM"
                            ? "የክፍል ቁጥር፣ ስዊት፣ ሰገነት..."
                            : "Room number, suite, balcony, view..."
                        }
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "11px 36px 11px 14px",
                          borderRadius: "var(--radius-md)",
                          border: "1px solid var(--border)",
                          background: "var(--bg-elevated)",
                          color: "var(--text-primary)",
                          fontSize: 13.5,
                          boxSizing: "border-box",
                        }}
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          style={{
                            position: "absolute",
                            right: 10,
                            top: "50%",
                            transform: "translateY(-50%)",
                            background: "transparent",
                            border: "none",
                            color: "var(--text-muted)",
                            cursor: "pointer",
                            padding: 4,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <main style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 24px 80px" }}>
            {/* Category Navigation Pills - Redesigned like Menu Tabs */}
            <div
              style={{
                display: "flex",
                gap: 8,
                overflowX: "auto",
                paddingBottom: 14,
                marginBottom: 24,
                scrollbarWidth: "none",
              }}
            >
              {[
                { id: "ALL", en: "All Rooms", am: "ሁሉም ክፍሎች", icon: BedDouble },
                { id: "EXECUTIVE", en: "Executive Suites", am: "ኤግዚክዩቲቭ ስዊቶች", icon: Building },
                { id: "SUITE", en: "Suites", am: "ስዊቶች", icon: BedDouble },
                { id: "DELUXE", en: "Deluxe Rooms", am: "ዴሉክስ ክፍሎች", icon: Building },
                { id: "STANDARD", en: "Standard Rooms", am: "መደበኛ ክፍሎች", icon: DoorOpen },
                { id: "TWIN", en: "Twin Rooms", am: "መንትያ ክፍሎች", icon: Users },
              ].map((tab) => {
                const active = selectedType === tab.id;
                const count =
                  tab.id === "ALL"
                    ? rooms.length
                    : rooms.filter((r) => r.type === tab.id).length;
                const TabIcon = tab.icon;

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedType(tab.id)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 7,
                      padding: "8px 16px",
                      borderRadius: "20px",
                      border: active
                        ? "1.5px solid var(--accent)"
                        : "1px solid var(--border)",
                      background: active
                        ? "var(--accent-glow)"
                        : "var(--bg-card)",
                      color: active
                        ? (isLight ? "#041203" : "#ffffff")
                        : "var(--text-secondary)",
                      fontSize: 13,
                      fontWeight: active ? 700 : 500,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <TabIcon size={14} style={{ color: active ? "var(--accent)" : "var(--text-muted)" }} />
                    <span>{language === "AM" ? tab.am : tab.en}</span>
                    <span
                      style={{
                        fontSize: 11,
                        padding: "1px 6px",
                        borderRadius: "var(--radius-full)",
                        background: active
                          ? (isLight ? "rgba(0, 0, 0, 0.12)" : "rgba(255, 255, 255, 0.25)")
                          : "var(--bg-elevated)",
                        color: active
                          ? (isLight ? "#041203" : "#ffffff")
                          : "var(--text-muted)",
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Room Showcase Grid */}
            {loading ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))",
                  gap: 24,
                }}
              >
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    style={{
                      background: "var(--bg-card)",
                      borderRadius: "var(--radius-xl)",
                      border: "1px solid var(--border)",
                      overflow: "hidden",
                      display: "flex",
                      flexDirection: "column",
                      boxShadow: "var(--shadow-md)",
                    }}
                  >
                    <div className="skeleton" style={{ width: "100%", height: 220, borderRadius: 0 }} />
                    <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
                      <div className="skeleton skeleton-text" style={{ width: "60%", height: 20 }} />
                      <div className="skeleton skeleton-text" style={{ width: "85%", height: 14 }} />
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                        <div className="skeleton skeleton-text" style={{ width: "35%", height: 18 }} />
                        <div className="skeleton" style={{ width: 100, height: 36, borderRadius: "var(--radius-md)" }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredRooms.length === 0 ? (
              /* Empty State */
              <div
                style={{
                  textAlign: "center",
                  padding: "60px 24px",
                  background: "var(--bg-card)",
                  borderRadius: "var(--radius-xl)",
                  border: "1px dashed var(--border)",
                  boxShadow: "var(--shadow-sm)",
                }}
              >
                <BedDouble size={42} style={{ color: "var(--text-muted)", margin: "0 auto 14px" }} />
                <h3 style={{ fontSize: 19, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
                  {language === "AM" ? "ምንም ክፍሎች አልተገኙም" : "No rooms match your active search"}
                </h3>
                <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginTop: 6, maxWidth: 440, margin: "6px auto 20px" }}>
                  {language === "AM"
                    ? "እባክዎ የተመረጡትን ማጣሪያዎች ይቀይሩ ወይም የፍለጋ ቃሉን ያጽዱ።"
                    : "Try adjusting your dates, selecting a different room type, or clearing your keyword filter."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType("ALL");
                    setSearchQuery("");
                  }}
                  style={{
                    padding: "10px 20px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border)",
                    background: "var(--bg-elevated)",
                    color: "var(--text-primary)",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {language === "AM" ? "ሁሉንም ክፍሎች አሳይ" : "Reset All Filters"}
                </button>
              </div>
            ) : (
              <div
                className="anim-fade-in"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))",
                  gap: 24,
                }}
              >
                {filteredRooms.map((r) => {
                  const coverImage = r.images && r.images.length > 0 ? r.images[0] : null;
                  const isAvailable = r.isAvailableForDates !== false && r.status !== "MAINTENANCE";
                  const totalStayPrice = r.pricePerNightETB * stayNights;
                  const roomLabels = ROOM_TYPE_LABELS[r.type] || { en: r.type, am: r.type };

                  return (
                    <div key={r.id} className="room-card-showcase">
                      {/* Photo Container */}
                      <div className="room-card-photo-wrapper">
                        {coverImage ? (
                          <img
                            src={coverImage}
                            alt={`Room ${r.roomNumber}`}
                            className="room-card-photo-img"
                          />
                        ) : (
                          <div
                            style={{
                              width: "100%",
                              height: "100%",
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              justifyContent: "center",
                              background: "var(--bg-elevated)",
                              gap: 8,
                            }}
                          >
                            <BedDouble size={38} style={{ color: "var(--text-muted)" }} />
                            <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
                              {roomLabels.en}
                            </span>
                          </div>
                        )}

                        {/* Top-Left: Room Number & Floor Badge */}
                        <div
                          style={{
                            position: "absolute",
                            top: 12,
                            left: 12,
                            padding: "5px 11px",
                            borderRadius: "var(--radius-md)",
                            background: isLight ? "rgba(255, 255, 255, 0.92)" : "rgba(11, 15, 25, 0.82)",
                            backdropFilter: "blur(8px)",
                            border: isLight ? "1px solid rgba(0, 0, 0, 0.12)" : "1px solid rgba(255, 255, 255, 0.15)",
                            fontSize: 12,
                            fontWeight: 800,
                            color: isLight ? "#0f172a" : "#ffffff",
                            letterSpacing: "0.2px",
                          }}
                        >
                          {language === "AM"
                            ? `ክፍል ${r.roomNumber} • ፎቅ ${r.floor}`
                            : `Room ${r.roomNumber} • Floor ${r.floor}`}
                        </div>

                        {/* Top-Right: Status Badge */}
                        <div
                          style={{
                            position: "absolute",
                            top: 12,
                            right: 12,
                            padding: "4px 10px",
                            borderRadius: "6px",
                            background: isAvailable
                              ? "rgba(16, 185, 129, 0.92)"
                              : "rgba(239, 68, 68, 0.92)",
                            color: "#ffffff",
                            fontSize: 11,
                            fontWeight: 700,
                            letterSpacing: "0.2px",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "flex-end",
                            gap: 1,
                          }}
                        >
                          <div>
                            {isAvailable
                              ? language === "AM"
                                ? "ክፍት"
                                : "Available"
                              : r.conflictReason
                              ? language === "AM"
                                ? "የተያዘ"
                                : "Reserved"
                              : r.status}
                          </div>
                          {!isAvailable && r.conflictReason && (
                            <span style={{ fontSize: 9.5, opacity: 0.9, fontWeight: 500 }}>
                              {r.conflictReason}
                            </span>
                          )}
                        </div>

                        {/* Bottom-Right: Price Pill with Dark Film Vignette */}
                        <div
                          style={{
                            position: "absolute",
                            bottom: 12,
                            right: 12,
                            padding: "6px 14px",
                            borderRadius: "var(--radius-md)",
                            background: isLight ? "rgba(255, 255, 255, 0.95)" : "rgba(11, 15, 25, 0.9)",
                            backdropFilter: "blur(8px)",
                            border: isLight ? "1px solid rgba(0, 0, 0, 0.12)" : "1px solid rgba(255, 255, 255, 0.18)",
                            textAlign: "right",
                            boxShadow: isLight ? "0 4px 14px rgba(0, 0, 0, 0.08)" : "0 4px 14px rgba(0, 0, 0, 0.4)",
                          }}
                        >
                          <span style={{ fontSize: 16, fontWeight: 900, color: isLight ? "#15803d" : "#38bdf8", fontVariantNumeric: "tabular-nums" }}>
                            {r.pricePerNightETB.toLocaleString()} ETB
                          </span>
                          <span style={{ fontSize: 11, color: isLight ? "#64748b" : "#94a3b8", marginLeft: 4 }}>
                            {language === "AM" ? "/ ሌሊት" : "/ night"}
                          </span>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div style={{ padding: 20, display: "flex", flexDirection: "column", flex: 1 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                          <h3 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "var(--text-primary)" }}>
                            {language === "AM" ? roomLabels.am : roomLabels.en}
                          </h3>
                          <span
                            style={{
                              fontSize: 12,
                              color: "var(--text-secondary)",
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              flexShrink: 0,
                            }}
                          >
                            <Users size={12} style={{ color: "var(--accent)" }} />
                            <span>
                              {language === "AM" ? `እስከ ${r.capacity} ሰው` : `Up to ${r.capacity} Guests`}
                            </span>
                          </span>
                        </div>

                        {/* Description */}
                        <p
                          className="clamp-2"
                          style={{
                            fontSize: 12.5,
                            color: "var(--text-secondary)",
                            margin: "10px 0 16px",
                            lineHeight: 1.45,
                          }}
                        >
                          {language === "AM" && r.descriptionAm
                            ? r.descriptionAm
                            : r.descriptionEn || (language === "AM" ? "ምቹ እና ዘመናዊ ክፍል" : "Comfortable modern room with amenities.")}
                        </p>

                        {/* Amenities Chips */}
                        {r.amenities && r.amenities.length > 0 ? (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 18 }}>
                            {r.amenities.map((amenity, idx) => (
                              <span
                                key={idx}
                                style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  padding: "3px 9px",
                                  borderRadius: "var(--radius-sm)",
                                  background: "var(--bg-elevated)",
                                  border: "1px solid var(--border)",
                                  color: "var(--text-secondary)",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 4,
                                }}
                              >
                                {idx === 0 ? (
                                  <Wifi size={10} style={{ color: "var(--accent)" }} />
                                ) : idx === 1 ? (
                                  <Tv size={10} style={{ color: "var(--accent)" }} />
                                ) : (
                                  <Check size={10} style={{ color: "var(--accent)" }} />
                                )}
                                <span>{amenity}</span>
                              </span>
                            ))}
                          </div>
                        ) : null}

                        {/* Bottom Card Footer with Total Stay & Hold Action */}
                        <div
                          style={{
                            marginTop: "auto",
                            borderTop: "1px solid var(--border)",
                            paddingTop: 16,
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 12,
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                              {language === "AM"
                                ? `ጠቅላላ (${stayNights} ሌሊት):`
                                : `Total (${stayNights} night${stayNights === 1 ? "" : "s"}):`}
                            </div>
                            <div
                              style={{
                                fontSize: 18,
                                fontWeight: 900,
                                color: "var(--text-primary)",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {totalStayPrice.toLocaleString()} ETB
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!isAvailable}
                            onClick={() => {
                              setSelectedRoom(r);
                              setShowHoldModal(true);
                            }}
                            style={{
                              padding: "10px 20px",
                              borderRadius: "8px",
                              border: isAvailable ? "none" : "1px solid var(--border)",
                              background: isAvailable ? "var(--accent)" : "var(--bg-elevated)",
                              color: isAvailable ? "#041203" : "var(--text-muted)",
                              fontSize: 13,
                              fontWeight: 700,
                              cursor: isAvailable ? "pointer" : "not-allowed",
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              boxShadow: isAvailable ? "var(--shadow-accent)" : "none",
                              transition: "all 0.15s ease",
                            }}
                          >
                            <span>
                              {isAvailable
                                ? language === "AM"
                                  ? "ቦታ ያሲዙ"
                                  : "Reserve"
                                : language === "AM"
                                ? "የተያዘ"
                                : "Unavailable"}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </main>

          {/* MODAL 1: Hold Room & Guest Fayda ID Registration */}
          {showHoldModal && selectedRoom && !activeHold && !confirmedBooking && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0, 0, 0, 0.65)",
                backdropFilter: "blur(8px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 100,
                padding: 16,
              }}
            >
              <div
                className="anim-modal-in"
                style={{
                  maxWidth: 500,
                  width: "100%",
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-xl)",
                  padding: 26,
                  color: "var(--text-primary)",
                  boxShadow: "var(--shadow-lg)",
                  maxHeight: "92vh",
                  overflowY: "auto",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                  <div>
                    <h3 style={{ fontSize: 19, fontWeight: 800, margin: 0, color: "var(--text-primary)" }}>
                      {language === "AM"
                        ? `ክፍል ${selectedRoom.roomNumber} ማስያዣ`
                        : `Hold Room ${selectedRoom.roomNumber} (${ROOM_TYPE_LABELS[selectedRoom.type]?.en || selectedRoom.type})`}
                    </h3>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {language === "AM"
                        ? `የማስያዣ ጊዜ፡ ${settings?.holdMinutes || 15} ደቂቃ`
                        : `Reservation window: ${settings?.holdMinutes || 15} minutes until payment`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowHoldModal(false)}
                    style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Hold Expiry Notice */}
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: "8px",
                    background: "var(--accent-subtle)",
                    border: "1px solid var(--accent-glow)",
                    fontSize: 12.5,
                    color: "var(--text-secondary)",
                    marginBottom: 16,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Clock size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
                  <span>
                    {language === "AM"
                      ? `ክፍሉ ለ${settings?.holdMinutes || 15} ደቂቃ ተይዞ ይቆያል።`
                      : `The room will be held for ${settings?.holdMinutes || 15} minutes to complete payment.`}
                  </span>
                </div>

                <form onSubmit={handleStartHold}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-primary)", display: "block", marginBottom: 5 }}>
                        {language === "AM" ? "የእንግዳው ሙሉ ስም (በመታወቂያው መሰረት)" : "Guest Full Name (As on ID)"}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={language === "AM" ? "ለምሳሌ፡ አበበ ከበደ" : "e.g. Abebe Kebede"}
                        value={guestForm.name}
                        onChange={(e) => setGuestForm({ ...guestForm, name: e.target.value })}
                        style={{
                          width: "100%",
                          padding: "11px 13px",
                          borderRadius: "var(--radius-md)",
                          border: "1px solid var(--border)",
                          background: "var(--bg-elevated)",
                          color: "var(--text-primary)",
                          fontSize: 13.5,
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-primary)", display: "block", marginBottom: 5 }}>
                        {language === "AM" ? "ስልክ ቁጥር (ቴሌብር / SMS)" : "Phone Number (Telebirr / SMS)"}
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="0911234567 or +251911234567"
                        value={guestForm.phone}
                        onChange={(e) => setGuestForm({ ...guestForm, phone: e.target.value })}
                        style={{
                          width: "100%",
                          padding: "11px 13px",
                          borderRadius: "var(--radius-md)",
                          border: "1px solid var(--border)",
                          background: "var(--bg-elevated)",
                          color: "var(--text-primary)",
                          fontSize: 13.5,
                        }}
                      />
                    </div>

                    <div>
                      <label
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--text-primary)",
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: 5,
                        }}
                      >
                        <span>{language === "AM" ? "የፋይዳ ዲጂታል መታወቂያ ቁጥር" : "Fayda National ID Number"}</span>
                        <span style={{ color: "var(--accent)", fontSize: 11, fontWeight: 700 }}>{language === "AM" ? "በህግ ግዴታ ነው" : "Required by Law"}</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="FAN-1234-5678-9012 or 16-digit ID"
                        value={guestForm.faydaId}
                        onChange={(e) => setGuestForm({ ...guestForm, faydaId: e.target.value })}
                        style={{
                          width: "100%",
                          padding: "11px 13px",
                          borderRadius: "var(--radius-md)",
                          border: "1px solid var(--border)",
                          background: "var(--bg-elevated)",
                          color: "var(--text-primary)",
                          fontSize: 13.5,
                          textTransform: "uppercase",
                        }}
                      />
                    </div>

                    {/* Summary Box */}
                    <div
                      style={{
                        background: "var(--bg-elevated)",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border)",
                        padding: 14,
                        fontSize: 12.5,
                        color: "var(--text-secondary)",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                        <span>{language === "AM" ? "የቆይታ ጊዜ:" : "Stay Duration:"}</span>
                        <strong style={{ color: "var(--text-primary)" }}>
                          {checkInDate} to {checkOutDate} ({stayNights} {language === "AM" ? "ሌሊቶች" : "nights"})
                        </strong>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                        <span>{language === "AM" ? "የሚከፈል ጠቅላላ ሂሳብ:" : "Total Deposit to Pay:"}</span>
                        <strong style={{ color: isLight ? "#15803d" : "#4ade80", fontSize: 16 }}>
                          {(selectedRoom.pricePerNightETB * stayNights).toLocaleString()} ETB
                        </strong>
                      </div>
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
                      <button
                        type="button"
                        onClick={() => setShowHoldModal(false)}
                        style={{
                          padding: "10px 18px",
                          borderRadius: "var(--radius-md)",
                          border: "1px solid var(--border)",
                          background: "var(--bg-elevated)",
                          color: "var(--text-secondary)",
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {language === "AM" ? "ይቅር" : "Cancel"}
                      </button>
                      <button
                        type="submit"
                        disabled={holdingRoom}
                        style={{
                          padding: "10px 22px",
                          borderRadius: "8px",
                          border: "none",
                          background: "var(--accent)",
                          color: "#041203",
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: "pointer",
                          boxShadow: "var(--shadow-accent)",
                        }}
                      >
                        {holdingRoom
                          ? language === "AM"
                            ? "በማስኬድ ላይ..."
                            : "Processing..."
                          : language === "AM"
                          ? "ወደ ክፍያ ይቀጥሉ"
                          : "Continue to Payment"}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* MODAL 2: Active Hold Countdown & Payment Confirmation */}
          {activeHold && selectedRoom && !confirmedBooking && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0, 0, 0, 0.7)",
                backdropFilter: "blur(10px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 100,
                padding: 16,
              }}
            >
              <div
                className="anim-modal-in"
                style={{
                  maxWidth: 520,
                  width: "100%",
                  background: "var(--bg-card)",
                  border: "1.5px solid var(--accent)",
                  borderRadius: "var(--radius-xl)",
                  padding: 28,
                  color: "var(--text-primary)",
                  boxShadow: "var(--shadow-lg)",
                  maxHeight: "92vh",
                  overflowY: "auto",
                }}
              >
                {/* Live Countdown Clock */}
                <div
                  style={{
                    textAlign: "center",
                    padding: "16px 20px",
                    background: secondsLeft < 180 ? "var(--danger-subtle, rgba(239, 68, 68, 0.12))" : "var(--accent-subtle)",
                    border: secondsLeft < 180 ? "1px solid var(--danger)" : "1px solid var(--accent-glow)",
                    borderRadius: "var(--radius-lg)",
                    marginBottom: 22,
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      color: secondsLeft < 180 ? "var(--danger)" : "var(--accent)",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                    }}
                  >
                    <Clock size={14} />
                    <span>
                      {language === "AM"
                        ? `ክፍል ${selectedRoom.roomNumber} በጊዜያዊነት ተይዟል`
                        : `Room ${selectedRoom.roomNumber} Temporarily Reserved`}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: 38,
                      fontWeight: 900,
                      color: secondsLeft < 180 ? "var(--danger)" : "var(--text-primary)",
                      letterSpacing: "0.02em",
                      margin: "6px 0",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formattedCountdown}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {language === "AM"
                      ? "ማስያዣዎን ለማረጋገጥ በዚህ ጊዜ ውስጥ ክፍያዎን ያጠናቁ።"
                      : "Complete payment within this window to guarantee your booking."}
                  </div>
                </div>

                <form onSubmit={handleConfirmPayment}>
                  {/* Payment Method Selector */}
                  <div style={{ marginBottom: 18 }}>
                    <label style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-primary)", display: "block", marginBottom: 8 }}>
                      {language === "AM" ? "የክፍያ ዘዴ ይምረጡ:" : "Select Payment Method:"}
                    </label>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                      <button
                        type="button"
                        onClick={() => setPaymentProvider("TELEBIRR")}
                        style={{
                          padding: "12px 10px",
                          borderRadius: "var(--radius-md)",
                          border: paymentProvider === "TELEBIRR" ? "2px solid var(--accent)" : "1px solid var(--border)",
                          background: paymentProvider === "TELEBIRR" ? "var(--accent-subtle)" : "var(--bg-elevated)",
                          color: "var(--text-primary)",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                      >
                        <Smartphone size={15} style={{ color: "var(--accent)" }} />
                        <span>Telebirr</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentProvider("CBE_BIRR")}
                        style={{
                          padding: "12px 10px",
                          borderRadius: "var(--radius-md)",
                          border: paymentProvider === "CBE_BIRR" ? "2px solid #a855f7" : "1px solid var(--border)",
                          background: paymentProvider === "CBE_BIRR" ? "rgba(168, 85, 247, 0.12)" : "var(--bg-elevated)",
                          color: "var(--text-primary)",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                      >
                        <Building size={15} style={{ color: "#a855f7" }} />
                        <span>CBE Birr</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentProvider("CARD")}
                        style={{
                          padding: "12px 10px",
                          borderRadius: "var(--radius-md)",
                          border: paymentProvider === "CARD" ? "2px solid var(--success)" : "1px solid var(--border)",
                          background: paymentProvider === "CARD" ? "var(--success-subtle, rgba(34, 197, 94, 0.12))" : "var(--bg-elevated)",
                          color: "var(--text-primary)",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                      >
                        <CreditCard size={15} style={{ color: "var(--success)" }} />
                        <span>Card / Chapa</span>
                      </button>
                    </div>
                  </div>

                  {/* Payment Details Box */}
                  <div
                    style={{
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border)",
                      padding: 16,
                      borderRadius: "var(--radius-lg)",
                      marginBottom: 18,
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>
                      {language === "AM" ? "የሚከፈል ሂሳብ:" : "Amount to Settle:"}{" "}
                      <strong style={{ fontSize: 16, color: isLight ? "#15803d" : "#4ade80" }}>
                        {activeHold.totalPriceETB.toLocaleString()} ETB
                      </strong>
                    </div>

                    <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                      {paymentProvider === "TELEBIRR" && (
                        <>
                          {settings?.telebirrMerchantNumber ? (
                            <>
                              {language === "AM" ? "ክፍያውን ወደ ቴሌብር ነጋዴ ቁጥር ይላኩ፡ " : "Send payment to Telebirr Merchant: "}
                              <strong style={{ color: "var(--text-primary)", fontFamily: "monospace" }}>{settings.telebirrMerchantNumber}</strong>
                            </>
                          ) : (
                            <>Contact hotel front desk for the verified Telebirr receiver number.</>
                          )}
                        </>
                      )}
                      {paymentProvider === "CBE_BIRR" && (
                        <>
                          {settings?.cbeAccountNumber ? (
                            <>
                              {language === "AM" ? "ክፍያውን ወደ ንግድ ባንክ ሂሳብ ያስተላልፉ፡ " : "Transfer via CBE Birr to Account: "}
                              <strong style={{ color: "var(--text-primary)", fontFamily: "monospace" }}>{settings.cbeAccountNumber}</strong>
                            </>
                          ) : (
                            <>Contact hotel front desk for the verified Commercial Bank of Ethiopia (CBE) account.</>
                          )}
                        </>
                      )}
                      {paymentProvider === "CARD" && (
                        <div style={{ padding: "10px 12px", background: "var(--success-subtle, rgba(34, 197, 94, 0.1))", borderRadius: "var(--radius-md)", border: "1px solid rgba(34, 197, 94, 0.25)", color: "var(--success)", fontSize: 12.5, lineHeight: 1.5 }}>
                          {language === "AM"
                            ? "በቻፓ ደህንነቱ በተጠበቀ ፖርታል በቴሌብር፣ ንግድ ባንክ ወይም በቪዛ/ማስተርካርድ ወዲያውኑ ይክፈሉ። ቫውቸርዎ ወዲያውኑ ይዘጋጃል።"
                            : "Pay instantly via Telebirr, CBE Birr, Awash, or Card on Chapa's official secure gateway. Your lodging voucher will be generated automatically."}
                        </div>
                      )}
                    </div>

                    {paymentProvider !== "CARD" && (
                      <div style={{ marginTop: 14 }}>
                        <label style={{ fontSize: 11.5, color: "var(--text-primary)", display: "block", marginBottom: 5, fontWeight: 600 }}>
                          {language === "AM"
                            ? "የግብይት ማረጋገጫ ቁጥር (SMS ኮድ)፡"
                            : "Transaction Reference / SMS Confirmation Code:"}
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. TX-98432 or Telebirr Receipt No"
                          value={txRef}
                          onChange={(e) => setTxRef(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "10px 12px",
                            borderRadius: "var(--radius-md)",
                            border: "1px solid var(--border)",
                            background: "var(--bg-card)",
                            color: "var(--text-primary)",
                            fontSize: 13,
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                    <button
                      type="button"
                      onClick={() => setActiveHold(null)}
                      style={{
                        padding: "10px 18px",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border)",
                        background: "var(--bg-elevated)",
                        color: "var(--text-secondary)",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {language === "AM" ? "ማስያዣውን ሰርዝ" : "Release Hold"}
                    </button>
                    <button
                      type="submit"
                      disabled={confirmingPayment}
                      style={{
                        padding: "10px 24px",
                        borderRadius: "var(--radius-md)",
                        border: "none",
                        background: "var(--accent)",
                        color: "#041203",
                        fontSize: 13.5,
                        fontWeight: 800,
                        cursor: "pointer",
                        boxShadow: "var(--shadow-accent)",
                      }}
                    >
                      {confirmingPayment
                        ? language === "AM"
                          ? "ክፍያውን በማረጋገጥ ላይ..."
                          : "Connecting to Chapa..."
                        : paymentProvider === "CARD"
                        ? language === "AM"
                          ? "በቻፓ ይክፈሉ"
                          : "Pay with Chapa"
                        : language === "AM"
                        ? "ከፍያለሁ • ቦታዬን አረጋግጥ"
                        : "I Have Paid • Confirm Booking"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* MODAL 3: Booking Confirmed Voucher */}
          {confirmedBooking && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0, 0, 0, 0.7)",
                backdropFilter: "blur(10px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 100,
                padding: 16,
              }}
            >
              <div
                className="anim-modal-in"
                style={{
                  maxWidth: 520,
                  width: "100%",
                  background: "var(--bg-card)",
                  border: "1.5px solid var(--success)",
                  borderRadius: "var(--radius-xl)",
                  padding: 32,
                  textAlign: "center",
                  color: "var(--text-primary)",
                  boxShadow: "var(--shadow-lg)",
                }}
              >
                <div
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: "50%",
                    background: "var(--success-subtle, rgba(34, 197, 94, 0.15))",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 16px",
                  }}
                >
                  <CheckCircle2 size={38} style={{ color: "var(--success)" }} />
                </div>

                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--success)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {language === "AM" ? "ቦታ ማስያዝዎ ተረጋግጧል" : "Booking Confirmed"}
                </span>
                <h2 style={{ fontSize: 22, fontWeight: 800, margin: "8px 0 18px", color: "var(--text-primary)" }}>
                  {language === "AM"
                    ? `ክፍል ${confirmedBooking.room.roomNumber} ተይዟል`
                    : `Room ${confirmedBooking.room.roomNumber} is Reserved`}
                </h2>

                {/* Digital Voucher Table */}
                <div
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-lg)",
                    padding: 20,
                    textAlign: "left",
                    fontSize: 13,
                    marginBottom: 20,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <span style={{ color: "var(--text-muted)" }}>{language === "AM" ? "የማዘዣ ኮድ:" : "Booking Reference:"}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <strong style={{ color: isLight ? "#0284c7" : "#38bdf8", fontFamily: "monospace", fontSize: 14 }}>
                        {confirmedBooking.bookingId.slice(0, 14).toUpperCase()}
                      </strong>
                      <button
                        type="button"
                        onClick={() => copyVoucherRef(confirmedBooking.bookingId.slice(0, 14).toUpperCase())}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: copiedRef ? "var(--success)" : "var(--text-muted)",
                          cursor: "pointer",
                          padding: 2,
                        }}
                        title="Copy Reference"
                      >
                        {copiedRef ? <Check size={14} /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ color: "var(--text-muted)" }}>{language === "AM" ? "የእንግዳ ስም:" : "Guest Name:"}</span>
                    <strong style={{ color: "var(--text-primary)" }}>{confirmedBooking.hold.guestName}</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ color: "var(--text-muted)" }}>{language === "AM" ? "የፋይዳ መታወቂያ:" : "Fayda National ID:"}</span>
                    <strong style={{ fontFamily: "monospace", color: "var(--text-primary)" }}>{confirmedBooking.hold.faydaId}</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                    <span style={{ color: "var(--text-muted)" }}>{language === "AM" ? "የቆይታ ቀናት:" : "Stay Dates:"}</span>
                    <strong style={{ color: "var(--text-primary)" }}>
                      {confirmedBooking.hold.checkInDate} to {confirmedBooking.hold.expectedCheckOutDate}
                    </strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                    <span style={{ color: "var(--text-muted)" }}>{language === "AM" ? "የተከፈለ ጠቅላላ ሂሳብ:" : "Total Settled:"}</span>
                    <strong style={{ color: "var(--success)", fontSize: 16 }}>
                      {confirmedBooking.hold.totalPriceETB.toLocaleString()} ETB ({language === "AM" ? "ተከፍሏል" : "Paid"})
                    </strong>
                  </div>
                </div>

                <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 22, lineHeight: 1.45 }}>
                  {language === "AM"
                    ? "ወደ ሆቴሉ ሲደርሱ ይህን የማረጋገጫ ኮድ እና የፋይዳ ዲጂታል መታወቂያዎን ለሪሴፕሽኑ ያሳዩ።"
                    : "An SMS confirmation has been dispatched to your phone. Present this confirmation code and your Fayda ID upon check-in at reception."}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setConfirmedBooking(null);
                    setSelectedRoom(null);
                    setShowHoldModal(false);
                  }}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: "var(--radius-md)",
                    border: "none",
                    background: "var(--accent)",
                    color: "#041203",
                    fontSize: 14,
                    fontWeight: 800,
                    cursor: "pointer",
                    boxShadow: "var(--shadow-accent)",
                  }}
                >
                  {language === "AM" ? "ተጠናቋል • ወደ ክፍሎች ተመለስ" : "Done • Return to Rooms"}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
