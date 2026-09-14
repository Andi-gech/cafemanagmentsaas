import React from "react";

/**
 * Metric Card Skeleton (Micro-skeleton for KPI blocks)
 */
export function MetricCardSkeleton({ borderLeft }: { borderLeft?: string }) {
  return (
    <div
      className="card"
      style={{
        padding: "18px",
        borderLeft: borderLeft ? `4px solid ${borderLeft}` : undefined,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
        <div className="skeleton skeleton-text" style={{ width: 100, height: 13 }} />
        <div className="skeleton" style={{ width: 18, height: 18, borderRadius: "50%" }} />
      </div>
      <div className="skeleton skeleton-text" style={{ width: "65%", height: 26, marginBottom: 8 }} />
      <div className="skeleton skeleton-text" style={{ width: "40%", height: 11 }} />
    </div>
  );
}

/**
 * Customer QR Menu Grid Skeleton - Exactly matches 220px hero card geometry
 */
export function CustomerMenuSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
        gap: 16,
      }}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            background: "var(--bg-card)",
            borderRadius: "var(--radius-lg)",
            border: "1px solid var(--border)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          {/* Shimmer Image Box (matches 220px hero photography banner) */}
          <div
            className="skeleton"
            style={{ width: "100%", height: 220, borderRadius: 0 }}
          />

          {/* Details Shimmer */}
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="skeleton skeleton-text" style={{ width: "70%", height: 18 }} />
            <div className="skeleton skeleton-text" style={{ width: "90%", height: 12 }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
              <div className="skeleton skeleton-text" style={{ width: "40%", height: 16 }} />
              <div className="skeleton" style={{ width: 32, height: 32, borderRadius: "var(--radius-md)" }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Kitchen Display System (KDS) Order Ticket Skeletons
 */
export function KdsQueueSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
        gap: 16,
      }}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="card"
          style={{
            padding: 18,
            borderTop: "4px solid var(--border)",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div className="skeleton skeleton-text" style={{ width: 90, height: 18 }} />
            <div className="skeleton" style={{ width: 60, height: 20, borderRadius: 10 }} />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "8px 0" }}>
            <div className="skeleton skeleton-text" style={{ width: "90%", height: 14 }} />
            <div className="skeleton skeleton-text" style={{ width: "75%", height: 14 }} />
            <div className="skeleton skeleton-text" style={{ width: "60%", height: 14 }} />
          </div>

          <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12, display: "flex", justifyContent: "space-between" }}>
            <div className="skeleton skeleton-text" style={{ width: 80, height: 12 }} />
            <div className="skeleton" style={{ width: 70, height: 26, borderRadius: 6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Table Rows Skeleton (for inventory / ledger tables)
 */
export function TableRowsSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "12px 0" }}>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gap: 12,
            padding: "10px 12px",
            background: "var(--bg-elevated)",
            borderRadius: "var(--radius-sm)",
          }}
        >
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="skeleton skeleton-text" style={{ width: `${60 + (c * 10) % 35}%`, height: 14 }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * POS Dish Grid Skeleton
 */
export function PosGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="card"
          style={{
            padding: 12,
            minHeight: 110,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div className="skeleton skeleton-text" style={{ width: "85%", height: 15, marginBottom: 8 }} />
            <div className="skeleton skeleton-text" style={{ width: "50%", height: 11 }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
            <div className="skeleton skeleton-text" style={{ width: "45%", height: 15 }} />
            <div className="skeleton" style={{ width: 22, height: 22, borderRadius: 4 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Table Layout / Floor Plan Skeleton
 */
export function FloorPlanSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
        gap: 16,
      }}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="card"
          style={{
            padding: 18,
            minHeight: 140,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div className="skeleton skeleton-text" style={{ width: 100, height: 18 }} />
            <div className="skeleton" style={{ width: 64, height: 22, borderRadius: 12 }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "14px 0" }}>
            <div className="skeleton skeleton-text" style={{ width: "60%", height: 13 }} />
            <div className="skeleton skeleton-text" style={{ width: "40%", height: 13 }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border-subtle)", paddingTop: 10 }}>
            <div className="skeleton skeleton-text" style={{ width: 70, height: 12 }} />
            <div className="skeleton" style={{ width: 50, height: 24, borderRadius: 6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Menu Item Admin Grid Skeleton
 */
export function MenuItemSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
        gap: 16,
      }}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="card"
          style={{
            padding: 16,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            minHeight: 140,
          }}
        >
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <div className="skeleton skeleton-text" style={{ width: "70%", height: 16 }} />
              <div className="skeleton" style={{ width: 50, height: 20, borderRadius: 10 }} />
            </div>
            <div className="skeleton skeleton-text" style={{ width: "45%", height: 12, marginBottom: 12 }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
            <div className="skeleton skeleton-text" style={{ width: "35%", height: 16 }} />
            <div className="skeleton" style={{ width: 60, height: 26, borderRadius: 6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

