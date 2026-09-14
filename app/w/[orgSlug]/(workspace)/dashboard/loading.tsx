export default function DashboardLoading() {
  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "28px 24px", width: "100%" }}>
      {/* Top Banner Skeleton */}
      <div
        className="card"
        style={{
          padding: 24,
          marginBottom: 24,
          border: "1px solid var(--border)",
          height: 96,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            height: 24,
            width: 260,
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
        <div
          style={{
            height: 14,
            width: 440,
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
      </div>

      {/* Date Bar Skeleton */}
      <div
        className="card"
        style={{
          padding: "14px 20px",
          marginBottom: 20,
          border: "1px solid var(--border)",
          height: 52,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div
          style={{
            height: 18,
            width: 280,
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
        <div
          style={{
            height: 28,
            width: 180,
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
      </div>

      {/* 6 Key Metric Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 14,
          marginBottom: 24,
        }}
      >
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="card"
            style={{
              padding: 18,
              border: "1px solid var(--border)",
              height: 104,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                height: 12,
                width: "50%",
                borderRadius: "var(--radius-sm)",
                background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                backgroundSize: "200% 100%",
                animation: "skeletonShimmer 1.5s infinite",
              }}
            />
            <div
              style={{
                height: 26,
                width: "75%",
                borderRadius: "var(--radius-sm)",
                background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                backgroundSize: "200% 100%",
                animation: "skeletonShimmer 1.5s infinite",
              }}
            />
          </div>
        ))}
      </div>

      {/* Revenue Origin Breakdown Skeleton Card */}
      <div
        className="card"
        style={{
          padding: "20px 24px",
          marginBottom: 28,
          border: "1px solid var(--border)",
          height: 180,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div
            style={{
              height: 20,
              width: 320,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
          <div
            style={{
              height: 16,
              width: 220,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
        </div>
        <div
          style={{
            height: 12,
            width: "100%",
            borderRadius: 6,
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div
            style={{
              height: 54,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
          <div
            style={{
              height: 54,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
        </div>
      </div>
    </div>
  );
}
