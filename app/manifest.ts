import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aurum AI — Sona Chandi Rates",
    short_name: "Aurum AI",
    description:
      "Installable Indian Gold & Silver bullion companion with one-tap spoken Hindi briefings, jewelry making calculator, and offline last-known rates.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#080A0F",
    theme_color: "#D4AF37",
    categories: ["finance", "utilities"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Hear Gold & Silver Rates",
        short_name: "Voice Briefing",
        description: "Open and listen to today's Gold and Silver rates in Hindi",
        url: "/?action=voice",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "2026 Supercycle & Shocks",
        short_name: "2026 Market",
        description: "Inspect 2026 peaks, troughs, and sudden shocks",
        url: "/#market-2026",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
