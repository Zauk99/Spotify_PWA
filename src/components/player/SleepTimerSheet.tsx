'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Clock, Disc3, Moon, X } from 'lucide-react';
import { usePlayerStore } from '@/store/usePlayerStore';

interface SleepTimerSheetProps {
  onClose: () => void;
  remainingLabel: string | null;
}

const PRESET_MINUTES = [15, 30, 45, 60] as const;
const CLOSE_MS = 240;

export default function SleepTimerSheet({ onClose, remainingLabel }: SleepTimerSheetProps) {
  const [entered, setEntered] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);

  const sleepTimerMode = usePlayerStore((s) => s.sleepTimerMode);
  const setSleepTimerMinutes = usePlayerStore((s) => s.setSleepTimerMinutes);
  const setSleepTimerEndOfTrack = usePlayerStore((s) => s.setSleepTimerEndOfTrack);
  const cancelSleepTimer = usePlayerStore((s) => s.cancelSleepTimer);

  const close = useCallback(() => {
    setEntered(false);
    window.setTimeout(onClose, CLOSE_MS);
  }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => {
      setEntered(true);
      dialogRef.current?.focus({ preventScroll: true });
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, [close]);

  const selectMinutes = (minutes: number) => {
    setSleepTimerMinutes(minutes);
    close();
  };

  const selectEndOfTrack = () => {
    setSleepTimerEndOfTrack();
    close();
  };

  const handleCancel = () => {
    cancelSleepTimer();
    close();
  };

  return createPortal(
    <div className="fixed inset-0 z-[100]" onClick={(e) => e.stopPropagation()}>
      <div
        onClick={close}
        className="absolute inset-0 touch-none overscroll-none bg-black/60 transition-opacity duration-300"
        style={{ opacity: entered ? 1 : 0 }}
      />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Temporizador de apagado"
        tabIndex={-1}
        className="fixed inset-x-0 bottom-0 flex max-h-[80dvh] flex-col rounded-t-2xl border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] outline-none transition-transform duration-300"
        style={{
          transform: entered ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-elevated text-[var(--accent)]">
              <Moon size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold">Temporizador de apagado</h3>
              <p className="truncate text-xs tabular-nums text-muted">
                {sleepTimerMode === 'timed' && remainingLabel
                  ? `Se pausará en ${remainingLabel}`
                  : sleepTimerMode === 'end_of_track'
                    ? 'Se pausará al terminar esta canción'
                    : 'Desactivado'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar temporizador"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-muted active:bg-surface-hover active:text-primary"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="flex flex-col gap-1.5 px-3 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-2">
            {PRESET_MINUTES.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => selectMinutes(mins)}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-elevated px-3 text-sm font-medium tabular-nums text-primary transition-transform active:scale-95 active:border-[var(--accent)]"
              >
                <Clock size={16} className="text-muted" aria-hidden="true" />
                <span>{mins} min</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={selectEndOfTrack}
            className={`mt-1 flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3.5 text-left text-sm font-medium transition-colors active:bg-surface-hover ${
              sleepTimerMode === 'end_of_track'
                ? 'border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-elevated text-primary'
            }`}
          >
            <Disc3 size={18} aria-hidden="true" />
            <span className="flex-1">Al terminar esta canción</span>
            {sleepTimerMode === 'end_of_track' && <Check size={18} aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={handleCancel}
            disabled={sleepTimerMode === 'off'}
            className="mt-1 flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] px-3.5 text-sm font-medium text-muted active:bg-surface-hover active:text-primary disabled:opacity-40"
          >
            Desactivar
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
