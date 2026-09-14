export default function WorkspaceDefaultLoading() {
  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px", width: "100%" }}>
      {/* Header skeleton */}
      <div style={{ marginBottom: 32 }}>
        <div
          style={{
            height: 28,
            width: 220,
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
            marginBottom: 10,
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

      {/* Grid of skeleton cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 16,
          marginBottom: 28,
        }}
      >
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="card"
            style={{
              padding: 20,
              border: "1px solid var(--border)",
              height: 110,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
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

      {/* Main card skeleton */}
      <div
        className="card"
        style={{
          padding: 24,
          border: "1px solid var(--border)",
          height: 320,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div
          style={{
            height: 20,
            width: "30%",
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
        <div
          style={{
            flex: 1,
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-card) 50%, var(--bg-elevated) 75%)",
            backgroundSize: "200% 100%",
            animation: "skeletonShimmer 1.5s infinite",
          }}
        />
      </div>
    </div>
  );
}
