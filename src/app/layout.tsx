import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import BottomNav from "@/components/navigation/BottomNav";
import FullScreenPlayer from "@/components/player/FullScreenPlayer";
import MiniPlayer from "@/components/player/MiniPlayer";
import QueueSheet from "@/components/player/QueueSheet";
import ServiceWorkerRegister from "@/components/pwa/ServiceWorkerRegister";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Spotify Local",
  description: "Reproductor de música local sin conexión",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "Spotify Local",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#121212",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex h-dvh flex-col overflow-hidden bg-base text-primary">
        {/* 1. Contenido: cada vista gestiona su cabecera fija y su scroll-area */}
        <main className="min-h-0 flex-1 overflow-hidden">
          {children}
        </main>
        {/* 2. MiniPlayer flotante sobre la barra inferior */}
        <MiniPlayer />
        {/* 3. BottomNav fija */}
        <Suspense
          fallback={
            <nav
              aria-hidden="true"
              className="h-[57px] shrink-0 bg-base pb-[env(safe-area-inset-bottom)]"
            />
          }
        >
          <BottomNav />
        </Suspense>
        {/* 4. Capas desplegables GPU (permanecen montadas) */}
        <FullScreenPlayer />
        <QueueSheet />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
