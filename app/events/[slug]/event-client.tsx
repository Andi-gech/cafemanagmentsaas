"use client";

import { useState, useEffect } from "react";
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Ticket,
  Share2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Phone,
  User,
  ExternalLink,
  ChevronRight,
  UtensilsCrossed,
  Copy,
  Check,
  QrCode,
  Music,
  Coffee,
  PartyPopper,
  Wine,
} from "lucide-react";
import Link from "next/link";

interface EventClientProps {
  initialEvent: {
    id: string;
    organizationId: string;
    organizationSlug: string;
    title: string;
    titleAm?: string;
    slug: string;
    description: string;
    descriptionAm?: string;
    posterUrl: string;
    category: string;
    startDate: string;
    endDate?: string;
    location: string;
    capacity?: number;
    currentRsvpCount: number;
    priceETB?: number;
    isCoverChargePaidAtDoor?: boolean;
    dressCode?: string;
    status: string;
  };
  restaurantName: string;
  initialSpotsRemaining?: number;
}

export default function EventClientView({
  initialEvent,
  restaurantName,
  initialSpotsRemaining,
}: EventClientProps) {
  const [event, setEvent] = useState(initialEvent);
  const [spotsRemaining, setSpotsRemaining] = useState<number | undefined>(initialSpotsRemaining);

  // RSVP Form State
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [partySize, setPartySize] = useState(1);
  const [specialNotes, setSpecialNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Digital Ticket Pass Modal
  const [confirmedRsvp, setConfirmedRsvp] = useState<any | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Countdown timer state
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const targetTime = new Date(event.startDate).getTime();

    const updateTimer = () => {
      const now = Date.now();
      const diff = Math.max(0, targetTime - now);
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / 1000 / 60) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [event.startDate]);

  const startDateObj = new Date(event.startDate);
  const formattedDate = startDateObj.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const formattedTime = startDateObj.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  // Handle RSVP submission
  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      if (!guestName.trim() || !guestPhone.trim()) {
        throw new Error("Please enter your name and phone number.");
      }

      const res = await fetch(`/api/public/${event.organizationSlug}/events/${event.slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          guestEmail: guestEmail.trim() || undefined,
          partySize: Number(partySize) || 1,
          specialNotes: specialNotes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit RSVP");
      }

      setConfirmedRsvp(data.rsvp);
      if (spotsRemaining !== undefined) {
        setSpotsRemaining(Math.max(0, spotsRemaining - partySize));
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Something went wrong. Please check your connection.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Google Calendar URL Generator
  const getGoogleCalendarUrl = () => {
    const startIso = new Date(event.startDate).toISOString().replace(/-|:|\.\d+/g, "");
    const endIso = event.endDate
      ? new Date(event.endDate).toISOString().replace(/-|:|\.\d+/g, "")
      : new Date(new Date(event.startDate).getTime() + 3 * 60 * 60 * 1000).toISOString().replace(/-|:|\.\d+/g, "");

    const url = new URL("https://calendar.google.com/calendar/render");
    url.searchParams.set("action", "TEMPLATE");
    url.searchParams.set("text", `${event.title} at ${restaurantName}`);
    url.searchParams.set("dates", `${startIso}/${endIso}`);
    url.searchParams.set("details", `${event.description}\n\nRSVP Pass: ${confirmedRsvp?.confirmationCode || ""}`);
    url.searchParams.set("location", `${event.location}, ${restaurantName}`);
    return url.toString();
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #070a12 0%, #0c1220 50%, #060911 100%)",
        color: "#f3f4f6",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        paddingBottom: 60,
      }}
    >
      {/* Top Brand Navigation Header */}
      <header
        style={{
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          background: "rgba(7, 10, 18, 0.8)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 50,
        }}
      >
        <div
          style={{
            maxWidth: 1080,
            margin: "0 auto",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Link
            href={`/menu/${event.organizationSlug}`}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              textDecoration: "none",
              color: "#ffffff",
              fontSize: 14,
              fontWeight: 800,
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: "8px",
                background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#ffffff",
              }}
            >
              <UtensilsCrossed size={14} />
            </div>
            <span>{restaurantName}</span>
          </Link>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              onClick={handleCopyLink}
              style={{
                background: "rgba(255, 255, 255, 0.06)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                borderRadius: "20px",
                padding: "6px 12px",
                color: "#d1d5db",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              {copiedLink ? <Check size={12} style={{ color: "#34d399" }} /> : <Share2 size={12} />}
              <span>{copiedLink ? "Link Copied!" : "Share Event"}</span>
            </button>

            <Link
              href={`/menu/${event.organizationSlug}`}
              style={{
                background: "rgba(59, 130, 246, 0.15)",
                border: "1px solid rgba(59, 130, 246, 0.3)",
                borderRadius: "20px",
                padding: "6px 12px",
                color: "#93c5fd",
                fontSize: 12,
                fontWeight: 700,
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <span>Digital Menu</span>
              <ChevronRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main style={{ maxWidth: 1080, margin: "0 auto", padding: "24px 20px 0" }}>
        {/* Hero Grid: Left Poster Artwork + Right Details & RSVP */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: 28,
            alignItems: "start",
          }}
        >
          {/* Left Column: Event Poster Artwork */}
          <div>
            <div
              style={{
                position: "relative",
                borderRadius: "20px",
                overflow: "hidden",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px rgba(245, 158, 11, 0.15)",
                aspectRatio: "4 / 5",
                background: "#111827",
              }}
            >
              {/* Event Poster Image */}
              <img
                src={event.posterUrl}
                alt={event.title}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />

              {/* Gradient Overlay */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "linear-gradient(180deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.4) 60%, rgba(10,14,24,0.95) 100%)",
                }}
              />

              {/* Top Category Badge */}
              <div
                style={{
                  position: "absolute",
                  top: 16,
                  left: 16,
                  background: "rgba(0, 0, 0, 0.65)",
                  backdropFilter: "blur(10px)",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  borderRadius: "20px",
                  padding: "4px 12px",
                  fontSize: 11.5,
                  fontWeight: 800,
                  color: "#fbbf24",
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                <Sparkles size={12} />
                <span>{event.category.replace(/_/g, " ")}</span>
              </div>

              {/* Poster Bottom Info */}
              <div style={{ position: "absolute", bottom: 20, left: 20, right: 20 }}>
                <div style={{ fontSize: 13, color: "#fcd34d", fontWeight: 700, marginBottom: 4 }}>
                  {restaurantName} PRESENTS
                </div>
                <h1
                  style={{
                    margin: 0,
                    fontSize: 24,
                    fontWeight: 900,
                    color: "#ffffff",
                    letterSpacing: "-0.02em",
                    lineHeight: 1.25,
                  }}
                >
                  {event.title}
                </h1>
                {event.titleAm && (
                  <div style={{ fontSize: 16, color: "#e5e7eb", marginTop: 4, fontWeight: 700 }}>
                    {event.titleAm}
                  </div>
                )}
              </div>
            </div>

            {/* Countdown Clock */}
            <div
              style={{
                marginTop: 18,
                background: "rgba(255, 255, 255, 0.03)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: "16px",
                padding: "16px",
                display: "flex",
                justifyContent: "space-around",
                textAlign: "center",
              }}
            >
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "#fbbf24" }}>{timeLeft.days}</div>
                <div style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase" }}>Days</div>
              </div>
              <div style={{ color: "rgba(255,255,255,0.2)", fontSize: 20, alignSelf: "center" }}>:</div>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "#fbbf24" }}>{timeLeft.hours}</div>
                <div style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase" }}>Hours</div>
              </div>
              <div style={{ color: "rgba(255,255,255,0.2)", fontSize: 20, alignSelf: "center" }}>:</div>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "#fbbf24" }}>{timeLeft.minutes}</div>
                <div style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase" }}>Mins</div>
              </div>
              <div style={{ color: "rgba(255,255,255,0.2)", fontSize: 20, alignSelf: "center" }}>:</div>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: "#fbbf24" }}>{timeLeft.seconds}</div>
                <div style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase" }}>Secs</div>
              </div>
            </div>
          </div>

          {/* Right Column: Key Details + RSVP Booking Form */}
          <div>
            {/* Key Information Badges */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.09)",
                borderRadius: "18px",
                padding: "20px",
                marginBottom: 20,
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
                {/* Date & Time */}
                <div style={{ display: "flex", gap: 10 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: "10px",
                      background: "rgba(245, 158, 11, 0.15)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#fbbf24",
                      flexShrink: 0,
                    }}
                  >
                    <Calendar size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase", fontWeight: 700 }}>
                      Date & Schedule
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#ffffff", marginTop: 2 }}>
                      {formattedDate}
                    </div>
                    <div style={{ fontSize: 12, color: "#fbbf24" }}>{formattedTime} (EAT)</div>
                  </div>
                </div>

                {/* Location */}
                <div style={{ display: "flex", gap: 10 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: "10px",
                      background: "rgba(59, 130, 246, 0.15)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#93c5fd",
                      flexShrink: 0,
                    }}
                  >
                    <MapPin size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase", fontWeight: 700 }}>
                      Venue Area
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#ffffff", marginTop: 2 }}>
                      {event.location}
                    </div>
                    <div style={{ fontSize: 12, color: "#93c5fd" }}>{restaurantName}</div>
                  </div>
                </div>
              </div>

              {/* Second Row: Pricing + Dress Code */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 10,
                  paddingTop: 14,
                  borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                }}
              >
                <div
                  style={{
                    padding: "6px 12px",
                    borderRadius: "10px",
                    background: "rgba(16, 185, 129, 0.12)",
                    border: "1px solid rgba(16, 185, 129, 0.25)",
                    color: "#34d399",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {event.priceETB && event.priceETB > 0
                    ? `Cover: ${event.priceETB} ETB ${event.isCoverChargePaidAtDoor ? "(Pay at Door)" : ""}`
                    : "Free Admission (RSVP Required)"}
                </div>

                {event.dressCode && (
                  <div
                    style={{
                      padding: "6px 12px",
                      borderRadius: "10px",
                      background: "rgba(255, 255, 255, 0.06)",
                      border: "1px solid rgba(255, 255, 255, 0.12)",
                      color: "#e5e7eb",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    Dress Code: {event.dressCode}
                  </div>
                )}

                {event.capacity && (
                  <div
                    style={{
                      padding: "6px 12px",
                      borderRadius: "10px",
                      background: "rgba(245, 158, 11, 0.12)",
                      border: "1px solid rgba(245, 158, 11, 0.3)",
                      color: "#fbbf24",
                      fontSize: 12,
                      fontWeight: 700,
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <Users size={13} />
                    <span>
                      {spotsRemaining !== undefined && spotsRemaining > 0
                        ? `${spotsRemaining} Spots Available`
                        : "Sold Out"}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Description Section */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.03)",
                border: "1px solid rgba(255, 255, 255, 0.07)",
                borderRadius: "18px",
                padding: "20px",
                marginBottom: 20,
              }}
            >
              <h3 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 700, color: "#ffffff" }}>
                About This Experience
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "#d1d5db", lineHeight: 1.6 }}>
                {event.description}
              </p>
              {event.descriptionAm && (
                <p style={{ margin: "10px 0 0", fontSize: 13.5, color: "#9ca3af", lineHeight: 1.6 }}>
                  {event.descriptionAm}
                </p>
              )}
            </div>

            {/* RSVP Form Card */}
            <div
              style={{
                background: "linear-gradient(180deg, #111827 0%, #0c1222 100%)",
                border: "1px solid rgba(245, 158, 11, 0.3)",
                borderRadius: "20px",
                padding: "22px 24px",
                boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ffffff",
                  }}
                >
                  <Ticket size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "#ffffff" }}>
                    Reserve Your Spot (RSVP)
                  </h3>
                  <div style={{ fontSize: 12, color: "#9ca3af" }}>
                    Instant digital door pass with check-in QR code
                  </div>
                </div>
              </div>

              {errorMessage && (
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: "10px",
                    background: "rgba(239, 68, 68, 0.12)",
                    border: "1px solid rgba(239, 68, 68, 0.3)",
                    color: "#fca5a5",
                    fontSize: 12.5,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 16,
                  }}
                >
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleRsvpSubmit}>
                {/* Full Name */}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Full Name *
                  </label>
                  <div style={{ position: "relative" }}>
                    <User size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#6b7280" }} />
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g. Dawit Haile"
                      style={{
                        width: "100%",
                        padding: "11px 14px 11px 36px",
                        background: "rgba(255, 255, 255, 0.04)",
                        border: "1px solid rgba(255, 255, 255, 0.12)",
                        borderRadius: "10px",
                        color: "#ffffff",
                        fontSize: 13.5,
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                {/* Phone Number */}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Phone Number (for SMS & confirmation) *
                  </label>
                  <div style={{ position: "relative" }}>
                    <Phone size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#6b7280" }} />
                    <input
                      type="tel"
                      required
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="e.g. 0911234567"
                      style={{
                        width: "100%",
                        padding: "11px 14px 11px 36px",
                        background: "rgba(255, 255, 255, 0.04)",
                        border: "1px solid rgba(255, 255, 255, 0.12)",
                        borderRadius: "10px",
                        color: "#ffffff",
                        fontSize: 13.5,
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                {/* Party Size */}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Number of Guests (Party Size) *
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setPartySize(num)}
                        style={{
                          flex: 1,
                          padding: "10px 0",
                          borderRadius: "10px",
                          border: partySize === num
                            ? "1px solid #f59e0b"
                            : "1px solid rgba(255, 255, 255, 0.1)",
                          background: partySize === num ? "rgba(245, 158, 11, 0.2)" : "rgba(255, 255, 255, 0.04)",
                          color: partySize === num ? "#fbbf24" : "#d1d5db",
                          fontSize: 13.5,
                          fontWeight: 700,
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                        }}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Special Notes (Optional) */}
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Special Seating / Requests (Optional)
                  </label>
                  <input
                    type="text"
                    value={specialNotes}
                    onChange={(e) => setSpecialNotes(e.target.value)}
                    placeholder="e.g. Patio table near stage, birthday celebration..."
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.12)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 13,
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting || (spotsRemaining !== undefined && spotsRemaining <= 0)}
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: "12px",
                    background: isSubmitting
                      ? "rgba(245, 158, 11, 0.5)"
                      : (spotsRemaining !== undefined && spotsRemaining <= 0)
                      ? "rgba(255, 255, 255, 0.1)"
                      : "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                    border: "none",
                    color: "#ffffff",
                    fontSize: 14.5,
                    fontWeight: 800,
                    cursor: (isSubmitting || (spotsRemaining !== undefined && spotsRemaining <= 0)) ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    boxShadow: "0 4px 18px rgba(245, 158, 11, 0.35)",
                    transition: "all 0.15s ease",
                  }}
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw size={16} className="spin-animation" />
                      <span>Confirming Your Pass...</span>
                    </>
                  ) : (
                    <>
                      <Ticket size={16} />
                      <span>
                        {spotsRemaining !== undefined && spotsRemaining <= 0
                          ? "Event Sold Out"
                          : `Confirm RSVP (${partySize} Guest${partySize > 1 ? "s" : ""})`}
                      </span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>

      {/* Digital RSVP Confirmation Pass Modal */}
      {confirmedRsvp && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(3, 7, 18, 0.85)",
            backdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 420,
              background: "linear-gradient(180deg, #111827 0%, #090d16 100%)",
              border: "1px solid rgba(245, 158, 11, 0.4)",
              borderRadius: "22px",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 40px rgba(245, 158, 11, 0.2)",
              padding: "24px",
              textAlign: "center",
              position: "relative",
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: "50%",
                background: "rgba(16, 185, 129, 0.2)",
                border: "1px solid rgba(16, 185, 129, 0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 12px",
                color: "#34d399",
              }}
            >
              <CheckCircle2 size={30} />
            </div>

            <div
              style={{
                display: "inline-block",
                padding: "3px 10px",
                borderRadius: "20px",
                background: "rgba(245, 158, 11, 0.15)",
                border: "1px solid rgba(245, 158, 11, 0.3)",
                color: "#fbbf24",
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              CONFIRMED DOOR PASS
            </div>

            <h3 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 800, color: "#ffffff" }}>
              You&apos;re on the Guest List!
            </h3>
            <div style={{ fontSize: 12.5, color: "#9ca3af", marginBottom: 16 }}>
              {event.title} • {restaurantName}
            </div>

            {/* Check-In QR Code */}
            <div
              style={{
                background: "#ffffff",
                padding: "12px",
                borderRadius: "16px",
                display: "inline-block",
                marginBottom: 16,
                boxShadow: "0 10px 25px rgba(0,0,0,0.4)",
              }}
            >
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                  confirmedRsvp.confirmationCode
                )}`}
                alt="Door Pass QR Code"
                style={{ width: 150, height: 150, display: "block" }}
              />
            </div>

            {/* Confirmation Code Banner */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.05)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                borderRadius: "12px",
                padding: "10px 14px",
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase", fontWeight: 700 }}>
                Door Confirmation Code
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, color: "#fbbf24", letterSpacing: "0.1em", marginTop: 2 }}>
                {confirmedRsvp.confirmationCode}
              </div>
              <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 4 }}>
                {confirmedRsvp.guestName} • Party of {confirmedRsvp.partySize}
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <a
                href={getGoogleCalendarUrl()}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  width: "100%",
                  padding: "11px",
                  borderRadius: "10px",
                  background: "#2563eb",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  boxSizing: "border-box",
                }}
              >
                <Calendar size={14} />
                <span>Add to Google Calendar</span>
              </a>

              <button
                type="button"
                onClick={() => setConfirmedRsvp(null)}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "10px",
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Close & View Event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
