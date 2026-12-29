import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Script from "next/script";
import { Geist } from "next/font/google";
import { PlayerProvider } from "@/components/player/player-context";
import { MediaEngines } from "@/components/player/media-engines";
import { PlayerBar } from "@/components/player/player-bar";
import { FullPlayer } from "@/components/player/full-player";
import { MobileNav, Sidebar, TopTabs } from "@/components/shell";
import { SearchBox } from "@/components/search-box";
import { BRAND, SLOGAN, TAGLINE } from "@/lib/brand";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND} – ${TAGLINE}`, template: `%s · ${BRAND}` },
  description: `${SLOGAN} Search any Hindi song, discover old and new Bollywood music, browse by movie, singer and decade, and play through YouTube Music, Spotify and Apple Music.`,
  openGraph: { siteName: BRAND, type: "website" },
};

export const viewport: Viewport = { themeColor: "#1e1b19" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} antialiased`}>
      <body className="min-h-dvh bg-surface-0 text-white">
        <a href="#main" className="sr-only z-[100] rounded bg-brand px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
          Skip to content
        </a>
        {ADSENSE_CLIENT && (
          <Script
            async
            strategy="afterInteractive"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADSENSE_CLIENT)}`}
            crossOrigin="anonymous"
          />
        )}
        <PlayerProvider>
          <div className="flex min-h-dvh">
            <Suspense fallback={<div className="hidden w-60 shrink-0 lg:block" />}>
              <Sidebar />
            </Suspense>
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="sticky top-0 z-30 flex h-16 items-center gap-6 border-b border-white/5 bg-surface-0/85 px-4 backdrop-blur md:px-8">
                <Suspense>
                  <TopTabs />
                </Suspense>
                <Suspense fallback={<div className="h-11 w-full max-w-xl rounded-xl bg-surface-2" />}>
                  <SearchBox />
                </Suspense>
              </header>
              <main id="main" className="flex-1 px-4 pb-10 pt-6 md:px-8">
                {children}
              </main>
              <SiteFooter />
            </div>
          </div>
          <Suspense>
            <MobileNav />
          </Suspense>
          <PlayerBar />
          <FullPlayer />
          <MediaEngines />
        </PlayerProvider>
      </body>
    </html>
  );
}
