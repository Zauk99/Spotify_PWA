'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { usePlayerStore } from '@/store/usePlayerStore';

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function SeekBar() {
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const seekTo = usePlayerStore((s) => s.seekTo);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const [scrubTime, setScrubTime] = useState<number | null>(null);

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const displayTime = scrubTime ?? currentTime;
  const ratio =
    safeDuration > 0 ? Math.max(0, Math.min(1, displayTime / safeDuration)) : 0;

  const computeTimeFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el || safeDuration <= 0) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const progress = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return progress * safeDuration;
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (safeDuration <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrubTime(computeTimeFromClientX(e.clientX));
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (scrubTime === null) return;
    setScrubTime(computeTimeFromClientX(e.clientX));
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (scrubTime === null) return;
    const finalTime = computeTimeFromClientX(e.clientX);
    setScrubTime(null);
    seekTo(finalTime);
  };

  const handlePointerCancel = () => {
    setScrubTime(null);
  };

  return (
    <div className="w-full select-none">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Progreso de reproducción"
        aria-valuemin={0}
        aria-valuemax={Math.floor(safeDuration)}
        aria-valuenow={Math.floor(displayTime)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            seekTo(Math.min(safeDuration, currentTime + 5));
          } else if (e.key === 'ArrowLeft') {
            seekTo(Math.max(0, currentTime - 5));
          }
        }}
        className="flex min-h-[44px] w-full cursor-pointer touch-none flex-col justify-center"
      >
        <div className="relative h-1 w-full rounded-sm bg-primary/15">
          <div
            className="h-full w-full origin-left rounded-sm bg-accent"
            style={{ transform: `scaleX(${ratio})` }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 top-1/2"
            style={{ transform: `translate3d(${ratio * 100}%, 0, 0)` }}
          >
            <div
              className="h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-border-subtle bg-primary transition-transform duration-100"
              style={{
                transform: scrubTime !== null ? 'scale(1.25)' : 'scale(1)',
              }}
            />
          </div>
        </div>
      </div>

      <div className="-mt-2 flex items-center justify-between text-xs tabular-nums text-muted">
        <span>{formatTime(displayTime)}</span>
        <span>{formatTime(safeDuration)}</span>
      </div>
    </div>
  );
}
