import type { MetadataRoute } from "next";
import { BRAND, SLOGAN, TAGLINE } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND} – ${TAGLINE}`,
    short_name: BRAND,
    description: SLOGAN,
    start_url: "/",
    display: "standalone",
    background_color: "#161412",
    theme_color: "#1e1b19",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/app-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/app-icon/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
