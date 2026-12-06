'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Library, ListMusic } from 'lucide-react';
import type { Playlist } from '@/types/music';
import { getAllPlaylists, getTrackCount } from '@/lib/db';
import { formatImportResultToast, type ImportBatchResult } from '@/lib/importer';
import { useStatusToast } from '@/hooks/useStatusToast';
import TrackCover from '@/components/player/TrackCover';
import ImportButton from './ImportButton';
import StatusToast from './StatusToast';

export default function HomeView() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [trackCount, setTrackCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const { toast, showToast } = useStatusToast();

  useEffect(() => {
    let active = true;
    Promise.all([getAllPlaylists(), getTrackCount()])
      .then(([playlistList, count]) => {
        if (!active) return;
        setPlaylists(playlistList);
        setTrackCount(count);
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
        setTrackCount((prev) => prev + result.imported.length);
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
        />
      </header>

      <div className="scroll-area min-h-0 flex-1 pb-36">
        {loading ? (
          <p className="px-4 py-4 text-sm text-muted">Cargando…</p>
        ) : playlists.length > 0 ? (
          <section aria-label="Tus playlists" className="px-4 pt-1">
            <div className="grid grid-cols-2 gap-3">
              {playlists.map((pl) => {
                const firstTrackId = pl.trackIds[0];
                return (
                  <Link
                    key={pl.id}
                    href={`/library/${pl.id}`}
                    className="flex flex-col rounded-md border border-border-subtle bg-surface p-3 transition-colors active:bg-surface-hover"
                  >
                    <div className="mb-2.5 aspect-square w-full overflow-hidden rounded bg-elevated">
                      {firstTrackId ? (
                        <TrackCover trackId={firstTrackId} className="h-full w-full rounded-none" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted">
                          <ListMusic size={32} aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <p className="truncate text-sm font-semibold text-primary">{pl.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {pl.trackIds.length}{' '}
                      {pl.trackIds.length === 1 ? 'canción' : 'canciones'}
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
                  {trackCount} {trackCount === 1 ? 'canción local disponible' : 'canciones locales disponibles'} · Crea tu primera playlist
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
