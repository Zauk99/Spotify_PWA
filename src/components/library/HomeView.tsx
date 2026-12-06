'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Library, Music2 } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import { getAllTrackSummaries } from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import { usePlayerStore } from '@/store/usePlayerStore';
import ImportButton from './ImportButton';
import StatusToast from './StatusToast';
import TrackRow from './TrackRow';

export default function HomeView() {
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const setContextQueue = usePlayerStore((s) => s.setContextQueue);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2200);
  }, []);

  useEffect(() => {
    let active = true;
    getAllTrackSummaries()
      .then((list) => {
        if (active) setTracks(list);
      })
      .catch((err) => {
        console.error('[HomeView] Error leyendo IndexedDB:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleImported = useCallback(
    (added: TrackSummary[]) => {
      setTracks((prev) => [...[...added].reverse(), ...prev]);
      showToast(
        added.length === 1
          ? `Importada: ${added[0].title}`
          : `${added.length} canciones importadas`,
      );
    },
    [showToast],
  );

  const handlePlayTrack = useCallback(
    (trackId: string) => {
      const index = tracks.findIndex((t) => t.id === trackId);
      if (index < 0) return;
      initAudioController();
      void setContextQueue(
        tracks.map((t) => t.id),
        index,
      );
    },
    [tracks, setContextQueue],
  );

  const handleQueued = useCallback(
    (track: TrackSummary) => {
      showToast(`Añadida a la cola: ${track.title}`);
    },
    [showToast],
  );

  const recentTracks = tracks.slice(0, 20);

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex shrink-0 items-center justify-between bg-base px-4 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
        <h1 className="text-2xl font-bold text-white">Inicio</h1>
        <ImportButton
          variant="icon"
          label="Importar canciones MP3"
          onImported={handleImported}
        />
      </header>

      <div className="scroll-area min-h-0 flex-1 pb-6">
        {/* Acceso directo a la biblioteca */}
      <div className="px-4 pb-5">
        <Link
          href="/library"
          className="flex min-h-[56px] items-center gap-3 rounded-md bg-surface px-3 py-2.5 transition-colors active:bg-surface-hover"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-accent/15 text-accent">
            <Library size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">Tu biblioteca</p>
            <p className="truncate text-xs text-muted">
              {loading
                ? 'Cargando…'
                : `${tracks.length} ${tracks.length === 1 ? 'canción' : 'canciones'} disponibles sin conexión`}
            </p>
          </div>
          <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden="true" />
        </Link>
      </div>

      {!loading && tracks.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface text-muted">
            <Music2 size={32} aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-white">Añade tu música local</h2>
          <p className="mt-1 mb-6 max-w-xs text-sm text-muted">
            Selecciona tus archivos MP3 desde el dispositivo para empezar a reproducir.
          </p>
          <ImportButton
            variant="primary"
            label="Importar archivos MP3"
            onImported={handleImported}
          />
        </div>
      ) : (
        <section aria-label="Añadidas recientemente">
          <div className="flex items-center justify-between px-4 pb-2">
            <h2 className="text-base font-bold text-white">Añadidas recientemente</h2>
            {tracks.length > recentTracks.length && (
              <Link
                href="/library"
                className="flex min-h-[44px] items-center px-2 text-xs font-medium text-muted active:text-white"
              >
                Ver todas
              </Link>
            )}
          </div>

          <ul className="touch-pan-y divide-y divide-white/[0.04]">
            {recentTracks.map((track) => (
              <li key={track.id}>
                <TrackRow
                  track={track}
                  onPlay={handlePlayTrack}
                  onQueued={handleQueued}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>

      <StatusToast message={toast} />
    </div>
  );
}
