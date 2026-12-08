'use client';

import { Disc3 } from 'lucide-react';
import type { AlbumGroup } from '@/lib/metadataParser';
import { albumHref } from '@/lib/navigation';
import ClientLink from '@/components/navigation/ClientLink';
import TrackCover from '@/components/player/TrackCover';

interface AlbumListProps {
  albums: AlbumGroup[];
}

export default function AlbumList({ albums }: AlbumListProps) {
  if (albums.length === 0) {
    return (
      <p className="px-6 py-12 text-center text-sm text-muted">
        Aún no hay álbumes en tu biblioteca. Importa tus archivos MP3 para verlos aquí.
      </p>
    );
  }

  return (
    <section aria-label="Álbumes" className="px-4 pb-4 pt-1">
      <div className="grid grid-cols-2 gap-3">
        {albums.map((album) => (
          <ClientLink
            key={album.key}
            href={albumHref(album.key)}
            className="flex flex-col rounded-2xl border border-border-subtle bg-surface p-3 transition-colors active:bg-surface-hover"
          >
            <div className="mb-2.5 aspect-square w-full overflow-hidden rounded-xl border border-border-subtle bg-elevated">
              {album.coverTrackId ? (
                <TrackCover
                  trackId={album.coverTrackId}
                  className="h-full w-full rounded-none"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted">
                  <Disc3 size={34} aria-hidden="true" />
                </div>
              )}
            </div>

            <p className="truncate text-sm font-semibold text-primary">{album.name}</p>
            <p className="mt-0.5 truncate text-xs tabular-nums text-muted">
              {album.primaryArtist} · {album.tracks.length}{' '}
              {album.tracks.length === 1 ? 'canción' : 'canciones'}
            </p>
          </ClientLink>
        ))}
      </div>
    </section>
  );
}
