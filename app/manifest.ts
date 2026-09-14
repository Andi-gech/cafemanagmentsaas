import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CaféOS | Café & Restaurant Operating System",
    short_name: "CaféOS",
    description: "The modern multi-tenant operating system for high-volume cafés, roasteries, and restaurants.",
    start_url: "/",
    display: "standalone",
    background_color: "#0e1217",
    theme_color: "#36c819",
    orientation: "any",
    categories: ["business", "food", "productivity", "utilities"],
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "POS Register",
        short_name: "POS",
        description: "High-speed touch order register",
        url: "/dashboard",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
      {
        name: "Tables & Floor Plan",
        short_name: "Tables",
        description: "Live floor seating and QR codes",
        url: "/dashboard",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
    ],
  };
}
