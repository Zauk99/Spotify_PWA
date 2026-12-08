'use client';

import { ChevronRight, User } from 'lucide-react';
import type { ArtistGroup } from '@/lib/metadataParser';
import { artistHref } from '@/lib/navigation';
import ClientLink from '@/components/navigation/ClientLink';
import TrackCover from '@/components/player/TrackCover';

interface ArtistListProps {
  artists: ArtistGroup[];
}

export default function ArtistList({ artists }: ArtistListProps) {
  if (artists.length === 0) {
    return (
      <p className="px-6 py-12 text-center text-sm text-muted">
        Aún no hay artistas en tu biblioteca. Importa tus archivos MP3 para verlos aquí.
      </p>
    );
  }

  return (
    <section aria-label="Artistas" className="px-4 pb-4">
      <ul className="divide-y divide-border-subtle">
        {artists.map((artist) => (
          <li key={artist.key}>
            <ClientLink
              href={artistHref(artist.key)}
              className="flex min-h-[64px] items-center gap-3 py-2 transition-colors active:bg-surface-hover"
            >
              {artist.coverTrackId ? (
                <TrackCover
                  trackId={artist.coverTrackId}
                  className="h-12 w-12 rounded-2xl border border-border-subtle"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-border-subtle bg-elevated text-muted">
                  <User size={22} aria-hidden="true" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-primary">
                  {artist.name}
                </p>
                <p className="truncate text-xs tabular-nums text-muted">
                  Artista · {artist.tracks.length}{' '}
                  {artist.tracks.length === 1 ? 'canción' : 'canciones'}
                </p>
              </div>

              <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
            </ClientLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
