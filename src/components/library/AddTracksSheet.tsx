'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, Search, X } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import {
  addTrackToPlaylist,
  getAllTrackSummaries,
  removeTrackFromPlaylist,
} from '@/lib/db';
import TrackCover from '@/components/player/TrackCover';

interface AddTracksSheetProps {
  open: boolean;
  playlistId: string;
  trackIds: string[];
  onClose: () => void;
  onTrackToggled: (trackId: string, added: boolean) => void;
}

const subscribeNoop = () => () => {};

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export default function AddTracksSheet({
  open,
  playlistId,
  trackIds,
  onClose,
  onTrackToggled,
}: AddTracksSheetProps) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [allTracks, setAllTracks] = useState<TrackSummary[]>([]);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    getAllTrackSummaries()
      .then((list) => {
        if (active) setAllTracks(list);
      })
      .catch((err) => console.error('[AddTracksSheet] Error leyendo tracks:', err));

    return () => {
      active = false;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [open]);

  const filteredTracks = useMemo(() => {
    const terms = normalize(query.trim()).split(/\s+/).filter(Boolean);
    if (terms.length === 0) return allTracks;
    return allTracks.filter((t) => {
      const hay = normalize(`${t.title} ${t.artist} ${t.album}`);
      return terms.every((term) => hay.includes(term));
    });
  }, [allTracks, query]);

  if (!isClient) return null;

  const handleToggle = async (trackId: string) => {
    if (busyId === trackId) return;
    setBusyId(trackId);
    const exists = trackIds.includes(trackId);
    try {
      if (exists) {
        await removeTrackFromPlaylist(playlistId, trackId);
        onTrackToggled(trackId, false);
      } else {
        await addTrackToPlaylist(playlistId, trackId);
        onTrackToggled(trackId, true);
      }
    } finally {
      setBusyId(null);
    }
  };

  return createPortal(
    <div
      aria-hidden={!open}
      className={`fixed inset-x-0 top-0 bottom-edge z-[100] ${open ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      <div
        onClick={onClose}
        className="absolute inset-0 touch-none overscroll-none bg-black/60 transition-opacity duration-300"
        style={{ opacity: open ? 1 : 0 }}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Añadir canciones a la playlist"
        className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-2xl border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition-transform duration-300"
        style={{
          transform: open ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <header className="shrink-0 border-b border-[var(--border-subtle)] px-4 pb-3 pt-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Añadir canciones
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--text-secondary)] active:text-[var(--text-primary)]"
            >
              <X size={22} aria-hidden="true" />
            </button>
          </div>

          {allTracks.length > 0 && (
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3">
              <Search size={18} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filtrar canciones…"
                aria-label="Filtrar canciones para añadir"
                className="min-h-[40px] min-w-0 flex-1 bg-transparent text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
          )}
        </header>

        <div className="scroll-area flex-1 px-4 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {allTracks.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
              No hay canciones importadas en tu biblioteca todavía.
            </p>
          ) : filteredTracks.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
              Sin coincidencias para &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5 py-1">
              {filteredTracks.map((track) => {
                const included = trackIds.includes(track.id);
                return (
                  <li
                    key={track.id}
                    className="flex min-h-[58px] items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                  >
                    <TrackCover trackId={track.id} className="h-11 w-11 rounded-lg border border-border-subtle" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {track.title}
                      </p>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {track.artist}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === track.id}
                      onClick={() => void handleToggle(track.id)}
                      aria-label={included ? `Quitar ${track.title}` : `Añadir ${track.title}`}
                      className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl active:scale-90 ${
                        included ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {included ? (
                        <Check size={22} aria-hidden="true" />
                      ) : (
                        <Plus size={22} aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
