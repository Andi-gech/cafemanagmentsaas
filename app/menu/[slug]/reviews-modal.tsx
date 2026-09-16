"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Star,
  ShieldCheck,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  Sparkles,
  User,
  ThumbsUp,
  Tag,
  Clock,
  Shield,
  Send,
  Lock,
} from "lucide-react";
import { generateDeviceFingerprint, sha256 } from "@/lib/device-fingerprint";

export interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  customerName: string;
  tags: string[];
  tableNumber?: string | number;
  verifiedVisit: boolean;
  createdAt: string;
}

export interface ReviewStats {
  averageRating: number;
  totalReviews: number;
  ratingDistribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  popularTags: { tag: string; count: number }[];
}

interface CustomerReviewsModalProps {
  slug: string;
  restaurantName: string;
  selectedTable?: string;
  language: "EN" | "AM";
  isOpen: boolean;
  initialTab?: "LIST" | "WRITE";
  verifiedVisit?: boolean;
  onClose: () => void;
  onReviewSubmitted?: (stats: ReviewStats) => void;
}

const DEFAULT_TAGS = [
  { id: "Delicious Food", labelEn: "Delicious Food", labelAm: "ጣፋጭ ምግብ" },
  { id: "Fast Service", labelEn: "Fast Service", labelAm: "ፈጣን አገልግሎት" },
  { id: "Great Coffee", labelEn: "Great Coffee", labelAm: "ምርጥ ቡና" },
  { id: "Clean & Cozy", labelEn: "Clean & Cozy", labelAm: "ጽዱ እና ምቹ" },
  { id: "Friendly Staff", labelEn: "Friendly Staff", labelAm: "ተግባቢ ሰራተኞች" },
  { id: "Fair Prices", labelEn: "Fair Prices", labelAm: "ተመጣጣኝ ዋጋ" },
  { id: "Good Music", labelEn: "Good Music", labelAm: "ጥሩ ሙዚቃ" },
  { id: "Nice Ambience", labelEn: "Nice Ambience", labelAm: "ደስ የሚል ድባብ" },
];

export default function CustomerReviewsModal({
  slug,
  restaurantName,
  selectedTable,
  language,
  isOpen,
  initialTab = "LIST",
  verifiedVisit = false,
  onClose,
  onReviewSubmitted,
}: CustomerReviewsModalProps) {
  const [activeTab, setActiveTab] = useState<"LIST" | "WRITE">(initialTab);

  // Reviews list state
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [stats, setStats] = useState<ReviewStats>({
    averageRating: 5.0,
    totalReviews: 0,
    ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    popularTags: [],
  });
  const [loadingList, setLoadingList] = useState(false);

  // Form submission state
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Bot Shield & Cryptographic Challenge state
  const [challenge, setChallenge] = useState<{
    challengeToken: string;
    timestamp: number;
    nonce: string;
  } | null>(null);
  const [fingerprintReady, setFingerprintReady] = useState(false);
  const [fingerprintHash, setFingerprintHash] = useState<string>("");

  // Sync initial tab when opened
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      fetchReviews();
      initBotShield();
    }
  }, [isOpen, initialTab, slug]);

  // 1. Fetch public reviews & stats
  const fetchReviews = async () => {
    setLoadingList(true);
    try {
      const res = await fetch(`/api/public/${slug}/reviews?limit=25`);
      if (res.ok) {
        const data = await res.json();
        if (data.reviews) setReviews(data.reviews);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error("Failed to load customer reviews:", err);
    } finally {
      setLoadingList(false);
    }
  };

  // 2. Initialize Bot Shield: fetch challenge token and compute client device fingerprint
  const initBotShield = async () => {
    try {
      // Step A: Request cryptographic challenge token from server
      const challengeRes = await fetch(`/api/public/${slug}/reviews/challenge`);
      if (challengeRes.ok) {
        const data = await challengeRes.json();
        if (data.challengeToken) {
          setChallenge({
            challengeToken: data.challengeToken,
            timestamp: data.timestamp,
            nonce: data.nonce,
          });
        }
      }

      // Step B: Collect device fingerprint entropy
      const fpResult = await generateDeviceFingerprint();
      setFingerprintHash(fpResult.fingerprint);
      setFingerprintReady(true);
    } catch (err) {
      console.error("Error initializing review bot shield:", err);
    }
  };

  // Toggle sentiment tag
  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  // Format relative timestamp
  const formatTimeAgo = (dateStr: string) => {
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffMins = Math.floor(diffMs / (60 * 1000));
      if (diffMins < 1) return language === "AM" ? "አሁን" : "Just now";
      if (diffMins < 60) return language === "AM" ? `ከ${diffMins} ደቃቃ በፊት` : `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return language === "AM" ? `ከ${diffHours} ሰዓት በፊት` : `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return language === "AM" ? `ከ${diffDays} ቀን በፊት` : `${diffDays}d ago`;
    } catch {
      return "";
    }
  };

  // 3. Submit Customer Review with Cryptographic Signature
  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setIsSubmitting(true);

    try {
      // Ensure challenge is present or re-fetch if needed
      let activeChallenge = challenge;
      if (!activeChallenge) {
        const challengeRes = await fetch(`/api/public/${slug}/reviews/challenge`);
        if (challengeRes.ok) {
          const data = await challengeRes.json();
          activeChallenge = {
            challengeToken: data.challengeToken,
            timestamp: data.timestamp,
            nonce: data.nonce,
          };
          setChallenge(activeChallenge);
        }
      }

      if (!activeChallenge) {
        throw new Error("Unable to establish security challenge. Please refresh and try again.");
      }

      // Ensure device fingerprint is computed
      let activeFp = fingerprintHash;
      if (!activeFp) {
        const fp = await generateDeviceFingerprint();
        activeFp = fp.fingerprint;
        setFingerprintHash(activeFp);
      }

      // Generate Cryptographic Digital Signature
      // Signature Input: challengeToken:deviceFingerprint:rating:timestamp
      const signaturePayload = `${activeChallenge.challengeToken}:${activeFp}:${rating}:${activeChallenge.timestamp}`;
      const digitalSignature = await sha256(signaturePayload);

      const payload = {
        challengeToken: activeChallenge.challengeToken,
        deviceFingerprint: activeFp,
        digitalSignature,
        rating,
        comment: comment.trim(),
        customerName: customerName.trim() || undefined,
        tags: selectedTags,
        tableNumber: selectedTable || undefined,
        verifiedVisit: Boolean(verifiedVisit || selectedTable),
      };

      const res = await fetch(`/api/public/${slug}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to submit review");
      }

      // Success
      setSubmitSuccess(true);
      if (data.stats) {
        setStats(data.stats);
        if (onReviewSubmitted) onReviewSubmitted(data.stats);
      }
      if (data.review) {
        setReviews((prev) => [data.review, ...prev]);
      }

      // Auto-switch to list tab after celebratory feedback
      setTimeout(() => {
        setActiveTab("LIST");
        setSubmitSuccess(false);
        setComment("");
        setSelectedTags([]);
      }, 2500);
    } catch (err: any) {
      console.error("Submission error:", err);
      setSubmitError(err.message || "Could not submit review. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getRatingLabel = (stars: number) => {
    switch (stars) {
      case 5:
        return language === "AM" ? "ምርጥ ተሞክሮ! (5/5)" : "Exceptional Dining! (5/5)";
      case 4:
        return language === "AM" ? "በጣም ጥሩ (4/5)" : "Very Good (4/5)";
      case 3:
        return language === "AM" ? "ጥሩ / መካከለኛ (3/5)" : "Good / Average (3/5)";
      case 2:
        return language === "AM" ? "ማሻሻያ ያስፈልገዋል (2/5)" : "Needs Improvement (2/5)";
      default:
        return language === "AM" ? "ደካማ ተሞክሮ (1/5)" : "Poor Experience (1/5)";
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background: "rgba(3, 7, 18, 0.75)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 520,
          maxHeight: "90vh",
          background: "linear-gradient(180deg, #111827 0%, #0b0f19 100%)",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          borderRadius: "20px",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px rgba(245, 158, 11, 0.1)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          color: "#f3f4f6",
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: "18px 20px 14px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "rgba(255, 255, 255, 0.02)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "10px",
                background: "linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(217, 119, 6, 0.1) 100%)",
                border: "1px solid rgba(245, 158, 11, 0.3)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fbbf24",
              }}
            >
              <Star size={18} fill="#fbbf24" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#ffffff" }}>
                {language === "AM" ? "የደንበኞች ደረጃ እና አስተያየት" : "Ratings & Reviews"}
              </h3>
              <div style={{ fontSize: 12, color: "#9ca3af" }}>{restaurantName}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              borderRadius: "8px",
              background: "rgba(255, 255, 255, 0.06)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              color: "#9ca3af",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Switcher */}
        <div
          style={{
            display: "flex",
            padding: "8px 16px",
            background: "rgba(0, 0, 0, 0.2)",
            borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
            gap: 8,
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab("LIST")}
            style={{
              flex: 1,
              padding: "8px 12px",
              borderRadius: "10px",
              border: activeTab === "LIST" ? "1px solid rgba(245, 158, 11, 0.4)" : "1px solid transparent",
              background: activeTab === "LIST" ? "rgba(245, 158, 11, 0.12)" : "transparent",
              color: activeTab === "LIST" ? "#fbbf24" : "#9ca3af",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              transition: "all 0.15s ease",
            }}
          >
            <MessageSquare size={14} />
            <span>{language === "AM" ? "አስተያየቶች" : "Reviews"}</span>
            <span
              style={{
                fontSize: 11,
                padding: "1px 6px",
                borderRadius: "10px",
                background: "rgba(255, 255, 255, 0.1)",
                color: "#e5e7eb",
              }}
            >
              {stats.totalReviews}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("WRITE")}
            style={{
              flex: 1,
              padding: "8px 12px",
              borderRadius: "10px",
              border: activeTab === "WRITE" ? "1px solid rgba(245, 158, 11, 0.4)" : "1px solid transparent",
              background: activeTab === "WRITE" ? "rgba(245, 158, 11, 0.12)" : "transparent",
              color: activeTab === "WRITE" ? "#fbbf24" : "#9ca3af",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              transition: "all 0.15s ease",
            }}
          >
            <Star size={14} fill={activeTab === "WRITE" ? "#fbbf24" : "none"} />
            <span>{language === "AM" ? "አስተያየት ይስጡ" : "Leave a Review"}</span>
          </button>
        </div>

        {/* Modal Body Scroll Area */}
        <div style={{ flex: 1, overflowY: "auto", padding: "18px 20px" }}>
          {activeTab === "LIST" ? (
            <div>
              {/* Summary Score Card */}
              <div
                style={{
                  background: "linear-gradient(135deg, rgba(255, 255, 255, 0.04) 0%, rgba(255, 255, 255, 0.01) 100%)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  borderRadius: "16px",
                  padding: "18px 20px",
                  marginBottom: 20,
                  display: "flex",
                  alignItems: "center",
                  gap: 24,
                }}
              >
                {/* Left: Giant Score */}
                <div style={{ textAlign: "center", minWidth: 100 }}>
                  <div
                    style={{
                      fontSize: 42,
                      fontWeight: 900,
                      color: "#fbbf24",
                      lineHeight: 1,
                      letterSpacing: "-0.03em",
                    }}
                  >
                    {stats.averageRating}
                  </div>
                  <div style={{ display: "flex", justifyContent: "center", gap: 2, margin: "6px 0" }}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={14}
                        style={{
                          fill: s <= Math.round(stats.averageRating) ? "#fbbf24" : "none",
                          color: s <= Math.round(stats.averageRating) ? "#fbbf24" : "rgba(255, 255, 255, 0.2)",
                        }}
                      />
                    ))}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#9ca3af" }}>
                    {stats.totalReviews} {language === "AM" ? "አስተያየቶች" : "reviews"}
                  </div>
                </div>

                {/* Right: Star Distribution Bars */}
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 5 }}>
                  {[5, 4, 3, 2, 1].map((starCount) => {
                    const count = (stats.ratingDistribution as any)?.[starCount] || 0;
                    const percent = stats.totalReviews > 0 ? (count / stats.totalReviews) * 100 : 0;
                    return (
                      <div key={starCount} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11 }}>
                        <span style={{ width: 14, color: "#9ca3af", textAlign: "right" }}>{starCount}</span>
                        <div
                          style={{
                            flex: 1,
                            height: 6,
                            borderRadius: 4,
                            background: "rgba(255, 255, 255, 0.08)",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${percent}%`,
                              height: "100%",
                              background: starCount >= 4 ? "#fbbf24" : starCount === 3 ? "#34d399" : "#f87171",
                              borderRadius: 4,
                              transition: "width 0.4s ease",
                            }}
                          />
                        </div>
                        <span style={{ width: 22, color: "#6b7280", textAlign: "right" }}>{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Popular Tag Chips */}
              {stats.popularTags && stats.popularTags.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: "#9ca3af", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    {language === "AM" ? "ተወዳጅ ዝርዝሮች" : "Popular Mentions"}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {stats.popularTags.map(({ tag, count }) => (
                      <span
                        key={tag}
                        style={{
                          fontSize: 11.5,
                          padding: "4px 10px",
                          borderRadius: "20px",
                          background: "rgba(245, 158, 11, 0.1)",
                          border: "1px solid rgba(245, 158, 11, 0.25)",
                          color: "#fcd34d",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Tag size={10} />
                        <span>{tag}</span>
                        <span style={{ opacity: 0.6, fontSize: 10 }}>({count})</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Reviews Feed */}
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: "#9ca3af", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {language === "AM" ? "የቅርብ ጊዜ አስተያየቶች" : "Recent Reviews"}
                </div>

                {loadingList ? (
                  <div style={{ padding: "30px 0", textAlign: "center", color: "#9ca3af" }}>
                    <RefreshCw size={20} className="spin-animation" style={{ margin: "0 auto 8px" }} />
                    <div style={{ fontSize: 13 }}>{language === "AM" ? "አስተያየቶች በመጫን ላይ..." : "Loading reviews..."}</div>
                  </div>
                ) : reviews.length === 0 ? (
                  <div
                    style={{
                      padding: "40px 20px",
                      textAlign: "center",
                      background: "rgba(255, 255, 255, 0.02)",
                      borderRadius: "14px",
                      border: "1px dashed rgba(255, 255, 255, 0.1)",
                    }}
                  >
                    <Sparkles size={24} style={{ color: "#fbbf24", margin: "0 auto 10px" }} />
                    <div style={{ fontSize: 15, fontWeight: 700, color: "#ffffff", marginBottom: 4 }}>
                      {language === "AM" ? "የመጀመሪያው አስተያየት ሰጪ ይሁኑ!" : "Be the First to Review!"}
                    </div>
                    <div style={{ fontSize: 12.5, color: "#9ca3af", marginBottom: 16 }}>
                      {language === "AM"
                        ? "ተሞክሮዎን ያጋሩ እና ሌሎች ደንበኞችን ይርዱ።"
                        : "Share your experience to help fellow diners and staff."}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("WRITE")}
                      style={{
                        padding: "8px 16px",
                        borderRadius: "10px",
                        background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                        border: "none",
                        color: "#ffffff",
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {language === "AM" ? "አስተያየት ይፃፉ" : "Write a Review"}
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        style={{
                          background: "rgba(255, 255, 255, 0.03)",
                          border: "1px solid rgba(255, 255, 255, 0.07)",
                          borderRadius: "14px",
                          padding: "14px 16px",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: "50%",
                                background: "rgba(255, 255, 255, 0.08)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 12,
                                fontWeight: 700,
                                color: "#fbbf24",
                              }}
                            >
                              {rev.customerName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "#ffffff", display: "flex", alignItems: "center", gap: 5 }}>
                                <span>{rev.customerName}</span>
                                {rev.verifiedVisit && (
                                  <span
                                    style={{
                                      fontSize: 10,
                                      padding: "1px 6px",
                                      borderRadius: "6px",
                                      background: "rgba(16, 185, 129, 0.15)",
                                      color: "#34d399",
                                      border: "1px solid rgba(16, 185, 129, 0.3)",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 3,
                                    }}
                                    title="Verified Dining Session"
                                  >
                                    <ShieldCheck size={10} />
                                    {language === "AM" ? "የተረጋገጠ" : "Verified"}
                                  </span>
                                )}
                              </div>
                              {rev.tableNumber && (
                                <span style={{ fontSize: 11, color: "#9ca3af" }}>
                                  {language === "AM" ? `ጠረጴዛ #${rev.tableNumber}` : `Table #${rev.tableNumber}`}
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ textAlign: "right" }}>
                            <div style={{ display: "flex", gap: 1 }}>
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  size={12}
                                  style={{
                                    fill: s <= rev.rating ? "#fbbf24" : "none",
                                    color: s <= rev.rating ? "#fbbf24" : "rgba(255, 255, 255, 0.15)",
                                  }}
                                />
                              ))}
                            </div>
                            <div style={{ fontSize: 10.5, color: "#6b7280", marginTop: 2 }}>
                              {formatTimeAgo(rev.createdAt)}
                            </div>
                          </div>
                        </div>

                        {rev.comment && (
                          <p style={{ margin: "8px 0 0", fontSize: 13, color: "#d1d5db", lineHeight: 1.5 }}>
                            {rev.comment}
                          </p>
                        )}

                        {rev.tags && rev.tags.length > 0 && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 8 }}>
                            {rev.tags.map((t) => (
                              <span
                                key={t}
                                style={{
                                  fontSize: 10.5,
                                  padding: "2px 8px",
                                  borderRadius: "6px",
                                  background: "rgba(255, 255, 255, 0.05)",
                                  color: "#9ca3af",
                                }}
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Tab 2: Write Review Form */
            <form onSubmit={handleSubmitReview}>
              {submitSuccess ? (
                <div
                  style={{
                    padding: "40px 20px",
                    textAlign: "center",
                    background: "rgba(16, 185, 129, 0.08)",
                    border: "1px solid rgba(16, 185, 129, 0.25)",
                    borderRadius: "16px",
                  }}
                >
                  <div
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: "50%",
                      background: "rgba(16, 185, 129, 0.2)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      margin: "0 auto 14px",
                      color: "#34d399",
                    }}
                  >
                    <CheckCircle2 size={32} />
                  </div>
                  <h4 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 800, color: "#ffffff" }}>
                    {language === "AM" ? "አስተያየትዎ ተመዝግቧል!" : "Review Verified & Published!"}
                  </h4>
                  <p style={{ margin: 0, fontSize: 13, color: "#9ca3af", lineHeight: 1.5 }}>
                    {language === "AM"
                      ? "የሰጡን አስተያየት የካፌውን አገልግሎት ለማሻሻል ይረዳናል። እናመሰግናለን!"
                      : "Your authentic feedback helps us refine our recipes and hospitality. Thank you for dining with us!"}
                  </p>
                </div>
              ) : (
                <div>
                  {/* Star Rating Selector */}
                  <div
                    style={{
                      textAlign: "center",
                      padding: "20px 16px",
                      background: "rgba(255, 255, 255, 0.02)",
                      border: "1px solid rgba(255, 255, 255, 0.07)",
                      borderRadius: "16px",
                      marginBottom: 16,
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#9ca3af", marginBottom: 10 }}>
                      {language === "AM" ? "ተሞክሮዎን ይገምግሙ" : "Tap to Rate Your Experience"}
                    </div>

                    <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 8 }}>
                      {[1, 2, 3, 4, 5].map((star) => {
                        const isFilled = star <= (hoverRating || rating);
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            style={{
                              background: "none",
                              border: "none",
                              padding: 4,
                              cursor: "pointer",
                              transition: "transform 0.15s ease",
                              transform: isFilled ? "scale(1.15)" : "scale(1)",
                            }}
                          >
                            <Star
                              size={34}
                              style={{
                                fill: isFilled ? "#fbbf24" : "none",
                                color: isFilled ? "#fbbf24" : "rgba(255, 255, 255, 0.2)",
                                filter: isFilled ? "drop-shadow(0 0 8px rgba(251, 191, 36, 0.4))" : "none",
                                transition: "all 0.15s ease",
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ fontSize: 13, fontWeight: 700, color: "#fbbf24", height: 20 }}>
                      {getRatingLabel(hoverRating || rating)}
                    </div>
                  </div>

                  {/* Sentiment Tag Pills */}
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#9ca3af", marginBottom: 8 }}>
                      {language === "AM" ? "ምን ተመችቶዎታል? (ምልክት ያድርጉ)" : "What did you enjoy most? (Select tags)"}
                    </label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {DEFAULT_TAGS.map((t) => {
                        const isSelected = selectedTags.includes(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleTag(t.id)}
                            style={{
                              padding: "6px 12px",
                              borderRadius: "20px",
                              border: isSelected
                                ? "1px solid rgba(245, 158, 11, 0.6)"
                                : "1px solid rgba(255, 255, 255, 0.1)",
                              background: isSelected
                                ? "linear-gradient(135deg, rgba(245, 158, 11, 0.25) 0%, rgba(217, 119, 6, 0.15) 100%)"
                                : "rgba(255, 255, 255, 0.04)",
                              color: isSelected ? "#fbbf24" : "#d1d5db",
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              transition: "all 0.15s ease",
                            }}
                          >
                            {isSelected && <CheckCircle2 size={12} />}
                            <span>{language === "AM" ? t.labelAm : t.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Comment Textarea */}
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <label style={{ fontSize: 12, fontWeight: 600, color: "#9ca3af" }}>
                        {language === "AM" ? "ዝርዝር አስተያየትዎ (አስገዳጅ አይደለም)" : "Detailed Feedback (Optional)"}
                      </label>
                      <span style={{ fontSize: 11, color: "#6b7280" }}>{comment.length}/600</span>
                    </div>
                    <textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value.slice(0, 600))}
                      placeholder={
                        language === "AM"
                          ? "ስለ ምግቡ ጥራት፣ ስለ ማስተናገድ ፍጥነት ወይም ስለ ቡናው ተሞክሮዎ ይፃፉልን..."
                          : "Tell us about the dishes, service pace, coffee aroma, or anything we can improve..."
                      }
                      rows={3}
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        background: "rgba(255, 255, 255, 0.04)",
                        border: "1px solid rgba(255, 255, 255, 0.1)",
                        borderRadius: "12px",
                        color: "#ffffff",
                        fontSize: 13.5,
                        resize: "vertical",
                        outline: "none",
                        fontFamily: "inherit",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  {/* Diner Name (Optional) */}
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#9ca3af", marginBottom: 6 }}>
                      {language === "AM" ? "ስምዎ (ካስፈለገ)" : "Your Name (Optional)"}
                    </label>
                    <div style={{ position: "relative" }}>
                      <User
                        size={15}
                        style={{
                          position: "absolute",
                          left: 12,
                          top: "50%",
                          transform: "translateY(-50%)",
                          color: "#6b7280",
                        }}
                      />
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value.slice(0, 50))}
                        placeholder={language === "AM" ? "ምሳሌ፡ አበበ ወይም ስውር እንግዳ" : "e.g. Abebe B. or Guest Diner"}
                        style={{
                          width: "100%",
                          padding: "10px 14px 10px 36px",
                          background: "rgba(255, 255, 255, 0.04)",
                          border: "1px solid rgba(255, 255, 255, 0.1)",
                          borderRadius: "10px",
                          color: "#ffffff",
                          fontSize: 13,
                          outline: "none",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
                  </div>

                  {/* Cryptographic Bot Shield & Device Signature Status */}
                  <div
                    style={{
                      background: "rgba(16, 185, 129, 0.06)",
                      border: "1px solid rgba(16, 185, 129, 0.2)",
                      borderRadius: "12px",
                      padding: "10px 14px",
                      marginBottom: 20,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <ShieldCheck size={16} style={{ color: "#34d399", flexShrink: 0 }} />
                      <div>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#34d399" }}>
                          {language === "AM" ? "በዲጂታል ፊርማ እና መሣሪያ ማረጋገጫ የተጠበቀ" : "Bot Shield & Digital Signature Active"}
                        </div>
                        <div style={{ fontSize: 10.5, color: "#9ca3af" }}>
                          {fingerprintReady
                            ? language === "AM"
                              ? "የመሣሪያ አሻራ ተረጋግጧል • የቦት ማጭበርበር ተከልክሏል"
                              : "Device entropy verified • Replay & Bot protected"
                            : language === "AM"
                            ? "የደህንነት ፈተና በመዘጋጀት ላይ..."
                            : "Securing connection..."}
                        </div>
                      </div>
                    </div>

                    <Lock size={13} style={{ color: "#34d399", opacity: 0.8 }} />
                  </div>

                  {submitError && (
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
                      <span>{submitError}</span>
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    style={{
                      width: "100%",
                      padding: "13px",
                      borderRadius: "12px",
                      background: isSubmitting
                        ? "rgba(245, 158, 11, 0.5)"
                        : "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                      border: "none",
                      color: "#ffffff",
                      fontSize: 14,
                      fontWeight: 800,
                      cursor: isSubmitting ? "not-allowed" : "pointer",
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
                        <span>{language === "AM" ? "በዲጂታል ፊርማ በመላክ ላይ..." : "Signing & Verifying Review..."}</span>
                      </>
                    ) : (
                      <>
                        <Send size={15} />
                        <span>{language === "AM" ? "አስተያየቱን አስገባ" : "Submit Verified Review"}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
