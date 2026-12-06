'use client';

import { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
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

export default function AddTracksSheet({
  open,
  playlistId,
  trackIds,
  onClose,
  onTrackToggled,
}: AddTracksSheetProps) {
  const [allTracks, setAllTracks] = useState<TrackSummary[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getAllTrackSummaries()
      .then((list) => {
        if (active) setAllTracks(list);
      })
      .catch((err) => console.error('[AddTracksSheet] Error leyendo tracks:', err));
    return () => {
      active = false;
    };
  }, [open]);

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

  return (
    <div
      aria-hidden={!open}
      className={`fixed inset-0 z-[60] ${open ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60 transition-opacity duration-300"
        style={{ opacity: open ? 1 : 0 }}
      />

      <section
        aria-label="Añadir canciones a la playlist"
        className="absolute inset-x-0 bottom-0 flex max-h-[82dvh] flex-col rounded-t-2xl border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)] text-primary transition-transform duration-300"
        style={{
          transform: open ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border-subtle px-4 py-3">
          <h2 className="text-base font-bold">Añadir canciones</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-muted active:text-primary"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </header>

        <div className="scroll-area flex-1 px-4 py-2">
          {allTracks.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              No hay canciones importadas en tu biblioteca todavía.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {allTracks.map((track) => {
                const included = trackIds.includes(track.id);
                return (
                  <li key={track.id} className="flex min-h-[58px] items-center gap-3 py-1.5">
                    <TrackCover trackId={track.id} className="h-11 w-11" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-primary">{track.title}</p>
                      <p className="truncate text-xs text-muted">{track.artist}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === track.id}
                      onClick={() => void handleToggle(track.id)}
                      aria-label={included ? `Quitar ${track.title}` : `Añadir ${track.title}`}
                      className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full active:scale-90 ${
                        included ? 'text-accent' : 'text-primary'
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
    </div>
  );
}
