import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import BottomNav from "@/components/navigation/BottomNav";
import FullScreenPlayer from "@/components/player/FullScreenPlayer";
import MiniPlayer from "@/components/player/MiniPlayer";
import QueueSheet from "@/components/player/QueueSheet";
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex h-dvh flex-col overflow-hidden bg-base text-white">
        {/* 1. Contenido: único contenedor con scroll */}
        <main className="scroll-area min-h-0 flex-1 pt-[env(safe-area-inset-top)]">
          {children}
        </main>
        {/* 2. MiniPlayer flotante sobre la barra inferior */}
        <MiniPlayer />
        {/* 3. BottomNav fija */}
        <Suspense
          fallback={
            <nav
              aria-hidden="true"
              className="h-[57px] shrink-0 bg-[#121212] pb-[env(safe-area-inset-bottom)]"
            />
          }
        >
          <BottomNav />
        </Suspense>
        {/* 4. Capas desplegables GPU (permanecen montadas) */}
        <FullScreenPlayer />
        <QueueSheet />
      </body>
    </html>
  );
}
