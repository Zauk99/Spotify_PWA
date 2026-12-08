'use client';

import { ListMusic, Play, Plus, Sparkles } from 'lucide-react';
import type { Playlist, TrackSummary } from '@/types/music';
import { resolvePlaylistTracks } from '@/lib/db';
import { playlistHref } from '@/lib/navigation';
import ClientLink from '@/components/navigation/ClientLink';
import TrackCover from '@/components/player/TrackCover';

interface PlaylistListProps {
  playlists: Playlist[];
  allTracks: TrackSummary[];
  coverIds?: ReadonlySet<string>;
  onCreateClick: () => void;
  onPlayPlaylist: (playlist: Playlist, resolvedIds: string[]) => void;
}

export default function PlaylistList({
  playlists,
  allTracks,
  coverIds,
  onCreateClick,
  onPlayPlaylist,
}: PlaylistListProps) {
  return (
    <section aria-label="Playlists" className="px-4 pb-4">
      <button
        type="button"
        onClick={onCreateClick}
        className="mb-2.5 flex min-h-[56px] w-full items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-left transition-colors active:bg-surface-hover"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-primary">
          <Plus size={22} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-primary">Crear playlist</p>
          <p className="truncate text-xs text-muted">Manual o inteligente por artista</p>
        </div>
      </button>

      {playlists.length > 0 && (
        <ul className="divide-y divide-border-subtle">
          {playlists.map((pl) => {
            const resolved = resolvePlaylistTracks(pl, allTracks);
            const coverTrackId =
              resolved.find((t) => !coverIds || coverIds.has(t.id))?.id ??
              resolved[0]?.id;
            const isSmart = Boolean(pl.smartRule);

            return (
              <li key={pl.id}>
                <ClientLink
                  href={playlistHref(pl.id)}
                  className="flex min-h-[60px] items-center gap-3 py-2 active:bg-surface-hover"
                >
                  {coverTrackId ? (
                    <TrackCover trackId={coverTrackId} className="h-12 w-12 rounded-xl border border-border-subtle" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-muted">
                      <ListMusic size={22} aria-hidden="true" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-medium text-primary">{pl.name}</p>
                      {isSmart && (
                        <Sparkles
                          size={13}
                          className="shrink-0 text-accent"
                          aria-label="Playlist inteligente"
                        />
                      )}
                    </div>
                    <p className="truncate text-xs tabular-nums text-muted">
                      {isSmart ? 'Auto' : 'Playlist'} · {resolved.length}{' '}
                      {resolved.length === 1 ? 'canción' : 'canciones'}
                    </p>
                  </div>

                  {resolved.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onPlayPlaylist(
                          pl,
                          resolved.map((t) => t.id),
                        );
                      }}
                      aria-label={`Reproducir ${pl.name}`}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-accent active:scale-90"
                    >
                      <Play size={19} fill="currentColor" aria-hidden="true" />
                    </button>
                  )}
                </ClientLink>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
