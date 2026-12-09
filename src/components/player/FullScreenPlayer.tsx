'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Heart, ListMusic, Moon, Music2 } from 'lucide-react';
import { encodeRouteKey, getPrimaryArtist, normalizeKey } from '@/lib/metadataParser';
import { pushNav } from '@/lib/navigation';
import { usePlayerStore } from '@/store/usePlayerStore';
import { useSheetDrag } from '@/hooks/useSheetDrag';
import { useTrackArtwork } from '@/hooks/useTrackArtwork';
import PlayerControls from './PlayerControls';
import SeekBar from './SeekBar';
import SleepTimerSheet from './SleepTimerSheet';

function currentTrackIdIn(ids: string[], id: string | null): boolean {
  return id !== null && ids.includes(id);
}

function formatRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function FullScreenPlayer() {
  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const meta = usePlayerStore((s) => s.currentTrackMeta);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const contextName = usePlayerStore((s) => s.contextName);
  const userQueueCount = usePlayerStore((s) => s.userQueue.length);
  const isFullScreenOpen = usePlayerStore((s) => s.isFullScreenOpen);
  const setFullScreenOpen = usePlayerStore((s) => s.setFullScreenOpen);
  const setQueueOpen = usePlayerStore((s) => s.setQueueOpen);
  const isFavorite = usePlayerStore((s) => currentTrackIdIn(s.favoriteTrackIds, s.currentTrackId));
  const toggleFavorite = usePlayerStore((s) => s.toggleFavorite);
  const sleepTimerMode = usePlayerStore((s) => s.sleepTimerMode);
  const sleepTimerEndAt = usePlayerStore((s) => s.sleepTimerEndAt);

  const [timerOpen, setTimerOpen] = useState(false);

  const { coverUrl, ambientColor } = useTrackArtwork(currentTrackId);
  const visible = isFullScreenOpen && Boolean(currentTrackId);

// Valor inicial determinista (0) para no leer el reloj del sistema durante el prerender
const [nowMs, setNowMs] = useState(0);

useEffect(() => {
  if (sleepTimerMode !== 'timed' || sleepTimerEndAt === null) return;

  // Actualiza el primer tick de forma asíncrona y luego cada segundo solo en el navegador
  const updateNow = () => setNowMs(Date.now());
  const initialTick = window.setTimeout(updateNow, 0);
  const intervalId = window.setInterval(updateNow, 1000);

  return () => {
    window.clearTimeout(initialTick);
    window.clearInterval(intervalId);
  };
}, [sleepTimerMode, sleepTimerEndAt]);

  const remainingLabel =
    sleepTimerMode === 'timed' && sleepTimerEndAt !== null
      ? formatRemaining(sleepTimerEndAt - nowMs)
      : null;
  const isTimerActive = sleepTimerMode !== 'off';
  const { sheetRef, transitionCurve, dragHandlers } = useSheetDrag({
    isOpen: visible,
    thresholdPx: 110,
    onClose: () => setFullScreenOpen(false),
  });

  return (
    <section
      ref={sheetRef}
      aria-label="Reproductor a pantalla completa"
      aria-hidden={!visible}
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden bg-base text-primary ${
        visible ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      style={{
        transform: visible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
        transition: transitionCurve,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80"
        style={{
          background: `linear-gradient(to bottom, color-mix(in srgb, ${ambientColor} 42%, var(--bg-base)) 0%, var(--bg-base) 100%)`,
        }}
      />

      <div className="relative z-10 flex flex-1 flex-col justify-between px-6 pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        <div {...dragHandlers} className="touch-none pt-2">
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-primary/25" />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFullScreenOpen(false)}
              aria-label="Cerrar reproductor"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center text-primary active:scale-90"
            >
              <ChevronDown size={28} aria-hidden="true" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <p className="text-[10px] font-semibold tracking-wider text-muted uppercase">
                Reproduciendo desde
              </p>
              <p className="truncate text-xs font-semibold text-primary">
                {contextName ?? 'Tu biblioteca'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              aria-label="Abrir cola de reproducción"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center text-primary active:scale-90"
            >
              <ListMusic size={22} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="my-4 flex flex-1 items-center justify-center">
          <div
            className="aspect-square w-full max-w-[310px] overflow-hidden rounded-2xl border border-border-subtle bg-elevated transition-transform duration-300"
            style={{ transform: isPlaying ? 'scale(1)' : 'scale(0.96)' }}
          >
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverUrl} alt={meta?.title ?? ''} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted">
                <Music2 size={72} aria-hidden="true" />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl font-bold tracking-tight text-primary">
                {meta?.title ?? 'Cargando…'}
              </h2>
              {meta ? (
                <button
                  type="button"
                  onClick={() => {
                    setFullScreenOpen(false);
                    pushNav({
                      type: 'artist',
                      routeKey: encodeRouteKey(normalizeKey(getPrimaryArtist(meta))),
                    });
                  }}
                  className="block max-w-full truncate text-left text-sm text-muted active:text-primary"
                >
                  {`${meta.artist}${meta.album ? ` · ${meta.album}` : ''}`}
                </button>
              ) : (
                <p className="truncate text-sm text-muted" />
              )}
            </div>
            <button
              type="button"
              onClick={() => currentTrackId && toggleFavorite(currentTrackId)}
              aria-label={isFavorite ? 'Quitar de Favoritas' : 'Añadir a Favoritas'}
              aria-pressed={isFavorite}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface transition-transform active:scale-90 ${
                isFavorite ? 'text-accent' : 'text-muted'
              }`}
            >
              <Heart size={20} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          </div>

          <SeekBar />
          <PlayerControls />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setNowMs(Date.now());
                setTimerOpen(true);
              }}
              aria-label="Temporizador de apagado"
              aria-haspopup="dialog"
              className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border bg-surface px-3 text-xs font-medium tabular-nums transition-transform active:scale-95 active:bg-surface-hover ${
                isTimerActive
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-border-subtle text-muted active:text-primary'
              }`}
            >
              <Moon size={17} aria-hidden="true" />
              {sleepTimerMode === 'timed' && remainingLabel && <span>{remainingLabel}</span>}
              {sleepTimerMode === 'end_of_track' && <span>Fin de pista</span>}
            </button>

            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3.5 text-xs font-medium tabular-nums text-muted active:bg-surface-hover active:text-primary"
            >
              <ListMusic size={17} aria-hidden="true" />
              <span>Cola{userQueueCount > 0 ? ` (${userQueueCount})` : ''}</span>
            </button>
          </div>
        </div>
      </div>
      {timerOpen && visible && (
        <SleepTimerSheet
          remainingLabel={remainingLabel}
          onClose={() => {
            setNowMs(Date.now());
            setTimerOpen(false);
          }}
        />
      )}
    </section>
  );
}
