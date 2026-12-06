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
        className={`flex min-h-[44px] min-w-[44px] items-center justify-center active:scale-90 ${
          shuffle ? 'text-accent' : 'text-muted'
        }`}
      >
        <Shuffle size={22} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => void playPrevious()}
        aria-label="Canción anterior"
        className="flex min-h-[44px] min-w-[44px] items-center justify-center text-primary active:scale-90"
      >
        <SkipBack size={30} fill="currentColor" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={togglePlayPause}
        aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
        className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform active:scale-95"
      >
        {isPlaying ? (
          <Pause size={30} fill="currentColor" aria-hidden="true" />
        ) : (
          <Play size={30} fill="currentColor" className="translate-x-[2px]" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={() => void playNext()}
        aria-label="Siguiente canción"
        className="flex min-h-[44px] min-w-[44px] items-center justify-center text-primary active:scale-90"
      >
        <SkipForward size={30} fill="currentColor" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={cycleRepeatMode}
        aria-label={`Modo repetición: ${repeatMode}`}
        className={`flex min-h-[44px] min-w-[44px] items-center justify-center active:scale-90 ${
          repeatMode !== 'off' ? 'text-accent' : 'text-muted'
        }`}
      >
        <RepeatIcon size={22} aria-hidden="true" />
      </button>
    </div>
  );
}
