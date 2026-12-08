'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import { getAllTrackSummaries } from '@/lib/db';
import {
  groupTracksByArtist,
  normalizeKey,
  type ArtistGroup,
} from '@/lib/metadataParser';

interface SmartArtistPickerProps {
  selectedArtistKey: string | null;
  onSelectArtist: (artist: { key: string; name: string }) => void;
}

export default function SmartArtistPicker({
  selectedArtistKey,
  onSelectArtist,
}: SmartArtistPickerProps) {
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    getAllTrackSummaries()
      .then((list) => {
        if (active) setTracks(list);
      })
      .catch((err) => console.error('[SmartArtistPicker] Error:', err));
    return () => {
      active = false;
    };
  }, []);

  const artists = useMemo<ArtistGroup[]>(() => {
    const groups = groupTracksByArtist(tracks);
    return groups.sort(
      (a, b) =>
        b.tracks.length - a.tracks.length ||
        a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }),
    );
  }, [tracks]);

  const filtered = useMemo(() => {
    const q = normalizeKey(query);
    if (!q) return artists;
    return artists.filter((a) => a.key.includes(q));
  }, [artists, query]);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="smart-artist-q" className="block text-xs font-medium text-muted">
        Selecciona el artista
      </label>

      <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3">
        <Search size={16} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          id="smart-artist-q"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar artista en tu biblioteca…"
          className="min-h-[40px] min-w-0 flex-1 bg-transparent text-base text-primary placeholder:text-muted/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
      </div>

      <div className="scroll-area max-h-40 rounded-xl border border-border-subtle bg-surface p-1">
        {artists.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-muted">
            Importa canciones MP3 primero para detectar artistas.
          </p>
        ) : filtered.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-muted">
            Ningún artista coincide con la búsqueda.
          </p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {filtered.map((artist) => {
              const selected = selectedArtistKey === artist.key;
              return (
                <li key={artist.key}>
                  <button
                    type="button"
                    onClick={() => onSelectArtist({ key: artist.key, name: artist.name })}
                    className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                      selected
                        ? 'bg-accent/15 font-semibold text-accent'
                        : 'text-primary active:bg-surface-hover'
                    }`}
                  >
                    <span className="truncate">{artist.name}</span>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs tabular-nums text-muted">
                      {artist.tracks.length}{' '}
                      {artist.tracks.length === 1 ? 'canción' : 'canciones'}
                      {selected && <Check size={15} className="text-accent" aria-hidden="true" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
