'use client';

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Disc3, ListMusic, Search, User, X } from 'lucide-react';
import type { Playlist, TrackSummary } from '@/types/music';
import { getAllPlaylists, getAllTrackSummaries } from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import { encodeRouteKey, groupTracksByAlbum, groupTracksByArtist } from '@/lib/metadataParser';
import { pushNav } from '@/lib/navigation';
import { useStatusToast } from '@/hooks/useStatusToast';
import { useTrackDeleted } from '@/hooks/useTrackDeleted';
import { usePlayerStore } from '@/store/usePlayerStore';
import StatusToast from './StatusToast';
import TrackRow from './TrackRow';
import { SearchEntityRow, SearchSection } from './SearchSections';

/** Máximo de filas con carátula en el DOM (mobile-60fps-motion). */
const MAX_RESULTS = 100;
/** Elementos por sección en el modo "Todo". */
const PREVIEW_COUNT = 4;

type SearchFilter = 'all' | 'tracks' | 'artists' | 'albums' | 'playlists';

const FILTERS: { id: SearchFilter; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'tracks', label: 'Canciones' },
  { id: 'artists', label: 'Artistas' },
  { id: 'albums', label: 'Álbumes' },
  { id: 'playlists', label: 'Playlists' },
];

/** Minúsculas y sin tildes para comparar "Canción" con "cancion". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function matchesAll(haystack: string, terms: string[]): boolean {
  return terms.every((term) => haystack.includes(term));
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function SearchView() {
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const deferredQuery = useDeferredValue(query);
  const { toast, showToast, dismissToast } = useStatusToast();
  const setContextQueue = usePlayerStore((s) => s.setContextQueue);

  useEffect(() => {
    let active = true;
    Promise.all([getAllTrackSummaries(), getAllPlaylists()])
      .then(([list, pls]) => {
        if (!active) return;
        setTracks(list);
        setPlaylists(pls);
      })
      .catch((err) => console.error('[SearchView] Error leyendo IndexedDB:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useTrackDeleted((id) => setTracks((prev) => prev.filter((t) => t.id !== id)));

  const artists = useMemo(() => groupTracksByArtist(tracks), [tracks]);
  const albums = useMemo(() => groupTracksByAlbum(tracks), [tracks]);

  const trimmed = deferredQuery.trim();
  const results = useMemo(() => {
    const terms = normalize(trimmed).split(/\s+/).filter(Boolean);
    if (terms.length === 0) return null;
    return {
      tracks: tracks.filter((t) => matchesAll(normalize(`${t.title} ${t.artist} ${t.album}`), terms)),
      artists: artists.filter((a) => matchesAll(normalize(a.name), terms)),
      albums: albums.filter((a) => matchesAll(normalize(`${a.name} ${a.primaryArtist}`), terms)),
      playlists: playlists.filter((p) => matchesAll(normalize(p.name), terms)),
    };
  }, [tracks, artists, albums, playlists, trimmed]);

  const show = (kind: Exclude<SearchFilter, 'all'>) => filter === 'all' || filter === kind;
  const limit = (list: unknown[], kind: Exclude<SearchFilter, 'all'>) =>
    filter === 'all' ? PREVIEW_COUNT : kind === 'tracks' ? MAX_RESULTS : list.length;

  const visibleTracks = useMemo(
    () => (results ? results.tracks.slice(0, filter === 'all' ? PREVIEW_COUNT : MAX_RESULTS) : []),
    [results, filter],
  );

  const handlePlay = useCallback(
    (trackId: string) => {
      const startIndex = visibleTracks.findIndex((t) => t.id === trackId);
      if (startIndex < 0) return;
      initAudioController();
      void setContextQueue(visibleTracks.map((t) => t.id), startIndex, `Búsqueda: "${trimmed}"`);
    },
    [visibleTracks, setContextQueue, trimmed],
  );

  const total = results
    ? (show('tracks') ? results.tracks.length : 0) +
      (show('artists') ? results.artists.length : 0) +
      (show('albums') ? results.albums.length : 0) +
      (show('playlists') ? results.playlists.length : 0)
    : 0;

  const seeAll = (kind: Exclude<SearchFilter, 'all'>, count: number) =>
    filter === 'all' && count > PREVIEW_COUNT ? () => setFilter(kind) : undefined;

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
            aria-label="Buscar canciones, artistas, álbumes o playlists"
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
        <div role="tablist" aria-label="Filtrar resultados" className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`min-h-[40px] shrink-0 rounded-xl border px-4 text-xs font-semibold active:scale-95 ${
                filter === f.id
                  ? 'border-accent bg-accent text-accent-foreground'
                  : 'border-border-subtle bg-surface text-primary'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      <div className="scroll-area min-h-0 flex-1 pb-36">
        {loading ? (
          <p className="px-4 py-6 text-sm text-muted">Cargando biblioteca…</p>
        ) : tracks.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted">
            Todavía no hay canciones. Importa tus MP3 desde Inicio o Biblioteca.
          </p>
        ) : !results ? (
          <p className="px-6 py-12 text-center text-sm tabular-nums text-muted">
            Busca entre tus {tracks.length} canciones, artistas, álbumes y playlists locales.
          </p>
        ) : total === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="truncate text-base font-semibold text-primary">
              No hay resultados para &ldquo;{trimmed}&rdquo;
            </p>
            <p className="mt-1 text-sm text-muted">Prueba con otras palabras o cambia el filtro.</p>
          </div>
        ) : (
          <>
            {show('artists') && results.artists.length > 0 && (
              <SearchSection title="Artistas" count={results.artists.length} onSeeAll={seeAll('artists', results.artists.length)}>
                {results.artists.slice(0, limit(results.artists, 'artists')).map((a) => (
                  <SearchEntityRow
                    key={a.key}
                    icon={<User size={20} />}
                    title={a.name}
                    subtitle={plural(a.tracks.length, 'canción', 'canciones')}
                    onOpen={() => pushNav({ type: 'artist', routeKey: encodeRouteKey(a.key) })}
                  />
                ))}
              </SearchSection>
            )}
            {show('albums') && results.albums.length > 0 && (
              <SearchSection title="Álbumes" count={results.albums.length} onSeeAll={seeAll('albums', results.albums.length)}>
                {results.albums.slice(0, limit(results.albums, 'albums')).map((a) => (
                  <SearchEntityRow
                    key={a.key}
                    icon={<Disc3 size={20} />}
                    title={a.name}
                    subtitle={`${a.primaryArtist} · ${plural(a.tracks.length, 'canción', 'canciones')}`}
                    onOpen={() => pushNav({ type: 'album', routeKey: encodeRouteKey(a.key) })}
                  />
                ))}
              </SearchSection>
            )}
            {show('playlists') && results.playlists.length > 0 && (
              <SearchSection title="Playlists" count={results.playlists.length} onSeeAll={seeAll('playlists', results.playlists.length)}>
                {results.playlists.slice(0, limit(results.playlists, 'playlists')).map((p) => (
                  <SearchEntityRow
                    key={p.id}
                    icon={<ListMusic size={20} />}
                    title={p.name}
                    subtitle={p.smartRule ? 'Playlist inteligente' : plural(p.trackIds.length, 'canción', 'canciones')}
                    onOpen={() => pushNav({ type: 'playlist', playlistId: p.id })}
                  />
                ))}
              </SearchSection>
            )}
            {show('tracks') && results.tracks.length > 0 && (
              <SearchSection title="Canciones" count={results.tracks.length} onSeeAll={seeAll('tracks', results.tracks.length)}>
                <ul className="touch-pan-y divide-y divide-border-subtle">
                  {visibleTracks.map((track) => (
                    <li key={track.id}>
                      <TrackRow
                        track={track}
                        onPlay={handlePlay}
                        onQueued={(t) => showToast(`Añadida a la cola: ${t.title}`)}
                        onNotify={showToast}
                      />
                    </li>
                  ))}
                </ul>
                {filter === 'tracks' && results.tracks.length > MAX_RESULTS && (
                  <p className="px-4 pt-2 text-xs tabular-nums text-muted">
                    Mostrando {MAX_RESULTS} de {results.tracks.length} resultados
                  </p>
                )}
              </SearchSection>
            )}
          </>
        )}
      </div>

      <StatusToast message={toast} onDismiss={dismissToast} />
    </div>
  );
}
