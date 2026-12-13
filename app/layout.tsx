import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aurum AI (औरम एआई) — Indian Bullion Intelligence & Voice Companion",
  description:
    "Installable Indian gold and silver companion. Live & offline landed retail prices (24K, 22K, 18K, Silver), moving average benchmarks (MA7/15/30), jewelry making calculator, and spoken Hindi voice briefings.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Aurum AI",
  },
  keywords: [
    "Aurum AI",
    "Gold Price India",
    "Silver Price India",
    "24K Gold Rate",
    "22K Gold Rate",
    "Bullion Calculator",
    "Moving Average Gold",
    "Hindi Gold AI",
    "Telegram Gold Bot",
  ],
  authors: [{ name: "Aurum AI Engineering" }],
  openGraph: {
    title: "Aurum AI — Har Din Ka Sona-Chandi Update, Apni Bhasha Mein",
    description:
      "Voice-native Indian bullion intelligence dashboard and Telegram companion. Non-directive, factual, culturally fluent.",
    url: "https://aurumai-opal.vercel.app",
    siteName: "Aurum AI",
    locale: "hi_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Aurum AI — Indian Bullion Intelligence & Voice Companion",
    description:
      "Deterministic landed prices, moving averages, and cultural Hindi market context.",
  },
};

export const viewport: Viewport = {
  themeColor: "#D4AF37",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@500;600;700;800&family=JetBrains+Mono:wght@500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
