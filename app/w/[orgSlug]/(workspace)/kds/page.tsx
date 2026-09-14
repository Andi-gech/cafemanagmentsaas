"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useTenant } from "@/components/tenant-provider";
import Header from "@/components/header";
import {
  Monitor,
  CheckCircle2,
  Clock,
  UtensilsCrossed,
  Wine,
  Flame,
  Scale,
  RefreshCw,
  DoorClosed,
  X,
  Volume2,
  VolumeX,
} from "lucide-react";
import { RestaurantOrder, OrderItem } from "@/lib/features/orders";
import { KitchenStation } from "@/lib/features/menu";
import { useLanguage } from "@/lib/i18n";
import { KdsQueueSkeleton } from "@/components/skeletons";
import { formatEthiopianTime } from "@/lib/time";
import InfoTooltip from "@/components/info-tooltip";

const STATIONS: { id: KitchenStation | "ALL"; key: string; label: string }[] = [
  { id: "ALL", key: "stationAll", label: "All Stations" },
  { id: "KITCHEN", key: "stationKitchen", label: "Kitchen (Cooks)" },
  { id: "BAR", key: "stationBar", label: "Bar (Barista)" },
  { id: "BUTCHER", key: "stationButcher", label: "Butchery (Qera)" },
];

export default function KitchenDisplaySystemPage() {
  const tenant = useTenant();
  const orgId = tenant?.org?.id;
  const { locale, t } = useLanguage();

  const [orders, setOrders] = useState<RestaurantOrder[]>([]);
  const [selectedStation, setSelectedStation] = useState<KitchenStation | "ALL">("ALL");
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  // Kitchen Butchery Meat Intake Modal State
  const [showMeatModal, setShowMeatModal] = useState(false);
  const [meatType, setMeatType] = useState<"BEEF" | "LAMB" | "GOAT">("BEEF");
  const [morningIntakeKg, setMorningIntakeKg] = useState("");
  const [eveningRemainingKg, setEveningRemainingKg] = useState("");
  const [meatSaving, setMeatSaving] = useState(false);
  const [meatFeedback, setMeatFeedback] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [audioPrimed, setAudioPrimed] = useState(false);
  const prevOrderCountRef = useRef(0);

  const playKitchenChime = () => {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // Audio context blocked or unavailable
    }
  };

  const primeKitchenAudio = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        ctx.resume().then(() => {
          setAudioPrimed(true);
          playKitchenChime();
        });
      }
    } catch {
      setAudioPrimed(true);
    }
  };

  const fetchOrders = async () => {
    if (!orgId) return;
    try {
      const url =
        selectedStation === "ALL"
          ? `/api/orders?organizationId=${encodeURIComponent(orgId)}`
          : `/api/orders?organizationId=${encodeURIComponent(orgId)}&station=${selectedStation}`;

      const res = await fetch(url, {
        headers: { "x-organization-id": orgId },
      });
      if (res.ok) {
        const data = await res.json();
        const incoming = data.orders || [];
        if (incoming.length > prevOrderCountRef.current && prevOrderCountRef.current > 0 && soundEnabled) {
          playKitchenChime();
        }
        prevOrderCountRef.current = incoming.length;
        setOrders(incoming);
        setLastRefreshed(new Date());
      }
    } catch (err) {
      console.error("KDS sync error", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    // Live polling every 5 seconds for zero-loss real-time sync (pauses when backgrounded)
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchOrders();
    }, 5000);

    const handleVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchOrders();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [orgId, selectedStation]);

  const handleBumpItem = async (orderId: string, itemId: string) => {
    if (!orgId) return;
    try {
      // Optimistic update
      setOrders((prev) =>
        prev.map((ord) => {
          if (ord.id !== orderId) return ord;
          return {
            ...ord,
            items: ord.items.map((it) => (it.id === itemId ? { ...it, status: "READY" } : it)),
          };
        })
      );

      await fetch(`/api/orders/${orderId}?organizationId=${encodeURIComponent(orgId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          action: "bumpItem",
          itemId,
          status: "READY",
        }),
      });
    } catch (err) {
      console.error("Bump failed", err);
      fetchOrders();
    }
  };

  const getElapsedTimeMinutes = (createdDate: Date | string) => {
    const diffMs = Date.now() - new Date(createdDate).getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60)));
  };

  const handleSaveMeatLog = async () => {
    if (!orgId || !morningIntakeKg) return;
    try {
      setMeatSaving(true);
      const res = await fetch("/api/meat-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: orgId,
          meatType,
          morningIntakeKg: parseFloat(morningIntakeKg),
          eveningRemainingKg: eveningRemainingKg ? parseFloat(eveningRemainingKg) : 0,
          recordedBy: tenant?.user?.name || "Kitchen Chef",
        }),
      });

      if (!res.ok) throw new Error("Failed to save butchery intake");
      setMeatFeedback(`Logged ${morningIntakeKg} kg ${meatType.toLowerCase()} delivery!`);
      setTimeout(() => {
        setShowMeatModal(false);
        setMorningIntakeKg("");
        setEveningRemainingKg("");
        setMeatFeedback(null);
      }, 1500);
    } catch (err: any) {
      setMeatFeedback(err.message || "Failed to log meat intake");
    } finally {
      setMeatSaving(false);
    }
  };

  return (
    <>
      <Header
        title={t("kds")}
        subtitle={t("kdsSubtitle")}
      />
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "20px 24px" }}>
        {/* Audio Context Initialization Banner */}
        {!audioPrimed && (
          <div
            onClick={primeKitchenAudio}
            style={{
              marginBottom: 16,
              padding: "12px 18px",
              background: "var(--accent-subtle)",
              border: "1.5px dashed var(--accent)",
              borderRadius: "var(--radius-md)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              cursor: "pointer",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Volume2 size={20} style={{ color: "var(--accent)" }} />
              <div>
                <strong style={{ fontSize: 13.5, color: "var(--text-primary)" }}>
                  {locale === "am" ? "የማብሰያ ደወል ድምፅ ለማስነሳት እዚህ ይጫኑ" : "Tap here to initialize loud kitchen arrival chimes"}
                </strong>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  {locale === "am" ? "አዳዲስ ትዕዛዞች ሲመጡ ወዲያውኑ ድምፅ ያሰማል።" : "Primes browser audio for instant acoustic alerts on incoming rush tickets."}
                </div>
              </div>
            </div>
            <span className="badge badge-blue" style={{ fontSize: 11.5, padding: "4px 10px" }}>
              {locale === "am" ? "ድምፅ አስጀምር" : "Test Chime"}
            </span>
          </div>
        )}

        {/* Top Controls */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 20,
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          {/* Station selector pills */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 8 }}>
              {STATIONS.map((st) => {
                const active = selectedStation === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStation(st.id)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: "var(--radius-full)",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                      border: active ? "1.5px solid var(--accent)" : "1px solid var(--border)",
                      background: active ? "var(--accent-subtle)" : "var(--bg-elevated)",
                      color: active ? "var(--accent)" : "var(--text-secondary)",
                      transition: "var(--transition)",
                    }}
                  >
                    {t(st.key as any) || st.label}
                  </button>
                );
              })}
            </div>
            <InfoTooltip
              title="Station Ticket Routing"
              titleAm="የማብሰያ ጣቢያ ትዕዛዝ አመዳደብ"
              description="Filters incoming tickets to dedicated preparation displays: Hot Kitchen for cooks, Bar for baristas, and Butchery for meat portioning."
              descriptionAm="ትዕዛዞችን ለየብቻ ጣቢያዎች ይከፋፍላል፡ ለማብሰያ ክፍል፣ ለባር/ባሪስታ እና ለቄራ ሥጋ መቁረጫ።"
              tip="The head chef should monitor 'All Stations' to manage line bottlenecks."
              tipAm="ዋና ሼፍ መጨናነቅን ለመቆጣጠር 'All Stations' መከታተል ይችላል።"
              side="bottom"
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowMeatModal(true)}
                style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
              >
                <Scale size={14} style={{ color: "var(--warning)" }} />
                <span>{t("meatIntake")}</span>
              </button>
              <InfoTooltip
                title="Butchery Carcass & Yield Intake"
                titleAm="የቄራ ጥሬ ሥጋ መመዘኛ እና ቁጥጥር"
                description="Log morning delivery weights and evening hanging remaining. CaféOS correlates this with portion sales to pinpoint trimming losses and shrinkage."
                descriptionAm="ጠዋት የገባውን የሥጋ ኪሎ ግራም እና ማታ የቀረውን ይመዝግቡ። ሲስተሙ ከተሸጡ ክፍሎች ጋር በማነፃፀር ብክነትን ያሳውቃል።"
                tip="Crucial for Ethiopian butchery (Tibs, Kitfo, Kurt) cost control."
                tipAm="ለጥብስ፣ ክትፎ እና ቁርጥ የዋጋና ወጪ ቁጥጥር ወሳኝ ነው።"
                side="bottom"
              />
            </div>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {locale === "am" ? "የታደሰው" : "Updated"} {formatEthiopianTime(lastRefreshed, locale)}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? "Mute Kitchen Chime" : "Enable Kitchen Chime"}
              style={{ color: soundEnabled ? "var(--accent)" : "var(--text-muted)", display: "flex", alignItems: "center" }}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={fetchOrders}
              title="Refresh Queue"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        {/* Orders Queue */}
        {loading ? (
          <KdsQueueSkeleton count={4} />
        ) : orders.length === 0 ? (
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
              <Monitor size={24} />
            </div>
            <h3 style={{ fontSize: 17, fontWeight: 600, margin: "0 0 6px" }}>
              {t("allTicketsCleared")}
            </h3>
            <p style={{ color: "var(--text-secondary)", fontSize: 13.5, maxWidth: 360, margin: 0 }}>
              {t("noPendingItems")}
            </p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: 16,
            }}
          >
            {orders.map((ord) => {
              const elapsedMinutes = getElapsedTimeMinutes(ord.createdAt);
              const isUrgent = elapsedMinutes >= 18;
              const isWarning = elapsedMinutes >= 10 && elapsedMinutes < 18;

              return (
                <div
                  key={ord.id}
                  className={`card ${isUrgent ? "kds-ticket-urgent" : ""}`}
                  style={{
                    padding: 16,
                    border: isUrgent
                      ? "1.5px solid var(--danger)"
                      : isWarning
                      ? "1.5px solid var(--warning)"
                      : "1px solid var(--border)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <div>
                    {/* Header */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>
                          {ord.orderType === "ROOM_SERVICE"
                            ? `${t("roomNumber")} #${ord.roomNumber || ord.tableNumber}`
                            : `#${ord.tableNumber} ${ord.tableName}`}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 6, marginTop: 2, flexWrap: "wrap" }}>
                          <span>{locale === "am" ? "አስተናጋጅ" : "Server"}: <strong>{ord.serverName}</strong></span>
                          <span>•</span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--accent)", fontWeight: 600 }}>
                            <Clock size={11} />
                            <span>{formatEthiopianTime(ord.createdAt, locale, { includeWestern: true })}</span>
                          </span>
                        </div>
                        {ord.orderType === "ROOM_SERVICE" && (
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "2px 7px",
                              borderRadius: "var(--radius-sm)",
                              background: "var(--purple-subtle)",
                              border: "1px solid var(--purple)",
                              color: "var(--purple)",
                              fontSize: 11,
                              fontWeight: 700,
                              marginTop: 4,
                            }}
                          >
                            <DoorClosed size={12} />
                            <span>{t("hotelRoomsService").toUpperCase()}</span>
                          </div>
                        )}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "4px 8px",
                          borderRadius: "var(--radius-sm)",
                          fontSize: 12,
                          fontWeight: 700,
                          background: isUrgent
                            ? "var(--danger-subtle)"
                            : isWarning
                            ? "var(--warning-subtle)"
                            : "var(--bg-elevated)",
                          color: isUrgent
                            ? "var(--danger)"
                            : isWarning
                            ? "var(--warning)"
                            : "var(--text-secondary)",
                        }}
                      >
                        <Clock size={13} />
                        <span>{elapsedMinutes}{t("minutesAgo")}</span>
                      </div>
                    </div>

                    {/* Items List */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "14px 0" }}>
                      {ord.items.map((it) => {
                        const isReady = it.status === "READY";

                        return (
                          <div
                            key={it.id}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              padding: "8px 10px",
                              borderRadius: "var(--radius-sm)",
                              background: isReady ? "rgba(34, 197, 94, 0.08)" : "var(--bg-elevated)",
                              border: isReady ? "1px solid rgba(34, 197, 94, 0.25)" : "1px solid var(--border-subtle)",
                              opacity: isReady ? 0.6 : 1,
                            }}
                          >
                            <div>
                              <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.2px" }}>
                                {it.quantity}x {locale === "am" && it.nameAm ? it.nameAm : it.nameEn}
                              </div>
                              {locale === "am" ? (
                                <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>
                                  {it.nameEn}
                                </div>
                              ) : it.nameAm ? (
                                <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>
                                  {it.nameAm}
                                </div>
                              ) : null}
                              {it.notes && (
                                <div style={{ fontSize: 11.5, color: "var(--warning)", marginTop: 3, fontWeight: 600 }}>
                                  {t("notes")}: {it.notes}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleBumpItem(ord.id, it.id)}
                              style={{
                                padding: "8px 14px",
                                minHeight: 38,
                                borderRadius: "var(--radius-sm)",
                                border: isReady ? "1px solid var(--success)" : "1px solid var(--border)",
                                background: isReady ? "var(--success-subtle)" : "var(--bg-elevated)",
                                color: isReady ? "var(--success)" : "var(--text-primary)",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: isReady ? "default" : "pointer",
                                transition: "var(--transition)",
                              }}
                              disabled={isReady}
                            >
                              {isReady ? t("bumpReady") : t("bumpItemBtn")}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ fontSize: 11, color: "var(--text-muted)", paddingTop: 8, borderTop: "1px solid var(--border-subtle)" }}>
                    {t("ticketNumber")}{ord.orderNumber} • {ord.items.length} {t("orderItems")}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal: Butcher Meat Delivery Intake */}
        {showMeatModal && (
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
                  <Scale size={18} style={{ color: "var(--warning)" }} />
                  <span>{t("logButcheryIntake")}</span>
                </h3>
                <button
                  type="button"
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                  onClick={() => setShowMeatModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              {meatFeedback && (
                <div style={{ padding: 10, borderRadius: "var(--radius-sm)", background: "var(--success-subtle)", color: "var(--success)", border: "1px solid var(--success)", fontSize: 13, marginBottom: 12 }}>
                  {meatFeedback}
                </div>
              )}

              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label" style={{ fontSize: 12 }}>{t("meatType")}</label>
                <select
                  className="form-select"
                  value={meatType}
                  onChange={(e: any) => setMeatType(e.target.value)}
                >
                  <option value="BEEF">{t("meatBeefLabel")}</option>
                  <option value="LAMB">{t("meatLambLabel")}</option>
                  <option value="GOAT">{t("meatGoatLabel")}</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label" style={{ fontSize: 12 }}>{t("morningAbattoirDelivery")}</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 25.5"
                  className="form-input"
                  value={morningIntakeKg}
                  onChange={(e) => setMorningIntakeKg(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label" style={{ fontSize: 12 }}>{t("eveningRemainingStorage")}</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder={locale === "am" ? "የጠዋት ገቢ ሲመዘገብ 0 ይተዉ" : "Leave 0 if logging morning intake"}
                  className="form-input"
                  value={eveningRemainingKg}
                  onChange={(e) => setEveningRemainingKg(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowMeatModal(false)}
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={meatSaving || !morningIntakeKg}
                  onClick={handleSaveMeatLog}
                >
                  {meatSaving ? t("savingMeat") : t("saveMeatEntry")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
