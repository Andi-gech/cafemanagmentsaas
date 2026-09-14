export default function InventoryLoading() {
  return (
    <div style={{ maxWidth: 1300, margin: "0 auto", padding: "20px 24px 60px", width: "100%" }}>
      {/* Date and actions bar */}
      <div
        className="card"
        style={{
          padding: "16px 20px",
          marginBottom: 20,
          border: "1px solid var(--border)",
          height: 60,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div
          style={{
            height: 20,
            width: 300,
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
        <div
          style={{
            height: 32,
            width: 220,
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
      </div>

      {/* 4 Inventory KPI Strip */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="card"
            style={{
              padding: "16px 18px",
              border: "1px solid var(--border)",
              height: 96,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                height: 12,
                width: "60%",
                borderRadius: "var(--radius-sm)",
                background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                backgroundSize: "200% 100%",
                animation: "skeletonShimmer 1.5s infinite",
              }}
            />
            <div
              style={{
                height: 24,
                width: "70%",
                borderRadius: "var(--radius-sm)",
                background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                backgroundSize: "200% 100%",
                animation: "skeletonShimmer 1.5s infinite",
              }}
            />
          </div>
        ))}
      </div>

      {/* Inventory table skeleton */}
      <div
        className="card"
        style={{
          padding: 22,
          border: "1px solid var(--border)",
          minHeight: 380,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div
          style={{
            height: 22,
            width: "30%",
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
        {[1, 2, 3, 4, 5].map((row) => (
          <div
            key={row}
            style={{
              height: 44,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
        ))}
      </div>
    </div>
  );
}
