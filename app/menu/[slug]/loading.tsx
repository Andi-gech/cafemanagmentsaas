export default function MenuLoading() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)", padding: "20px 16px 60px" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        {/* Menu Brand Header Skeleton */}
        <div style={{ textAlign: "center", marginBottom: 28, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <div
            style={{
              height: 48,
              width: 48,
              borderRadius: "50%",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
          <div
            style={{
              height: 26,
              width: 200,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
          <div
            style={{
              height: 14,
              width: 320,
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
              backgroundSize: "200% 100%",
              animation: "skeletonShimmer 1.5s infinite",
            }}
          />
        </div>

        {/* Category pills skeleton */}
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 16, marginBottom: 20 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              style={{
                height: 36,
                width: 90,
                borderRadius: 20,
                flexShrink: 0,
                background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                backgroundSize: "200% 100%",
                animation: "skeletonShimmer 1.5s infinite",
              }}
            />
          ))}
        </div>

        {/* Menu item cards skeleton */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="card"
              style={{
                height: 120,
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-md)",
                padding: 14,
                display: "flex",
                gap: 14,
                alignItems: "center",
              }}
            >
              <div
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: "var(--radius-md)",
                  background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                  backgroundSize: "200% 100%",
                  animation: "skeletonShimmer 1.5s infinite",
                  flexShrink: 0,
                }}
              />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                <div
                  style={{
                    height: 16,
                    width: "80%",
                    borderRadius: "var(--radius-sm)",
                    background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                    backgroundSize: "200% 100%",
                    animation: "skeletonShimmer 1.5s infinite",
                  }}
                />
                <div
                  style={{
                    height: 12,
                    width: "95%",
                    borderRadius: "var(--radius-sm)",
                    background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
                    backgroundSize: "200% 100%",
                    animation: "skeletonShimmer 1.5s infinite",
                  }}
                />
                <div
                  style={{
                    height: 16,
                    width: "40%",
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
