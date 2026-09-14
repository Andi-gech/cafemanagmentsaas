export default function ReceptionLoading() {
  return (
    <div style={{ maxWidth: 1400, margin: "0 auto", padding: "20px 24px 60px", width: "100%" }}>
      {/* Top Header Banner Skeleton */}
      <div
        className="card"
        style={{
          padding: 24,
          marginBottom: 24,
          border: "1px solid var(--border)",
          height: 100,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div
            style={{
              height: 24,
              width: 320,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
          <div
            style={{
              height: 14,
              width: 460,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
        </div>
        <div
          style={{
            height: 36,
            width: 180,
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
      </div>

      {/* KPI Cards Strip Skeleton */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="card"
            style={{
              padding: 18,
              border: "1px solid var(--border)",
              height: 105,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                height: 14,
                width: "50%",
                borderRadius: "var(--radius-sm)",
                background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                backgroundSize: "200% 100%",
                animation: "skeletonShimmer 1.5s infinite",
              }}
            />
            <div
              style={{
                height: 28,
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

      {/* Room Grid Skeletons */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
          gap: 16,
        }}
      >
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="card"
            style={{
              height: 280,
              border: "1px solid var(--border)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: 140,
                background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                backgroundSize: "200% 100%",
                animation: "skeletonShimmer 1.5s infinite",
              }}
            />
            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, flex: 1, justifyContent: "space-between" }}>
              <div
                style={{
                  height: 18,
                  width: "60%",
                  borderRadius: "var(--radius-sm)",
                  background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                  backgroundSize: "200% 100%",
                  animation: "skeletonShimmer 1.5s infinite",
                }}
              />
              <div
                style={{
                  height: 14,
                  width: "40%",
                  borderRadius: "var(--radius-sm)",
                  background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                  backgroundSize: "200% 100%",
                  animation: "skeletonShimmer 1.5s infinite",
                }}
              />
              <div
                style={{
                  height: 32,
                  width: "100%",
                  borderRadius: "var(--radius-sm)",
                  background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                  backgroundSize: "200% 100%",
                  animation: "skeletonShimmer 1.5s infinite",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
