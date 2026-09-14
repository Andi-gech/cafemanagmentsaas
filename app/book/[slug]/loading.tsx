export default function GuestBookingLoading() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)", padding: "40px 20px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        {/* Brand header skeleton */}
        <div style={{ textAlign: "center", marginBottom: 36, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div
            style={{
              height: 44,
              width: 44,
              borderRadius: "50%",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
          <div
            style={{
              height: 28,
              width: 240,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
          <div
            style={{
              height: 16,
              width: 380,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
        </div>

        {/* Date / Filter bar skeleton */}
        <div
          className="card"
          style={{
            padding: 18,
            marginBottom: 32,
            border: "1px solid var(--border)",
            height: 64,
            borderRadius: "var(--radius-md)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />

        {/* Room cards grid skeleton */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 20 }}>
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="card"
              style={{
                height: 340,
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-md)",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  height: 180,
                  background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                  backgroundSize: "200% 100%",
                  animation: "skeletonShimmer 1.5s infinite",
                }}
              />
              <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12, flex: 1, justifyContent: "space-between" }}>
                <div
                  style={{
                    height: 20,
                    width: "70%",
                    borderRadius: "var(--radius-sm)",
                    background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                    backgroundSize: "200% 100%",
                    animation: "skeletonShimmer 1.5s infinite",
                  }}
                />
                <div
                  style={{
                    height: 14,
                    width: "45%",
                    borderRadius: "var(--radius-sm)",
                    background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                    backgroundSize: "200% 100%",
                    animation: "skeletonShimmer 1.5s infinite",
                  }}
                />
                <div
                  style={{
                    height: 38,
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
    </div>
  );
}
