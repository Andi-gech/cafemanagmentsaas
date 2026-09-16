"use client";

import { useState, useEffect } from "react";
import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Ticket,
  Plus,
  Share2,
  CheckCircle2,
  AlertCircle,
  QrCode,
  Sparkles,
  RefreshCw,
  Search,
  ExternalLink,
  Copy,
  Check,
  Printer,
  X,
  Trash2,
  Edit3,
  UserCheck,
  DollarSign,
  Tag,
  Music,
  Coffee,
  PartyPopper,
  Wine,
} from "lucide-react";
import { EVENT_POSTER_PRESETS, EventItem, EventRsvp } from "@/lib/features/event-types";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";

export default function ScopedEventsManagerPage() {
  const tenant = useTenant();
  const { locale, t } = useLanguage();
  const org = tenant?.org;
  const orgSlug = org?.slug || "";
  const orgId = org?.id || "";

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [selectedFlyerEvent, setSelectedFlyerEvent] = useState<EventItem | null>(null);
  const [attendeeDrawerEvent, setAttendeeDrawerEvent] = useState<EventItem | null>(null);
  const [attendees, setAttendees] = useState<EventRsvp[]>([]);
  const [loadingAttendees, setLoadingAttendees] = useState(false);
  const [attendeeSearch, setAttendeeSearch] = useState("");

  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState("");
  const [formTitleAm, setFormTitleAm] = useState("");
  const [formCategory, setFormCategory] = useState<EventItem["category"]>("LIVE_MUSIC");
  const [formPosterUrl, setFormPosterUrl] = useState(EVENT_POSTER_PRESETS[0].posterUrl);
  const [formStartDate, setFormStartDate] = useState("");
  const [formEndDate, setFormEndDate] = useState("");
  const [formLocation, setFormLocation] = useState("Main Dining Hall & Garden Patio");
  const [formCapacity, setFormCapacity] = useState<number | "">("");
  const [formPriceETB, setFormPriceETB] = useState<number | "">("");
  const [formIsCoverPaidAtDoor, setFormIsCoverPaidAtDoor] = useState(true);
  const [formDressCode, setFormDressCode] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formDescriptionAm, setFormDescriptionAm] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Fetch all events for organization
  const fetchEvents = async () => {
    if (!orgId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/organization/events?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
      } else {
        throw new Error("Failed to load events");
      }
    } catch (err: any) {
      setError(err.message || "Failed to load events");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orgId) {
      fetchEvents();
    }
  }, [orgId]);

  // Open Create Modal
  const openCreateModal = () => {
    setEditingEvent(null);
    setFormTitle("");
    setFormTitleAm("");
    setFormCategory("LIVE_MUSIC");
    setFormPosterUrl(EVENT_POSTER_PRESETS[0].posterUrl);
    
    // Default start date to this coming Saturday 7:00 PM
    const nextSat = new Date();
    nextSat.setDate(nextSat.getDate() + ((6 - nextSat.getDay() + 7) % 7 || 7));
    nextSat.setHours(19, 0, 0, 0);
    const tzOffset = nextSat.getTimezoneOffset() * 60000;
    const localIso = new Date(nextSat.getTime() - tzOffset).toISOString().slice(0, 16);
    setFormStartDate(localIso);
    setFormEndDate("");

    setFormLocation("Main Dining Hall & Garden Patio");
    setFormCapacity(60);
    setFormPriceETB("");
    setFormIsCoverPaidAtDoor(true);
    setFormDressCode(EVENT_POSTER_PRESETS[0].suggestedDress);
    setFormDescription(EVENT_POSTER_PRESETS[0].suggestedDescEn);
    setFormDescriptionAm(EVENT_POSTER_PRESETS[0].suggestedDescAm);
    setFormError("");
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (ev: EventItem) => {
    setEditingEvent(ev);
    setFormTitle(ev.title);
    setFormTitleAm(ev.titleAm || "");
    setFormCategory(ev.category);
    setFormPosterUrl(ev.posterUrl);

    const start = new Date(ev.startDate);
    const startIso = new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setFormStartDate(startIso);

    if (ev.endDate) {
      const end = new Date(ev.endDate);
      const endIso = new Date(end.getTime() - end.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      setFormEndDate(endIso);
    } else {
      setFormEndDate("");
    }

    setFormLocation(ev.location);
    setFormCapacity(ev.capacity || "");
    setFormPriceETB(ev.priceETB || "");
    setFormIsCoverPaidAtDoor(Boolean(ev.isCoverChargePaidAtDoor));
    setFormDressCode(ev.dressCode || "");
    setFormDescription(ev.description);
    setFormDescriptionAm(ev.descriptionAm || "");
    setFormError("");
    setShowCreateModal(true);
  };

  // Handle Preset Selection
  const applyPreset = (preset: typeof EVENT_POSTER_PRESETS[0]) => {
    setFormCategory(preset.category);
    setFormPosterUrl(preset.posterUrl);
    setFormDressCode(preset.suggestedDress);
    if (!formTitle) setFormTitle(preset.nameEn);
    if (!formTitleAm) setFormTitleAm(preset.nameAm);
    if (!formDescription) setFormDescription(preset.suggestedDescEn);
    if (!formDescriptionAm) setFormDescriptionAm(preset.suggestedDescAm);
  };

  // Save Event (Create or Update)
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setIsSaving(true);

    try {
      if (!formTitle.trim() || !formStartDate || !formLocation.trim()) {
        throw new Error("Title, date/time, and venue location are required.");
      }

      const payload = {
        organizationId: orgId,
        organizationSlug: orgSlug,
        title: formTitle.trim(),
        titleAm: formTitleAm.trim() || undefined,
        category: formCategory,
        posterUrl: formPosterUrl.trim(),
        startDate: formStartDate,
        endDate: formEndDate || undefined,
        location: formLocation.trim(),
        capacity: formCapacity ? Number(formCapacity) : undefined,
        priceETB: formPriceETB ? Number(formPriceETB) : 0,
        isCoverChargePaidAtDoor: formIsCoverPaidAtDoor,
        dressCode: formDressCode.trim() || undefined,
        description: formDescription.trim(),
        descriptionAm: formDescriptionAm.trim() || undefined,
      };

      let res: Response;
      if (editingEvent) {
        res = await fetch(`/api/organization/events/${editingEvent.id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch(`/api/organization/events`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-organization-id": orgId,
          },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save event");
      }

      setShowCreateModal(false);
      fetchEvents();
    } catch (err: any) {
      setFormError(err.message || "Failed to save event");
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Event
  const handleDeleteEvent = async (id: string) => {
    if (!confirm("Are you sure you want to cancel and remove this event?")) return;
    try {
      const res = await fetch(`/api/organization/events/${id}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "DELETE",
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        fetchEvents();
      }
    } catch (err) {
      console.error("Failed to delete event:", err);
    }
  };

  // Open Attendees Drawer
  const openAttendeeDrawer = async (ev: EventItem) => {
    setAttendeeDrawerEvent(ev);
    setLoadingAttendees(true);
    setAttendeeSearch("");
    try {
      const res = await fetch(`/api/organization/events/${ev.id}/rsvps?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        setAttendees(data.attendees || []);
      }
    } catch (err) {
      console.error("Failed to load attendees:", err);
    } finally {
      setLoadingAttendees(false);
    }
  };

  // Toggle Guest Check-in Status
  const handleCheckInGuest = async (rsvpId: string, currentStatus: string) => {
    if (!attendeeDrawerEvent) return;
    const newStatus = currentStatus === "CHECKED_IN" ? "CONFIRMED" : "CHECKED_IN";
    try {
      const res = await fetch(`/api/organization/events/${attendeeDrawerEvent.id}/rsvps`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          rsvpId,
          status: newStatus,
          organizationId: orgId,
        }),
      });
      if (res.ok) {
        setAttendees((prev) =>
          prev.map((a) => (a.id === rsvpId ? { ...a, status: newStatus } : a))
        );
      }
    } catch (err) {
      console.error("Failed to update check-in:", err);
    }
  };

  // Copy shareable link
  const copyEventLink = (eventSlug: string) => {
    const url = `${window.location.origin}/events/${eventSlug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(eventSlug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const filteredAttendees = attendees.filter((a) => {
    const q = attendeeSearch.toLowerCase();
    return (
      a.guestName.toLowerCase().includes(q) ||
      a.guestPhone.includes(q) ||
      a.confirmationCode.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <Header
        title={locale === "am" ? "የዝግጅቶች እና RSVP አስተዳደር" : "Events & RSVP Management"}
        subtitle={org?.name || "Workspace Events Studio"}
      />

      <div className="page-content" style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 20px" }}>
        {/* Top Actions & Overview Banner */}
        <div
          style={{
            background: "linear-gradient(135deg, rgba(245, 158, 11, 0.1) 0%, rgba(217, 119, 6, 0.03) 100%)",
            border: "1px solid rgba(245, 158, 11, 0.25)",
            borderRadius: "18px",
            padding: "20px 24px",
            marginBottom: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <Sparkles size={18} style={{ color: "#fbbf24" }} />
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#ffffff" }}>
                {locale === "am" ? "የካፌው ልዩ ዝግጅቶች እና RSVP" : "Host Memorable Café Events & Dinners"}
              </h2>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "#9ca3af", maxWidth: 620, lineHeight: 1.5 }}>
              {locale === "am"
                ? "የሙዚቃ፣ የቡና ሥነ-ሥርዓት፣ የባህል ድግስ እና የቅምሻ ምሽቶችን ይፍጠሩ፤ የማስታወቂያ ፖስተር እና የQR ኮድ በማውጣት እንግዶችን ይቀበሉ።"
                : "Create live music nights, coffee ceremonies, holiday feasts, and wine pairings. Share digital RSVP links and print flyers with door check-in QR codes."}
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            style={{
              padding: "11px 18px",
              borderRadius: "12px",
              background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
              border: "none",
              color: "#ffffff",
              fontSize: 13.5,
              fontWeight: 800,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              boxShadow: "0 4px 16px rgba(245, 158, 11, 0.35)",
            }}
          >
            <Plus size={16} />
            <span>{locale === "am" ? "+ አዲስ ዝግጅት ይፍጠሩ" : "+ Create New Event"}</span>
          </button>
        </div>

        {/* Events Grid */}
        {loading ? (
          <div style={{ padding: "60px 0", textAlign: "center", color: "#9ca3af" }}>
            <RefreshCw size={24} className="spin-animation" style={{ margin: "0 auto 12px" }} />
            <div>Loading events and RSVPs...</div>
          </div>
        ) : events.length === 0 ? (
          <div
            style={{
              background: "rgba(255, 255, 255, 0.02)",
              border: "1px dashed rgba(255, 255, 255, 0.1)",
              borderRadius: "18px",
              padding: "50px 24px",
              textAlign: "center",
            }}
          >
            <Calendar size={36} style={{ color: "#fbbf24", margin: "0 auto 12px" }} />
            <h3 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 800, color: "#ffffff" }}>
              No Events Published Yet
            </h3>
            <p style={{ margin: "0 0 20px", fontSize: 13.5, color: "#9ca3af", maxWidth: 450, marginInline: "auto" }}>
              Launch your first Ethio-Jazz night, coffee ceremony, or cultural dinner party. Guests will be able to RSVP online.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              style={{
                padding: "10px 18px",
                borderRadius: "10px",
                background: "#f59e0b",
                border: "none",
                color: "#ffffff",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              + Create First Event
            </button>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
              gap: 20,
            }}
          >
            {events.map((ev) => {
              const startDate = new Date(ev.startDate);
              const dateStr = startDate.toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              });
              const timeStr = startDate.toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
                hour12: true,
              });
              const percentCapacity = ev.capacity
                ? Math.min(100, Math.round(((ev.currentRsvpCount || 0) / ev.capacity) * 100))
                : 0;

              return (
                <div
                  key={ev.id}
                  style={{
                    background: "linear-gradient(180deg, #111827 0%, #0c1222 100%)",
                    border: "1px solid rgba(255, 255, 255, 0.09)",
                    borderRadius: "18px",
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.4)",
                  }}
                >
                  {/* Poster Header */}
                  <div style={{ position: "relative", height: 180, background: "#1f2937" }}>
                    <img
                      src={ev.posterUrl}
                      alt={ev.title}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: "linear-gradient(180deg, rgba(0,0,0,0.2) 0%, rgba(12,18,34,0.95) 100%)",
                      }}
                    />

                    {/* Category Pill */}
                    <div
                      style={{
                        position: "absolute",
                        top: 12,
                        left: 12,
                        padding: "3px 10px",
                        borderRadius: "20px",
                        background: "rgba(0, 0, 0, 0.65)",
                        backdropFilter: "blur(8px)",
                        border: "1px solid rgba(255, 255, 255, 0.2)",
                        color: "#fbbf24",
                        fontSize: 10.5,
                        fontWeight: 800,
                        textTransform: "uppercase",
                      }}
                    >
                      {ev.category.replace(/_/g, " ")}
                    </div>

                    {/* Status Pill */}
                    <div
                      style={{
                        position: "absolute",
                        top: 12,
                        right: 12,
                        padding: "3px 8px",
                        borderRadius: "8px",
                        background: ev.status === "PUBLISHED" ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)",
                        color: ev.status === "PUBLISHED" ? "#34d399" : "#fca5a5",
                        border: `1px solid ${ev.status === "PUBLISHED" ? "rgba(16, 185, 129, 0.4)" : "rgba(239, 68, 68, 0.4)"}`,
                        fontSize: 10.5,
                        fontWeight: 700,
                      }}
                    >
                      {ev.status}
                    </div>

                    {/* Title over bottom of poster */}
                    <div style={{ position: "absolute", bottom: 12, left: 16, right: 16 }}>
                      <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "#ffffff" }}>
                        {ev.title}
                      </h3>
                      {ev.titleAm && (
                        <div style={{ fontSize: 13, color: "#cbd5e1", fontWeight: 600 }}>{ev.titleAm}</div>
                      )}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
                    {/* Date & Location Chips */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 12 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 5, color: "#fbbf24" }}>
                        <Calendar size={13} />
                        <span style={{ fontWeight: 700 }}>{dateStr} • {timeStr}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 4, color: "#9ca3af" }}>
                        <MapPin size={13} />
                        <span>{ev.location}</span>
                      </div>
                    </div>

                    {/* Capacity & RSVP Counter */}
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 5 }}>
                        <span style={{ color: "#9ca3af" }}>
                          RSVPs Confirmed: <strong style={{ color: "#ffffff" }}>{ev.currentRsvpCount || 0}</strong>
                          {ev.capacity ? ` / ${ev.capacity}` : " (Unlimited)"}
                        </span>
                        {ev.capacity && (
                          <span style={{ color: percentCapacity >= 90 ? "#f87171" : "#fbbf24", fontWeight: 700 }}>
                            {percentCapacity}% Full
                          </span>
                        )}
                      </div>
                      {ev.capacity && (
                        <div
                          style={{
                            height: 6,
                            borderRadius: 3,
                            background: "rgba(255, 255, 255, 0.08)",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${percentCapacity}%`,
                              height: "100%",
                              background: percentCapacity >= 90 ? "#ef4444" : "#f59e0b",
                              borderRadius: 3,
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Price & Dress code */}
                    <div style={{ display: "flex", gap: 8, fontSize: 11.5 }}>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: "6px",
                          background: "rgba(16, 185, 129, 0.12)",
                          color: "#34d399",
                          fontWeight: 700,
                        }}
                      >
                        {ev.priceETB && ev.priceETB > 0 ? `${ev.priceETB} ETB Cover` : "Free RSVP"}
                      </span>
                      {ev.dressCode && (
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: "6px",
                            background: "rgba(255, 255, 255, 0.06)",
                            color: "#cbd5e1",
                          }}
                        >
                          {ev.dressCode}
                        </span>
                      )}
                    </div>

                    {/* Action Bar */}
                    <div
                      style={{
                        marginTop: "auto",
                        paddingTop: 12,
                        borderTop: "1px solid rgba(255, 255, 255, 0.07)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      {/* Left: Share Link & Flyer */}
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => copyEventLink(ev.slug)}
                          style={{
                            padding: "6px 10px",
                            borderRadius: "8px",
                            background: "rgba(255, 255, 255, 0.06)",
                            border: "1px solid rgba(255, 255, 255, 0.12)",
                            color: "#d1d5db",
                            fontSize: 11.5,
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                          title="Copy Shareable Public RSVP Link"
                        >
                          {copiedSlug === ev.slug ? <Check size={12} style={{ color: "#34d399" }} /> : <Copy size={12} />}
                          <span>{copiedSlug === ev.slug ? "Copied" : "Link"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedFlyerEvent(ev)}
                          style={{
                            padding: "6px 10px",
                            borderRadius: "8px",
                            background: "rgba(59, 130, 246, 0.12)",
                            border: "1px solid rgba(59, 130, 246, 0.25)",
                            color: "#93c5fd",
                            fontSize: 11.5,
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                          title="View & Print Event Poster Flyer with QR Code"
                        >
                          <QrCode size={12} />
                          <span>Flyer</span>
                        </button>

                        <a
                          href={`/events/${ev.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            padding: "6px 8px",
                            borderRadius: "8px",
                            background: "rgba(255, 255, 255, 0.06)",
                            color: "#9ca3af",
                            display: "flex",
                            alignItems: "center",
                          }}
                          title="Open Public Event Page"
                        >
                          <ExternalLink size={12} />
                        </a>
                      </div>

                      {/* Right: Attendees & Edit */}
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => openAttendeeDrawer(ev)}
                          style={{
                            padding: "6px 10px",
                            borderRadius: "8px",
                            background: "rgba(245, 158, 11, 0.15)",
                            border: "1px solid rgba(245, 158, 11, 0.3)",
                            color: "#fbbf24",
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <UserCheck size={12} />
                          <span>Guest List</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          style={{
                            padding: "6px 8px",
                            borderRadius: "8px",
                            background: "rgba(255, 255, 255, 0.06)",
                            border: "1px solid rgba(255, 255, 255, 0.1)",
                            color: "#d1d5db",
                            cursor: "pointer",
                          }}
                          title="Edit Event"
                        >
                          <Edit3 size={12} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev.id)}
                          style={{
                            padding: "6px 8px",
                            borderRadius: "8px",
                            background: "rgba(239, 68, 68, 0.1)",
                            border: "1px solid rgba(239, 68, 68, 0.25)",
                            color: "#fca5a5",
                            cursor: "pointer",
                          }}
                          title="Delete Event"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Create or Edit Event */}
      {showCreateModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(3, 7, 18, 0.8)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 640,
              maxHeight: "90vh",
              background: "linear-gradient(180deg, #111827 0%, #0b0f19 100%)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              borderRadius: "20px",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.8)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: "16px 20px",
                borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "#ffffff" }}>
                {editingEvent ? "Edit Event & RSVP Poster" : "Create New Event & RSVP Poster"}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#9ca3af",
                  cursor: "pointer",
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Form */}
            <form onSubmit={handleSaveEvent} style={{ flex: 1, overflowY: "auto", padding: "20px" }}>
              {formError && (
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: "10px",
                    background: "rgba(239, 68, 68, 0.12)",
                    border: "1px solid rgba(239, 68, 68, 0.3)",
                    color: "#fca5a5",
                    fontSize: 12.5,
                    marginBottom: 16,
                  }}
                >
                  {formError}
                </div>
              )}

              {/* Poster Presets Picker */}
              <div style={{ marginBottom: 18 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#fbbf24", marginBottom: 8, textTransform: "uppercase" }}>
                  Choose Ethiopian Event Poster Theme or Preset:
                </label>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
                    gap: 8,
                  }}
                >
                  {EVENT_POSTER_PRESETS.map((p) => {
                    const isSelected = formPosterUrl === p.posterUrl;
                    return (
                      <div
                        key={p.id}
                        onClick={() => applyPreset(p)}
                        style={{
                          borderRadius: "10px",
                          overflow: "hidden",
                          border: isSelected ? "2px solid #f59e0b" : "1px solid rgba(255, 255, 255, 0.1)",
                          cursor: "pointer",
                          background: "#1f2937",
                          position: "relative",
                          aspectRatio: "16 / 10",
                        }}
                      >
                        <img
                          src={p.posterUrl}
                          alt={p.nameEn}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            background: "linear-gradient(180deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.85) 100%)",
                            display: "flex",
                            alignItems: "flex-end",
                            padding: "6px",
                          }}
                        >
                          <div style={{ fontSize: 10, fontWeight: 700, color: "#ffffff", lineHeight: 1.2 }}>
                            {p.nameEn}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Poster Image URL Input */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                  Poster Image URL (Unsplash or direct image link)
                </label>
                <input
                  type="url"
                  value={formPosterUrl}
                  onChange={(e) => setFormPosterUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    background: "rgba(255, 255, 255, 0.04)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    borderRadius: "10px",
                    color: "#ffffff",
                    fontSize: 13,
                    boxSizing: "border-box",
                  }}
                />
              </div>

              {/* Titles: English & Amharic */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Event Title (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Addis Live Ethio-Jazz Night"
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 13,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    የዝግጅቱ ርዕስ (አማርኛ)
                  </label>
                  <input
                    type="text"
                    value={formTitleAm}
                    onChange={(e) => setFormTitleAm(e.target.value)}
                    placeholder="ምሳሌ፡ የቀጥታ ኢትዮ-ጃዝ ምሽት"
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 13,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              </div>

              {/* Schedule (Date & Time) */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Start Date & Time (EAT) *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 13,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    End Date & Time (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 13,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              </div>

              {/* Location & Capacity */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Venue / Hall / Area *
                  </label>
                  <input
                    type="text"
                    required
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="e.g. Garden Patio & Stage"
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 13,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Max RSVP Capacity (Leave empty for unlimited)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formCapacity}
                    onChange={(e) => setFormCapacity(e.target.value ? parseInt(e.target.value, 10) : "")}
                    placeholder="e.g. 80"
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 13,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              </div>

              {/* Pricing & Dress Code */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Cover Charge ETB (0 for free)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formPriceETB}
                    onChange={(e) => setFormPriceETB(e.target.value ? parseInt(e.target.value, 10) : "")}
                    placeholder="0 ETB (Free)"
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 13,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                    Dress Code / Attire (Optional)
                  </label>
                  <input
                    type="text"
                    value={formDressCode}
                    onChange={(e) => setFormDressCode(e.target.value)}
                    placeholder="e.g. Smart Casual, Traditional Habesha"
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: "10px",
                      color: "#ffffff",
                      fontSize: 13,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              </div>

              {/* Descriptions */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                  Event Description (English) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Describe the musical artists, menu specialties, vibes, and timeline..."
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    background: "rgba(255, 255, 255, 0.04)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    borderRadius: "10px",
                    color: "#ffffff",
                    fontSize: 13,
                    resize: "vertical",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#9ca3af", marginBottom: 6 }}>
                  የዝግጅቱ ዝርዝር መግለጫ (አማርኛ)
                </label>
                <textarea
                  rows={2}
                  value={formDescriptionAm}
                  onChange={(e) => setFormDescriptionAm(e.target.value)}
                  placeholder="ስለ ሙዚቀኞቹ፣ ስለሚቀርቡት ልዩ ምግቦች እና ስለ ምሽቱ ፕሮግራም..."
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    background: "rgba(255, 255, 255, 0.04)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    borderRadius: "10px",
                    color: "#ffffff",
                    fontSize: 13,
                    resize: "vertical",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              {/* Submit Buttons */}
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  style={{
                    flex: 1,
                    padding: "11px",
                    borderRadius: "10px",
                    background: "rgba(255, 255, 255, 0.06)",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    color: "#d1d5db",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  style={{
                    flex: 2,
                    padding: "11px",
                    borderRadius: "10px",
                    background: isSaving
                      ? "rgba(245, 158, 11, 0.5)"
                      : "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                    border: "none",
                    color: "#ffffff",
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: isSaving ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  {isSaving && <RefreshCw size={14} className="spin-animation" />}
                  <span>{editingEvent ? "Update Event" : "Publish & Generate RSVP Link"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Printable Flyer with QR Code */}
      {selectedFlyerEvent && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(3, 7, 18, 0.85)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedFlyerEvent(null);
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 440,
              background: "#ffffff",
              color: "#111827",
              borderRadius: "20px",
              overflow: "hidden",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.8)",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Poster Header */}
            <div style={{ position: "relative", height: 220 }}>
              <img
                src={selectedFlyerEvent.posterUrl}
                alt={selectedFlyerEvent.title}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "linear-gradient(180deg, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.85) 100%)",
                }}
              />
              <div style={{ position: "absolute", bottom: 16, left: 16, right: 16, color: "#ffffff" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#fbbf24", textTransform: "uppercase" }}>
                  {org?.name} PRESENTS
                </div>
                <h2 style={{ margin: "2px 0 0", fontSize: 20, fontWeight: 900, lineHeight: 1.2 }}>
                  {selectedFlyerEvent.title}
                </h2>
                {selectedFlyerEvent.titleAm && (
                  <div style={{ fontSize: 14, color: "#e5e7eb", fontWeight: 700 }}>
                    {selectedFlyerEvent.titleAm}
                  </div>
                )}
              </div>
            </div>

            {/* Flyer Body */}
            <div style={{ padding: "20px", textAlign: "center" }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#d97706", marginBottom: 2 }}>
                {new Date(selectedFlyerEvent.startDate).toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </div>
              <div style={{ fontSize: 13, color: "#4b5563", fontWeight: 600, marginBottom: 14 }}>
                {new Date(selectedFlyerEvent.startDate).toLocaleTimeString("en-US", {
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                })}{" "}
                (EAT) • {selectedFlyerEvent.location}
              </div>

              {/* Scannable RSVP QR Code */}
              <div
                style={{
                  display: "inline-block",
                  padding: "10px",
                  borderRadius: "14px",
                  border: "2px solid #f3f4f6",
                  background: "#f9fafb",
                  marginBottom: 10,
                }}
              >
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                    `${typeof window !== "undefined" ? window.location.origin : ""}/events/${selectedFlyerEvent.slug}`
                  )}`}
                  alt="RSVP QR Code"
                  style={{ width: 170, height: 170, display: "block" }}
                />
              </div>

              <div style={{ fontSize: 12, fontWeight: 800, color: "#111827", letterSpacing: "0.05em", textTransform: "uppercase" }}>
                Scan to RSVP & Reserve Your Seat
              </div>
              <div style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>
                {selectedFlyerEvent.priceETB && selectedFlyerEvent.priceETB > 0
                  ? `${selectedFlyerEvent.priceETB} ETB Cover Charge`
                  : "Free Admission • Limited Spots"}
              </div>

              {/* Buttons */}
              <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "10px",
                    background: "#111827",
                    color: "#ffffff",
                    border: "none",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <Printer size={14} />
                  <span>Print Flyer</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedFlyerEvent(null)}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "10px",
                    background: "#f3f4f6",
                    color: "#374151",
                    border: "none",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drawer: Attendees & Door Check-In */}
      {attendeeDrawerEvent && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(3, 7, 18, 0.8)",
            backdropFilter: "blur(6px)",
            display: "flex",
            justifyContent: "flex-end",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAttendeeDrawerEvent(null);
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 500,
              height: "100%",
              background: "#111827",
              borderLeft: "1px solid rgba(255, 255, 255, 0.1)",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Drawer Header */}
            <div
              style={{
                padding: "18px 20px",
                borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#ffffff" }}>
                  Guest List & Door Check-In
                </h3>
                <div style={{ fontSize: 12, color: "#9ca3af" }}>{attendeeDrawerEvent.title}</div>
              </div>
              <button
                type="button"
                onClick={() => setAttendeeDrawerEvent(null)}
                style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Search and Summary */}
            <div style={{ padding: "14px 20px", borderBottom: "1px solid rgba(255, 255, 255, 0.06)", background: "rgba(0,0,0,0.2)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 10 }}>
                <span style={{ color: "#9ca3af" }}>Total Confirmed RSVPs:</span>
                <span style={{ color: "#fbbf24", fontWeight: 800 }}>
                  {attendees.reduce((acc, a) => acc + (a.partySize || 1), 0)} Guests
                </span>
              </div>

              <div style={{ position: "relative" }}>
                <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#6b7280" }} />
                <input
                  type="text"
                  value={attendeeSearch}
                  onChange={(e) => setAttendeeSearch(e.target.value)}
                  placeholder="Search guest name, phone, code..."
                  style={{
                    width: "100%",
                    padding: "8px 12px 8px 32px",
                    background: "rgba(255, 255, 255, 0.05)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    borderRadius: "8px",
                    color: "#ffffff",
                    fontSize: 12.5,
                    boxSizing: "border-box",
                  }}
                />
              </div>
            </div>

            {/* Attendees List */}
            <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px" }}>
              {loadingAttendees ? (
                <div style={{ padding: "40px 0", textAlign: "center", color: "#9ca3af" }}>
                  <RefreshCw size={20} className="spin-animation" style={{ margin: "0 auto 8px" }} />
                  <div>Loading guests...</div>
                </div>
              ) : filteredAttendees.length === 0 ? (
                <div style={{ padding: "40px 0", textAlign: "center", color: "#9ca3af", fontSize: 13 }}>
                  No attendees matching &quot;{attendeeSearch}&quot;
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {filteredAttendees.map((att) => {
                    const isCheckedIn = att.status === "CHECKED_IN";
                    return (
                      <div
                        key={att.id}
                        style={{
                          background: isCheckedIn ? "rgba(16, 185, 129, 0.08)" : "rgba(255, 255, 255, 0.03)",
                          border: isCheckedIn ? "1px solid rgba(16, 185, 129, 0.3)" : "1px solid rgba(255, 255, 255, 0.07)",
                          borderRadius: "12px",
                          padding: "12px 14px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13.5, fontWeight: 700, color: "#ffffff" }}>
                            {att.guestName}
                          </div>
                          <div style={{ fontSize: 12, color: "#9ca3af", display: "flex", gap: 8, marginTop: 2 }}>
                            <span>{att.guestPhone}</span>
                            <span>•</span>
                            <span style={{ color: "#fbbf24", fontWeight: 600 }}>{att.partySize} Guest{att.partySize > 1 ? "s" : ""}</span>
                          </div>
                          <div style={{ fontSize: 11, color: "#60a5fa", fontWeight: 700, marginTop: 3 }}>
                            {att.confirmationCode}
                          </div>
                          {att.specialNotes && (
                            <div style={{ fontSize: 11.5, color: "#cbd5e1", marginTop: 4, fontStyle: "italic" }}>
                              &ldquo;{att.specialNotes}&rdquo;
                            </div>
                          )}
                        </div>

                        {/* 1-Tap Check-In Button */}
                        <button
                          type="button"
                          onClick={() => handleCheckInGuest(att.id, att.status)}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "8px",
                            background: isCheckedIn ? "rgba(16, 185, 129, 0.2)" : "rgba(255, 255, 255, 0.08)",
                            border: isCheckedIn ? "1px solid #34d399" : "1px solid rgba(255, 255, 255, 0.15)",
                            color: isCheckedIn ? "#34d399" : "#ffffff",
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            flexShrink: 0,
                          }}
                        >
                          {isCheckedIn ? <CheckCircle2 size={13} /> : <UserCheck size={13} />}
                          <span>{isCheckedIn ? "Checked In" : "Check In"}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
