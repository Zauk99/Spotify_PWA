'use client';

import {
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { usePlayerStore } from '@/store/usePlayerStore';

export default function PlayerControls() {
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeatMode = usePlayerStore((s) => s.repeatMode);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrevious = usePlayerStore((s) => s.playPrevious);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeatMode = usePlayerStore((s) => s.cycleRepeatMode);

  const RepeatIcon = repeatMode === 'track' ? Repeat1 : Repeat;

  return (
    <div className="flex items-center justify-between">
      <button
        type="button"
        onClick={toggleShuffle}
        aria-label={shuffle ? 'Desactivar aleatorio' : 'Activar aleatorio'}
        aria-pressed={shuffle}
        className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-transform active:scale-90 ${
          shuffle ? 'text-accent' : 'text-muted'
        }`}
      >
        <Shuffle size={20} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => void playPrevious()}
        aria-label="Canción anterior"
        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-primary transition-transform active:scale-90"
      >
        <SkipBack size={28} fill="currentColor" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={togglePlayPause}
        aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
        className="flex h-16 w-16 items-center justify-center rounded-2xl border border-border-subtle bg-accent text-accent-foreground transition-transform active:scale-95"
      >
        {isPlaying ? (
          <Pause size={28} fill="currentColor" aria-hidden="true" />
        ) : (
          <Play size={28} fill="currentColor" className="translate-x-[1.5px]" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={() => void playNext()}
        aria-label="Siguiente canción"
        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-primary transition-transform active:scale-90"
      >
        <SkipForward size={28} fill="currentColor" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={cycleRepeatMode}
        aria-label={`Modo repetición: ${repeatMode}`}
        className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-transform active:scale-90 ${
          repeatMode !== 'off' ? 'text-accent' : 'text-muted'
        }`}
      >
        <RepeatIcon size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
