'use client';

import type { ButtonHTMLAttributes } from 'react';
import { X } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import DragHandle from '@/components/ui/DragHandle';
import TrackCover from './TrackCover';

interface QueueRowProps {
  trackId: string;
  track?: TrackSummary;
  onPlay: () => void;
  onRemove?: () => void;
  dragHandleProps?: ButtonHTMLAttributes<HTMLButtonElement>;
  isDragging?: boolean;
}

const ICON_BTN =
  'flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-muted active:scale-90 active:text-primary disabled:opacity-25 disabled:active:scale-100';

export default function QueueRow({
  trackId,
  track,
  onPlay,
  onRemove,
  dragHandleProps,
  isDragging = false,
}: QueueRowProps) {
  const title = track?.title ?? 'canción';

  return (
    <li
      className={`flex items-center select-none ${
        isDragging
          ? 'relative z-20 rounded-xl border border-[var(--accent)] bg-[var(--bg-elevated)] px-1'
          : ''
      }`}
    >
      {dragHandleProps && (
        <DragHandle label={`Reordenar ${title}`} {...dragHandleProps} />
      )}

      <button
        type="button"
        onClick={() => {
          if (!isDragging) onPlay();
        }}
        className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-1.5 text-left active:opacity-75"
      >
        <TrackCover trackId={trackId} className="h-10 w-10 rounded-lg border border-border-subtle" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-primary">
            {track?.title ?? 'Cargando…'}
          </p>
          <p className="truncate text-xs text-muted">{track?.artist ?? ''}</p>
        </div>
      </button>

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Quitar ${title} de la cola`}
          className={ICON_BTN}
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}
