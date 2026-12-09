'use client';

import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { Heart, ListPlus, MoreHorizontal, X } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import { usePlayerStore } from '@/store/usePlayerStore';
import TrackCover from '@/components/player/TrackCover';
import TrackActionSheet from './TrackActionSheet';
import { TRACK_UPDATED_EVENT, type TrackUpdatedDetail } from './EditTrackSheet';

interface TrackRowProps {
  track: TrackSummary;
  onPlay: (trackId: string) => void;
  onQueued?: (track: TrackSummary) => void;
  onRemove?: (trackId: string) => void;
  /** Mensaje breve (toast) tras acciones del menú contextual. */
  onNotify?: (message: string) => void;
  /** Tirador opcional para reordenar (solo en playlists manuales). */
  dragHandle?: ReactNode;
  /** Desactiva Swipe to Queue y clic mientras la fila se arrastra. */
  isDragging?: boolean;
}

const SWIPE_TRIGGER_PX = 56;
const SWIPE_MAX_PX = 72;
const DEADZONE_PX = 10;

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** Aplica seguimiento 1:1 hasta el umbral (56px) y resistencia elástica hasta 72px. */
function computeElasticOffset(rawDeltaX: number): number {
  if (rawDeltaX <= 0) return 0;
  if (rawDeltaX <= SWIPE_TRIGGER_PX) return rawDeltaX;
  const extra = rawDeltaX - SWIPE_TRIGGER_PX;
  const elastic = SWIPE_TRIGGER_PX + (SWIPE_MAX_PX - SWIPE_TRIGGER_PX) * (1 - Math.exp(-extra / 36));
  return Math.min(SWIPE_MAX_PX, elastic);
}

export default function TrackRow({
  track,
  onPlay,
  onQueued,
  onRemove,
  onNotify,
  dragHandle,
  isDragging = false,
}: TrackRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [override, setOverride] = useState<TrackSummary | null>(null);
  const [coverVersion, setCoverVersion] = useState(0);
  const displayTrack = override?.id === track.id ? override : track;

  useEffect(() => {
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<TrackUpdatedDetail>).detail;
      if (!detail || detail.track.id !== track.id) return;
      setOverride(detail.track);
      if (detail.coverChanged) {
        setCoverVersion((v) => v + 1);
      }
    };
    window.addEventListener(TRACK_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(TRACK_UPDATED_EVENT, onUpdated);
  }, [track.id]);

  const isActive = usePlayerStore((s) => s.currentTrackId === displayTrack.id);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const isFavorite = usePlayerStore((s) => s.favoriteTrackIds.includes(displayTrack.id));

  const rowRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const offsetRef = useRef(0);
  const directionRef = useRef<'horizontal' | 'vertical' | null>(null);
  const didSwipeRef = useRef(false);
  const [thresholdReached, setThresholdReached] = useState(false);

  const applyTransform = (x: number, withTransition: boolean) => {
    const el = rowRef.current;
    if (!el) return;
    el.style.willChange = 'transform';
    el.style.transition = withTransition ? 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    el.style.transform = `translate3d(${x}px, 0, 0)`;
    if (!withTransition && x === 0) {
      el.style.willChange = 'auto';
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (isDragging || e.touches.length !== 1) return;
    const touch = e.touches[0];
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    offsetRef.current = 0;
    directionRef.current = null;
    didSwipeRef.current = false;
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (isDragging || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const deltaX = touch.clientX - startXRef.current;
    const deltaY = touch.clientY - startYRef.current;

    if (directionRef.current === null) {
      if (Math.abs(deltaX) < DEADZONE_PX && Math.abs(deltaY) < DEADZONE_PX) {
        return;
      }
      // Si predomina el scroll vertical o desliza hacia la izquierda, cancelar gesto
      if (Math.abs(deltaY) > Math.abs(deltaX) || deltaX <= 0) {
        directionRef.current = 'vertical';
        return;
      }
      directionRef.current = 'horizontal';
      didSwipeRef.current = true;
    }

    if (directionRef.current !== 'horizontal') return;

    const offset = computeElasticOffset(deltaX);
    offsetRef.current = offset;
    applyTransform(offset, false);

    const reached = offset >= SWIPE_TRIGGER_PX;
    if (reached !== thresholdReached) {
      setThresholdReached(reached);
    }
  };

  const finishSwipe = (shouldTrigger: boolean) => {
    const wasHorizontal = directionRef.current === 'horizontal';
    const currentOffset = offsetRef.current;

    directionRef.current = null;
    offsetRef.current = 0;
    setThresholdReached(false);

    if (wasHorizontal) {
      if (shouldTrigger && currentOffset >= SWIPE_TRIGGER_PX) {
        addToQueue(displayTrack.id);
        if (onQueued) {
          onQueued(displayTrack);
        } else {
          onNotify?.(`Añadida a la cola: ${displayTrack.title}`);
        }
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(10);
        }
      }
      applyTransform(0, true);
    }
  };

  const handleRowClick = () => {
    if (isDragging) return;
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    onPlay(displayTrack.id);
  };

  const handleQueueButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    addToQueue(displayTrack.id);
    if (onQueued) {
      onQueued(displayTrack);
    } else {
      onNotify?.(`Añadida a la cola: ${displayTrack.title}`);
    }
  };

  return (
    <div
      className={`relative overflow-hidden select-none ${
        isDragging
          ? 'rounded-xl border border-[var(--accent)] bg-[var(--bg-elevated)]'
          : ''
      }`}
    >
      {/* Fondo de acento revelado al deslizar hacia la derecha (Swipe to Queue) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center bg-[var(--accent)] pl-5 text-[var(--accent-foreground)]"
      >
        <ListPlus
          size={22}
          className="transition-transform duration-150"
          style={{ transform: thresholdReached ? 'scale(1.15)' : 'scale(1)' }}
        />
      </div>

      {/* Fila deslizable acelerada por GPU (fondo sólido, sin backdrop-blur) */}
      <div
        ref={rowRef}
        role="button"
        tabIndex={0}
        onClick={handleRowClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPlay(displayTrack.id);
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={() => finishSwipe(true)}
        onTouchCancel={() => finishSwipe(false)}
        onTransitionEnd={() => {
          const el = rowRef.current;
          if (el && directionRef.current === null && offsetRef.current === 0) {
            el.style.willChange = 'auto';
          }
        }}
        className={`relative flex min-h-[60px] w-full touch-pan-y items-center gap-3 px-4 py-2 ${
          isDragging ? 'bg-[var(--bg-elevated)]' : 'bg-base active:bg-surface-hover'
        }`}
      >
        {dragHandle}
        <TrackCover
          key={`${displayTrack.id}-${coverVersion}`}
          trackId={displayTrack.id}
          className="h-11 w-11 rounded-lg border border-border-subtle"
        />
        <div className="min-w-0 flex-1">
          <p className={`truncate text-sm font-medium ${isActive ? 'text-accent' : 'text-primary'}`}>
            {displayTrack.title}
          </p>
          <p className="truncate text-xs text-muted">{displayTrack.artist}</p>
        </div>
        {isFavorite && (
          <Heart size={13} fill="currentColor" className="shrink-0 text-accent" aria-label="Favorita" />
        )}
        <span className="shrink-0 text-xs tabular-nums text-muted">
          {formatDuration(track.duration)}
        </span>
        <button
          type="button"
          onClick={handleQueueButtonClick}
          aria-label={`Añadir ${track.title} a la cola`}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-muted transition-transform active:scale-90 active:text-accent"
        >
          <ListPlus size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen(true);
          }}
          onTouchStart={(e) => e.stopPropagation()}
          aria-label={`Más acciones para ${track.title}`}
          aria-haspopup="dialog"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-muted transition-transform active:scale-90 active:text-primary"
        >
          <MoreHorizontal size={20} aria-hidden="true" />
        </button>
        {onRemove && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(track.id);
            }}
            aria-label={`Quitar ${track.title} de la playlist`}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-muted active:text-primary"
          >
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {menuOpen && (
        <TrackActionSheet track={displayTrack} onClose={() => setMenuOpen(false)} onNotify={onNotify} />
      )}
    </div>
  );
}
