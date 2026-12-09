import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { DM_Sans, IBM_Plex_Mono, Instrument_Serif } from "next/font/google";
import BottomNav from "@/components/navigation/BottomNav";
import FullScreenPlayer from "@/components/player/FullScreenPlayer";
import MiniPlayer from "@/components/player/MiniPlayer";
import QueueSheet from "@/components/player/QueueSheet";
import ServiceWorkerRegister from "@/components/pwa/ServiceWorkerRegister";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-display",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400", "500"],
  subsets: ["latin"],
  variable: "--font-mono",
});

const APP_DESCRIPTION =
  "Reproductor de música local offline-first. Importa tus archivos de audio, organiza playlists y escucha sin conexión, sin servidores ni anuncios.";

export const metadata: Metadata = {
  metadataBase: new URL("https://kovaplayer.vercel.app"),
  title: "Kova",
  description: APP_DESCRIPTION,
  manifest: "/manifest.json",
  openGraph: {
    title: "Kova",
    description: APP_DESCRIPTION,
    type: "website",
    locale: "es_ES",
    siteName: "Kova",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kova",
    description: APP_DESCRIPTION,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "Kova",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0B0A0B",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${instrumentSerif.variable} ${dmSans.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-base text-primary">
        {/* 1. Shell principal anclado a los 4 bordes reales (evita bug 100dvh en iOS PWA) */}
        <div className="fixed inset-x-0 top-0 bottom-edge flex flex-col overflow-hidden bg-base text-primary">
          <main className="min-h-0 flex-1 overflow-hidden">
            {children}
          </main>
        </div>

        {/* 2. Dock inferior fijo al borde físico inferior (MiniPlayer + BottomNav) */}
        <div className="pointer-events-none fixed inset-x-0 bottom-edge z-40 flex flex-col">
          <div className="pointer-events-auto">
            <MiniPlayer />
          </div>
          <div className="pointer-events-auto">
            <Suspense
              fallback={
                <nav
                  aria-hidden="true"
                  className="h-auto border-t border-border-subtle bg-base pt-1.5 pb-[max(0.5rem,calc(env(safe-area-inset-bottom)-12px))]"
                >
                  <div className="h-12" />
                </nav>
              }
            >
              <BottomNav />
            </Suspense>
          </div>
        </div>

        {/* 3. Capas desplegables GPU por encima del dock */}
        <FullScreenPlayer />
        <QueueSheet />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
