'use client';

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import { getAllTrackSummaries } from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import { useStatusToast } from '@/hooks/useStatusToast';
import { usePlayerStore } from '@/store/usePlayerStore';
import StatusToast from './StatusToast';
import TrackRow from './TrackRow';

/** Máximo de filas con carátula en el DOM (mobile-60fps-motion). */
const MAX_RESULTS = 100;

/** Minúsculas y sin tildes para comparar "Canción" con "cancion". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

interface IndexedTrack {
  track: TrackSummary;
  haystack: string;
}

export default function SearchView() {
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const { toast, showToast, dismissToast } = useStatusToast();
  const setContextQueue = usePlayerStore((s) => s.setContextQueue);

  useEffect(() => {
    let active = true;
    getAllTrackSummaries()
      .then((list) => {
        if (active) setTracks(list);
      })
      .catch((err) => console.error('[SearchView] Error leyendo IndexedDB:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const index = useMemo<IndexedTrack[]>(
    () =>
      tracks.map((track) => ({
        track,
        haystack: normalize(`${track.title} ${track.artist} ${track.album}`),
      })),
    [tracks],
  );

  const trimmed = deferredQuery.trim();
  const matches = useMemo(() => {
    const terms = normalize(trimmed).split(/\s+/).filter(Boolean);
    if (terms.length === 0) return [];
    return index
      .filter(({ haystack }) => terms.every((term) => haystack.includes(term)))
      .map(({ track }) => track);
  }, [index, trimmed]);

  const visible = matches.slice(0, MAX_RESULTS);

  const handlePlay = useCallback(
    (trackId: string) => {
      const startIndex = visible.findIndex((t) => t.id === trackId);
      if (startIndex < 0) return;
      initAudioController();
      void setContextQueue(
        visible.map((t) => t.id),
        startIndex,
        `Búsqueda: "${trimmed}"`,
      );
    },
    [visible, setContextQueue, trimmed],
  );

  const handleQueued = useCallback(
    (track: TrackSummary) => showToast(`Añadida a la cola: ${track.title}`),
    [showToast],
  );

  return (
    <div className="relative flex h-full flex-col">
      <header className="shrink-0 border-b border-border-subtle bg-base px-4 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
        <h1 className="mb-3 text-2xl font-bold tracking-tight text-primary">Buscar</h1>
        <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface pl-3 text-primary">
          <Search size={20} className="shrink-0 text-muted" aria-hidden="true" />
          {/* text-base (16px) evita el zoom automático de iOS Safari al enfocar */}
          <input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="¿Qué quieres escuchar?"
            aria-label="Buscar por título, artista o álbum"
            className="min-h-[44px] min-w-0 flex-1 bg-transparent text-base font-medium text-primary placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Borrar búsqueda"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-muted active:scale-90 active:text-primary"
            >
              <X size={20} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <div className="scroll-area min-h-0 flex-1 pb-36">
        {loading ? (
          <p className="px-4 py-6 text-sm text-muted">Cargando biblioteca…</p>
        ) : tracks.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted">
            Todavía no hay canciones. Importa tus MP3 desde Inicio o Biblioteca.
          </p>
        ) : trimmed === '' ? (
          <p className="px-6 py-12 text-center text-sm tabular-nums text-muted">
            Busca entre tus {tracks.length} canciones locales por título, artista o álbum.
          </p>
        ) : matches.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="truncate text-base font-semibold text-primary">
              No hay resultados para &ldquo;{trimmed}&rdquo;
            </p>
            <p className="mt-1 text-sm text-muted">Prueba con otras palabras o revisa la ortografía.</p>
          </div>
        ) : (
          <>
            <p className="px-4 pb-2 pt-2 text-xs tabular-nums text-muted">
              {matches.length > MAX_RESULTS
                ? `Mostrando ${MAX_RESULTS} de ${matches.length} resultados`
                : `${matches.length} ${matches.length === 1 ? 'resultado' : 'resultados'}`}
            </p>
            <ul className="touch-pan-y divide-y divide-border-subtle">
              {visible.map((track) => (
                <li key={track.id}>
                  <TrackRow track={track} onPlay={handlePlay} onQueued={handleQueued} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <StatusToast message={toast} onDismiss={dismissToast} />
    </div>
  );
}

