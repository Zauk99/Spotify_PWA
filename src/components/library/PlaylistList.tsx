'use client';

import Link from 'next/link';
import { ListMusic, Play, Plus } from 'lucide-react';
import type { Playlist } from '@/types/music';
import TrackCover from '@/components/player/TrackCover';

interface PlaylistListProps {
  playlists: Playlist[];
  onCreateClick: () => void;
  onPlayPlaylist: (playlist: Playlist) => void;
}

export default function PlaylistList({
  playlists,
  onCreateClick,
  onPlayPlaylist,
}: PlaylistListProps) {
  return (
    <section aria-label="Playlists" className="px-4 pb-4">
      <button
        type="button"
        onClick={onCreateClick}
        className="mb-2 flex min-h-[56px] w-full items-center gap-3 rounded-md border border-border-subtle bg-surface px-3 py-2 text-left transition-colors active:bg-surface-hover"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-border-subtle bg-elevated text-primary">
          <Plus size={22} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-primary">Crear playlist</p>
          <p className="truncate text-xs text-muted">Organiza tus canciones locales</p>
        </div>
      </button>

      {playlists.length > 0 && (
        <ul className="divide-y divide-border-subtle">
          {playlists.map((pl) => {
            const firstTrackId = pl.trackIds[0];
            return (
              <li key={pl.id}>
                <Link
                  href={`/library/${pl.id}`}
                  className="flex min-h-[60px] items-center gap-3 py-2 active:bg-surface-hover"
                >
                  {firstTrackId ? (
                    <TrackCover trackId={firstTrackId} className="h-12 w-12" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-elevated text-muted">
                      <ListMusic size={22} aria-hidden="true" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-primary">{pl.name}</p>
                    <p className="truncate text-xs text-muted">
                      Playlist • {pl.trackIds.length}{' '}
                      {pl.trackIds.length === 1 ? 'canción' : 'canciones'}
                    </p>
                  </div>

                  {pl.trackIds.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onPlayPlaylist(pl);
                      }}
                      aria-label={`Reproducir ${pl.name}`}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-accent active:scale-90"
                    >
                      <Play size={20} fill="currentColor" aria-hidden="true" />
                    </button>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
