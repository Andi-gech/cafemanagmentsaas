import type { Metadata, Viewport } from "next";
import { DM_Sans, Roboto } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";
import { ThemeProvider, themeInitScript } from "@/components/theme-provider";
import { PwaProvider } from "@/components/pwa-provider";
import { PwaInstallBanner } from "@/components/pwa-install-banner";
import ImpersonationBanner from "@/components/impersonation-banner";
import SystemBroadcastBanner from "@/components/system-broadcast-banner";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const roboto = Roboto({
  weight: ["300", "400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-roboto",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1217" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: {
    default: "CaféOS | Café & Restaurant Operating System",
    template: "%s | CaféOS",
  },
  description: "The modern multi-tenant operating system for high-volume cafés, roasteries, and restaurants.",
  keywords: ["cafe", "restaurant", "pos", "kds", "saas", "ethiopia", "amharic", "pwa"],
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "CaféOS",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="light" className={`${roboto.variable} ${dmSans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={roboto.className}>
        <ThemeProvider>
          <LanguageProvider>
            <PwaProvider>
              <ImpersonationBanner />
              <SystemBroadcastBanner />
              {children}
              <PwaInstallBanner />
            </PwaProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}


