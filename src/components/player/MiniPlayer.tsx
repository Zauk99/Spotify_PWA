"use client";

import { Pause, Play, SkipForward } from "lucide-react";
import { usePlayerStore } from "@/store/usePlayerStore";
import TrackCover from "./TrackCover";

/** Barra de progreso de 2px animada con scaleX (solo GPU). */
function MiniProgress() {
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const ratio = duration > 0 ? Math.min(currentTime / duration, 1) : 0;

  return (
    <div className="absolute inset-x-2 bottom-0 h-[2px] overflow-hidden rounded-full bg-primary/20">
      <div
        className="h-full origin-left bg-primary"
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  );
}

export default function MiniPlayer() {
  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const meta = usePlayerStore((s) => s.currentTrackMeta);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);
  const setFullScreenOpen = usePlayerStore((s) => s.setFullScreenOpen);

  if (!currentTrackId) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Abrir reproductor a pantalla completa"
      onClick={() => setFullScreenOpen(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setFullScreenOpen(true);
        }
      }}
      className="relative mx-2 mb-1 flex h-14 shrink-0 cursor-pointer items-center gap-3 rounded-md border border-border-subtle bg-surface pl-2 pr-1"
    >
      <TrackCover trackId={currentTrackId} className="h-10 w-10" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-primary">
          {meta?.title ?? "Cargando…"}
        </p>
        <p className="truncate text-xs text-muted">{meta?.artist ?? ""}</p>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          togglePlayPause();
        }}
        aria-label={isPlaying ? "Pausar" : "Reproducir"}
        className="flex min-h-[44px] min-w-[44px] items-center justify-center text-primary active:scale-90"
      >
        {isPlaying ? (
          <Pause size={24} fill="currentColor" />
        ) : (
          <Play size={24} fill="currentColor" />
        )}
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void playNext();
        }}
        aria-label="Siguiente"
        className="flex min-h-[44px] min-w-[44px] items-center justify-center text-primary active:scale-90"
      >
        <SkipForward size={22} fill="currentColor" />
      </button>

      <MiniProgress />
    </div>
  );
}
