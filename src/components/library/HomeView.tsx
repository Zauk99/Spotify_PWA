'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Library, ListMusic, Sparkles } from 'lucide-react';
import type { Playlist, TrackSummary } from '@/types/music';
import {
  getAllPlaylists,
  getAllTrackSummaries,
  getTrackIdsWithCover,
  resolvePlaylistTracks,
} from '@/lib/db';
import { formatImportResultToast, type ImportBatchResult } from '@/lib/importer';
import { useStatusToast } from '@/hooks/useStatusToast';
import TrackCover from '@/components/player/TrackCover';
import ImportButton from './ImportButton';
import StatusToast from './StatusToast';

export default function HomeView() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [coverIds, setCoverIds] = useState<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const { toast, showToast } = useStatusToast();

  useEffect(() => {
    let active = true;
    Promise.all([getAllPlaylists(), getAllTrackSummaries(), getTrackIdsWithCover()])
      .then(([playlistList, trackList, covers]) => {
        if (!active) return;
        setPlaylists(playlistList);
        setTracks(trackList);
        setCoverIds(covers);
      })
      .catch((err) => console.error('[HomeView] Error leyendo IndexedDB:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleImported = useCallback(
    (result: ImportBatchResult) => {
      if (result.imported.length > 0) {
        setTracks((prev) => [...[...result.imported].reverse(), ...prev]);
        getTrackIdsWithCover()
          .then((covers) => setCoverIds(covers))
          .catch(() => {});
      }
      showToast(formatImportResultToast(result));
    },
    [showToast],
  );

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex shrink-0 items-center justify-between border-b border-border-subtle bg-base px-4 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
        <h1 className="text-2xl font-bold text-primary">Inicio</h1>
        <ImportButton
          variant="icon"
          label="Importar canciones MP3"
          onImported={handleImported}
          onNotify={showToast}
        />
      </header>

      <div className="scroll-area min-h-0 flex-1 pb-36">
        {loading ? (
          <p className="px-4 py-4 text-sm text-muted">Cargando…</p>
        ) : playlists.length > 0 ? (
          <section aria-label="Tus playlists" className="px-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              {playlists.map((pl) => {
                const resolved = resolvePlaylistTracks(pl, tracks);
                const coverTrackId =
                  resolved.find((t) => coverIds.has(t.id))?.id ?? resolved[0]?.id;
                const isSmart = Boolean(pl.smartRule);

                return (
                  <Link
                    key={pl.id}
                    href={`/library/${pl.id}`}
                    className="flex flex-col rounded-md border border-border-subtle bg-surface p-3 transition-colors active:bg-surface-hover"
                  >
                    <div className="relative mb-2.5 aspect-square w-full overflow-hidden rounded bg-elevated">
                      {coverTrackId ? (
                        <TrackCover
                          trackId={coverTrackId}
                          className="h-full w-full rounded-none"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted">
                          <ListMusic size={32} aria-hidden="true" />
                        </div>
                      )}
                      {isSmart && (
                        <span
                          aria-label="Playlist inteligente"
                          className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-base/85 px-2 py-0.5 text-[10px] font-semibold text-accent"
                        >
                          <Sparkles size={10} aria-hidden="true" />
                          Auto
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm font-semibold text-primary">{pl.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {resolved.length}{' '}
                      {resolved.length === 1 ? 'canción' : 'canciones'}
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : (
          <div className="px-4 pt-2">
            <Link
              href="/library"
              className="flex min-h-[72px] items-center gap-3 rounded-md border border-border-subtle bg-surface p-4 transition-colors active:bg-surface-hover"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-accent/15 text-accent">
                <Library size={22} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-primary">Tu biblioteca</p>
                <p className="truncate text-xs text-muted">
                  {tracks.length}{' '}
                  {tracks.length === 1
                    ? 'canción local disponible'
                    : 'canciones locales disponibles'}{' '}
                  · Crea tu primera playlist
                </p>
              </div>
              <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>

      <StatusToast message={toast} />
    </div>
  );
}
