// ─── usePlayerStore — Motor de Doble Cola (Zustand) ────────────────────────
// Réplica del sistema de colas de Spotify:
// • userQueue (FIFO prioritaria) — canciones encoladas manualmente.
// • contextQueue (secundaria) — playlist/álbum activo.
// NUNCA se almacenan Blobs aquí. Solo IDs (string).

'use client';

import { create } from 'zustand';
import type { PlayerState, PlayerActions, TrackSummary, RepeatMode } from '@/types/music';
import { getTrackRecord } from '@/lib/db';

// ─── Fisher-Yates Shuffle ───────────────────────────────────────────────────
function fisherYatesShuffle<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

const MAX_HISTORY = 50;

function appendHistory(
  history: string[],
  previousId: string | null,
  nextId: string,
): string[] {
  if (!previousId || previousId === nextId) return history;
  const updated = [...history, previousId];
  return updated.length > MAX_HISTORY
    ? updated.slice(updated.length - MAX_HISTORY)
    : updated;
}

// ─── Estado inicial ─────────────────────────────────────────────────────────
const initialState: PlayerState = {
  currentTrackId: null,
  currentTrackMeta: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  userQueue: [],
  contextQueue: [],
  originalContextQueue: [],
  history: [],
  contextName: null,
  shuffle: false,
  repeatMode: 'off',
  isFullScreenOpen: false,
  isQueueOpen: false,
};

// ─── Helpers internos ───────────────────────────────────────────────────────

/**
 * Carga y reproduce una pista: obtiene metadatos, actualiza el store,
 * y delega la reproducción real al audioController (importado dinámicamente
 * para evitar dependencias circulares y problemas SSR).
 */
// Token incremental: descarta cargas obsoletas si el usuario cambia de pista rápido.
let loadToken = 0;

async function loadAndPlayTrack(
  trackId: string,
  set: (partial: Partial<PlayerState>) => void,
): Promise<void> {
  const token = ++loadToken;

  // El ID se fija de forma síncrona (la UI responde al instante)
  set({ currentTrackId: trackId, currentTime: 0, isPlaying: true });

  try {
    const record = await getTrackRecord(trackId);
    if (token !== loadToken) return;
    if (!record) {
      set({ isPlaying: false });
      return;
    }

    // Los Blobs quedan en variables locales; a Zustand solo llega el resumen.
    const { audioBlob, coverBlob, ...summary } = record;
    const summaryForStore: TrackSummary = summary;
    set({ currentTrackMeta: summaryForStore, duration: summary.duration });

    // Import dinámico para romper la dependencia circular store ↔ audioController
    const { loadTrack } = await import('@/lib/audioController');
    if (token !== loadToken) return;
    await loadTrack(audioBlob, { ...summary, coverBlob });
  } catch (err) {
    console.error('[usePlayerStore] No se pudo cargar la pista:', trackId, err);
    if (token === loadToken) set({ isPlaying: false });
  }
}

// ─── Store ──────────────────────────────────────────────────────────────────
export const usePlayerStore = create<PlayerState & PlayerActions>()((set, get) => ({
  ...initialState,

  // ═══════════════════════════════════════════════════════════════════════════
  // REPRODUCCIÓN
  // ═══════════════════════════════════════════════════════════════════════════

  async playTrack(trackId: string) {
    const { currentTrackId, history } = get();
    if (currentTrackId && currentTrackId !== trackId) {
      set({ history: appendHistory(history, currentTrackId, trackId) });
    }
    await loadAndPlayTrack(trackId, set);
  },

  togglePlayPause() {
    const { currentTrackId } = get();
    if (!currentTrackId) return;

    // Sin actualización optimista: el estado isPlaying lo emiten los eventos 'play'/'pause'.
    void import('@/lib/audioController').then(({ hasSource, togglePlayback }) => {
      if (!hasSource()) {
        void loadAndPlayTrack(currentTrackId, set);
        return;
      }
      togglePlayback();
    });
  },

  async playNext() {
    const { userQueue, contextQueue, repeatMode, currentTrackId, history } = get();

    // 1. Cola prioritaria: userQueue
    if (userQueue.length > 0) {
      const [nextId, ...restUserQueue] = userQueue;
      set({
        userQueue: restUserQueue,
        history: appendHistory(history, currentTrackId, nextId),
      });
      await loadAndPlayTrack(nextId, set);
      return;
    }

    // 2. Cola de contexto: contextQueue
    if (contextQueue.length > 0) {
      const [nextId, ...restContextQueue] = contextQueue;
      set({
        contextQueue: restContextQueue,
        history: appendHistory(history, currentTrackId, nextId),
      });
      await loadAndPlayTrack(nextId, set);
      return;
    }

    // 3. Ambas colas vacías — evaluar repeatMode
    if (repeatMode === 'track' && currentTrackId) {
      // Repetir la misma pista
      await loadAndPlayTrack(currentTrackId, set);
      return;
    }

    if (repeatMode === 'context') {
      // Restaurar la cola de contexto completa y volver al inicio
      const { originalContextQueue, shuffle } = get();
      const restored = shuffle
        ? fisherYatesShuffle(originalContextQueue)
        : [...originalContextQueue];

      if (restored.length > 0) {
        const [nextId, ...rest] = restored;
        set({
          contextQueue: rest,
          history: appendHistory(history, currentTrackId, nextId),
        });
        await loadAndPlayTrack(nextId, set);
        return;
      }
    }

    // repeatMode === 'off' y no hay más pistas → parar
    set({ isPlaying: false, currentTime: 0 });
    import('@/lib/audioController').then(({ stopPlayback }) => {
      stopPlayback();
    });
  },

  async playPrevious() {
    const { currentTime, currentTrackId, history, contextQueue } = get();

    // Si han pasado más de 3 segundos, reiniciar la pista actual
    if (currentTime > 3 && currentTrackId) {
      const { seekTo } = await import('@/lib/audioController');
      seekTo(0);
      set({ currentTime: 0 });
      return;
    }

    // Si <= 3 s y hay historial real, recuperar última pista independientemente de shuffle
    if (history.length > 0) {
      const prevId = history[history.length - 1];
      const nextHistory = history.slice(0, -1);
      const nextContextQueue = currentTrackId
        ? [currentTrackId, ...contextQueue]
        : contextQueue;

      set({
        history: nextHistory,
        contextQueue: nextContextQueue,
      });
      await loadAndPlayTrack(prevId, set);
      return;
    }

    // Sin historial previo — reiniciar la pista actual
    if (currentTrackId) {
      const { seekTo } = await import('@/lib/audioController');
      seekTo(0);
      set({ currentTime: 0 });
    }
  },

  seekTo(time: number) {
    import('@/lib/audioController').then(({ seekTo }) => {
      seekTo(time);
    });
    set({ currentTime: time });
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // COLA
  // ═══════════════════════════════════════════════════════════════════════════

  addToQueue(trackId: string) {
    set((state) => ({ userQueue: [...state.userQueue, trackId] }));
  },

  removeFromQueue(index: number) {
    set((state) => ({
      userQueue: state.userQueue.filter((_, i) => i !== index),
    }));
  },

  clearUserQueue() {
    set({ userQueue: [] });
  },

  reorderQueue(fromIndex: number, toIndex: number) {
    set((state) => {
      const queue = [...state.userQueue];
      const [moved] = queue.splice(fromIndex, 1);
      queue.splice(toIndex, 0, moved);
      return { userQueue: queue };
    });
  },

  async playFromQueue(source: 'user' | 'context', index: number) {
    const { userQueue, contextQueue, currentTrackId, history } = get();
    if (source === 'user') {
      const target = userQueue[index];
      if (!target) return;
      set({
        userQueue: userQueue.slice(index + 1),
        history: appendHistory(history, currentTrackId, target),
      });
      await loadAndPlayTrack(target, set);
      return;
    }

    const target = contextQueue[index];
    if (!target) return;
    set({
      contextQueue: contextQueue.slice(index + 1),
      history: appendHistory(history, currentTrackId, target),
    });
    await loadAndPlayTrack(target, set);
  },

  async setContextQueue(trackIds: string[], startIndex = 0, contextName = 'Tu biblioteca') {
    const { shuffle, currentTrackId, history } = get();

    // Guardar el orden original siempre
    const original = [...trackIds];

    // La pista en startIndex es la que se reproduce ahora
    const trackToPlay = trackIds[startIndex];
    // Sin shuffle: lo que sigue a startIndex en orden. Con shuffle: el resto barajado.
    const context = shuffle
      ? fisherYatesShuffle(trackIds.filter((_, i) => i !== startIndex))
      : trackIds.slice(startIndex + 1);

    set({
      originalContextQueue: original,
      contextQueue: context,
      contextName,
      userQueue: [], // Limpiar userQueue al cambiar de contexto (comportamiento Spotify)
      ...(trackToPlay ? { history: appendHistory(history, currentTrackId, trackToPlay) } : {}),
    });

    if (trackToPlay) {
      await loadAndPlayTrack(trackToPlay, set);
    }
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // MODOS
  // ═══════════════════════════════════════════════════════════════════════════

  toggleShuffle() {
    const { shuffle, contextQueue, originalContextQueue, currentTrackId } = get();

    if (shuffle) {
      // Desactivar shuffle → restaurar contextQueue desde originalContextQueue
      // Posicionar después de currentTrackId
      const currentIndex = originalContextQueue.indexOf(currentTrackId ?? '');
      const restored =
        currentIndex >= 0
          ? originalContextQueue.slice(currentIndex + 1)
          : [...originalContextQueue];

      set({ shuffle: false, contextQueue: restored });
    } else {
      // Activar shuffle → barajar contextQueue (Fisher-Yates)
      set({
        shuffle: true,
        contextQueue: fisherYatesShuffle(contextQueue),
      });
    }
  },

  cycleRepeatMode() {
    const cycle: Record<RepeatMode, RepeatMode> = {
      off: 'context',
      context: 'track',
      track: 'off',
    };
    set((state) => ({ repeatMode: cycle[state.repeatMode] }));
  },

  setFullScreenOpen(open: boolean) {
    set({
      isFullScreenOpen: open,
      ...(open ? {} : { isQueueOpen: false }),
    });
  },

  setQueueOpen(open: boolean) {
    set({ isQueueOpen: open });
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // SINCRONIZACIÓN INTERNA (audioController → store)
  // ═══════════════════════════════════════════════════════════════════════════

  _setCurrentTime(time: number) {
    set({ currentTime: time });
  },

  _setDuration(duration: number) {
    set({ duration });
  },

  async _onTrackEnded() {
    const { repeatMode, currentTrackId } = get();

    // repeat track → reproducir la misma pista inmediatamente
    if (repeatMode === 'track' && currentTrackId) {
      await loadAndPlayTrack(currentTrackId, set);
      return;
    }

    // Delegar al flujo normal de playNext
    await get().playNext();
  },

  _setCurrentTrackMeta(meta: TrackSummary | null) {
    set({ currentTrackMeta: meta });
  },

  _setIsPlaying(playing: boolean) {
    set({ isPlaying: playing });
  },
}));
