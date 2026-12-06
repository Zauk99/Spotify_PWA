'use client';

import { X } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import TrackCover from './TrackCover';

interface QueueRowProps {
  trackId: string;
  track?: TrackSummary;
  onPlay: () => void;
  onRemove?: () => void;
}

export default function QueueRow({ trackId, track, onPlay, onRemove }: QueueRowProps) {
  return (
    <li className="flex items-center gap-2">
      <button
        type="button"
        onClick={onPlay}
        className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-1.5 text-left active:opacity-75"
      >
        <TrackCover trackId={trackId} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">
            {track?.title ?? 'Cargando…'}
          </p>
          <p className="truncate text-xs text-muted">{track?.artist ?? ''}</p>
        </div>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Quitar de la cola"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-muted active:text-white"
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}
