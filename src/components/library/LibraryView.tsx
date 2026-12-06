'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Music2, Play, Shuffle } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import { getAllTrackSummaries } from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import type { ImportProgress } from '@/lib/importer';
import { usePlayerStore } from '@/store/usePlayerStore';
import ImportButton from './ImportButton';
import StatusToast from './StatusToast';
import TrackRow from './TrackRow';

export default function LibraryView() {
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const shuffle = usePlayerStore((s) => s.shuffle);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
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
        console.error('[LibraryView] Error leyendo IndexedDB:', err);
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

  const handlePlayAll = () => {
    if (tracks.length === 0) return;
    initAudioController();
    void setContextQueue(
      tracks.map((t) => t.id),
      0,
    );
  };

  const handleQueued = useCallback(
    (track: TrackSummary) => {
      showToast(`Añadida a la cola: ${track.title}`);
    },
    [showToast],
  );

  return (
    <div className="relative flex min-h-full flex-col pb-6">
      {/* Cabecera */}
      <header className="sticky top-0 z-10 flex items-center justify-between bg-base/95 px-4 py-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold text-white">Tu biblioteca</h1>
          <p className="text-xs text-muted">
            {loading
              ? 'Cargando…'
              : `${tracks.length} ${tracks.length === 1 ? 'canción local' : 'canciones locales'}`}
          </p>
        </div>

        <ImportButton
          variant="icon"
          label="Importar canciones MP3"
          onImported={handleImported}
          onProgress={setProgress}
        />
      </header>

      {/* Progreso de importación */}
      {progress && progress.total > 0 && (
        <div className="mx-4 mb-2 rounded-md bg-surface px-3 py-2 text-xs text-muted">
          <p className="truncate">
            Importando {Math.min(progress.completed + 1, progress.total)} de {progress.total}
            {progress.currentFileName ? ` · ${progress.currentFileName}` : ''}
          </p>
        </div>
      )}

      {/* Controles rápidos de reproducción */}
      {tracks.length > 0 && (
        <div className="flex items-center justify-between px-4 pb-3 pt-1">
          <p className="text-xs text-muted">Desliza a la derecha para encolar</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label={shuffle ? 'Desactivar modo aleatorio' : 'Activar modo aleatorio'}
              aria-pressed={shuffle}
              className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-transform active:scale-90 ${
                shuffle ? 'text-accent' : 'text-muted'
              }`}
            >
              <Shuffle size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handlePlayAll}
              aria-label="Reproducir biblioteca"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-accent text-black transition-transform active:scale-90"
            >
              <Play size={22} fill="currentColor" className="translate-x-[1px]" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Listado o estado vacío */}
      {!loading && tracks.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface text-muted">
            <Music2 size={32} aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-white">Tu biblioteca está vacía</h2>
          <p className="mt-1 mb-6 max-w-xs text-sm text-muted">
            Importa tus archivos MP3 locales para escucharlos sin conexión y sin anuncios.
          </p>
          <ImportButton
            variant="primary"
            label="Importar archivos MP3"
            onImported={handleImported}
            onProgress={setProgress}
          />
        </div>
      ) : (
        <ul className="touch-pan-y divide-y divide-white/[0.04]">
          {tracks.map((track) => (
            <li key={track.id}>
              <TrackRow
                track={track}
                onPlay={handlePlayTrack}
                onQueued={handleQueued}
              />
            </li>
          ))}
        </ul>
      )}

      <StatusToast message={toast} />
    </div>
  );
}
