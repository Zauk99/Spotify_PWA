// ─── audioController — Singleton HTMLAudioElement ──────────────────────────
// Patrón Singleton: una ÚNICA instancia de Audio fuera de React.
// PROHIBIDO:
//   • Renderizar <audio> en componentes .tsx
//   • Controlar play/pause con useEffect
//   • Usar AudioContext / Web Audio API (iOS lo silencia al bloquear)
// OBLIGATORIO:
//   • Revocar ObjectURL anterior al cargar nueva pista (memory leak iOS)
//   • Sincronizar navigator.mediaSession en cada cambio de pista
//   • Ejecutar transiciones en el mismo ciclo del evento 'ended' (iOS bg)

import type { TrackMetadata } from '@/types/music';
import type { usePlayerStore } from '@/store/usePlayerStore';

type PlayerStore = ReturnType<typeof usePlayerStore.getState>;

// ─── Estado privado del módulo ──────────────────────────────────────────────
let audio: HTMLAudioElement | null = null;
let currentObjectUrl: string | null = null;
let isInitialized = false;
/** Descarta carátulas de pistas anteriores que terminen de procesarse tarde. */
let artworkToken = 0;
/** Timeout auxiliar en primer plano para Sleep Timer cuando la pista está pausada. */
let sleepTimerTimeoutId: ReturnType<typeof setTimeout> | null = null;

const ARTWORK_SIZE = 512;

function getAudio(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'auto';
  }
  return audio;
}

/** Acceso perezoso al store (import dinámico para evitar el ciclo store ↔ controller). */
function withStore(fn: (store: PlayerStore) => void): void {
  void import('@/store/usePlayerStore').then(({ usePlayerStore: store }) => {
    fn(store.getState());
  });
}

function getMediaSession(): MediaSession | null {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return null;
  return navigator.mediaSession;
}

function setPlaybackState(state: MediaSessionPlaybackState): void {
  const session = getMediaSession();
  if (!session) return;
  try {
    session.playbackState = state;
  } catch {
    /* no soportado */
  }
}

/**
 * Sincroniza la barra de tiempo de la pantalla de bloqueo y Dynamic Island.
 * setPositionState lanza si duration no es finito o position > duration,
 * por lo que se valida todo y se envuelve en try/catch.
 */
function syncPositionState(): void {
  const session = getMediaSession();
  if (!session || typeof session.setPositionState !== 'function' || !audio) return;

  const { duration } = audio;
  if (!Number.isFinite(duration) || duration <= 0) return;

  try {
    session.setPositionState({
      duration,
      position: Math.min(Math.max(audio.currentTime || 0, 0), duration),
      playbackRate: audio.playbackRate > 0 ? audio.playbackRate : 1,
    });
  } catch {
    /* valores transitorios durante carga */
  }
}

function resetPositionState(): void {
  const session = getMediaSession();
  if (!session || typeof session.setPositionState !== 'function') return;
  try {
    session.setPositionState();
  } catch {
    /* no soportado */
  }
}

export function clearSleepTimerTimeout(): void {
  if (sleepTimerTimeoutId !== null) {
    clearTimeout(sleepTimerTimeoutId);
    sleepTimerTimeoutId = null;
  }
}

function triggerSleepTimerPause(store: PlayerStore): void {
  clearSleepTimerTimeout();
  const audioEl = getAudio();
  if (!audioEl.paused) {
    audioEl.pause();
  }
  setPlaybackState('paused');
  syncPositionState();
  store.cancelSleepTimer();
  store._setIsPlaying(false);
}

/** Programa un timeout auxiliar en primer plano (limpiando siempre el anterior). */
export function scheduleSleepTimer(endAt: number): void {
  clearSleepTimerTimeout();
  const delay = Math.max(0, endAt - Date.now());
  sleepTimerTimeoutId = setTimeout(() => {
    sleepTimerTimeoutId = null;
    withStore((s) => {
      if (
        s.sleepTimerMode === 'timed' &&
        s.sleepTimerEndAt !== null &&
        Date.now() >= s.sleepTimerEndAt
      ) {
        triggerSleepTimerPause(s);
      }
    });
  }, delay);
}

// ─── Inicialización lazy ────────────────────────────────────────────────────

export function initAudioController(): void {
  if (isInitialized) return;
  isInitialized = true;

  const audioEl = getAudio();

  audioEl.addEventListener('timeupdate', () => {
    withStore((s) => {
      if (
        s.sleepTimerMode === 'timed' &&
        s.sleepTimerEndAt !== null &&
        Date.now() >= s.sleepTimerEndAt
      ) {
        triggerSleepTimerPause(s);
        return;
      }
      s._setCurrentTime(audioEl.currentTime);
    });
  });

  audioEl.addEventListener('loadedmetadata', () => {
    withStore((s) => s._setDuration(audioEl.duration));
    syncPositionState();
  });

  audioEl.addEventListener('durationchange', () => {
    if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      withStore((s) => s._setDuration(audioEl.duration));
    }
    syncPositionState();
  });
  audioEl.addEventListener('seeked', syncPositionState);
  audioEl.addEventListener('playing', () => {
    setPlaybackState('playing');
    syncMediaSessionHandlers();
    syncPositionState();
  });

  audioEl.addEventListener('ended', () => {
    withStore((s) => {
      const timedExpired =
        s.sleepTimerMode === 'timed' &&
        s.sleepTimerEndAt !== null &&
        Date.now() >= s.sleepTimerEndAt;

      if (s.sleepTimerMode === 'end_of_track' || timedExpired) {
        triggerSleepTimerPause(s);
        return;
      }

      void s._onTrackEnded();
    });
  });

  audioEl.addEventListener('error', () => {
    console.error('[audioController] Error de reproducción:', audioEl.error);
    withStore((s) => s._setIsPlaying(false));
  });

  audioEl.addEventListener('pause', () => {
    setPlaybackState('paused');
    syncPositionState();
    withStore((s) => s._setIsPlaying(false));
  });

  audioEl.addEventListener('play', () => {
    setPlaybackState('playing');
    syncPositionState();
    withStore((s) => s._setIsPlaying(true));
  });

  syncMediaSessionHandlers();
}

// ─── Gestión de ObjectURLs (Cero Memory Leaks) ─────────────────────────────

function createSafeObjectUrl(blob: Blob): string {
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }
  currentObjectUrl = URL.createObjectURL(blob);
  return currentObjectUrl;
}

// ─── Carga y reproducción ───────────────────────────────────────────────────

/** Espera `loadedmetadata` (máx. 2 s) para poder posicionar currentTime en iOS. */
function waitForMetadata(audioEl: HTMLAudioElement): Promise<void> {
  if (audioEl.readyState >= 1) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      audioEl.removeEventListener('loadedmetadata', done);
      resolve();
    };
    const timer = window.setTimeout(done, 2000);
    audioEl.addEventListener('loadedmetadata', done);
  });
}

/** `startAt`: segundo guardado a reanudar (se ignora si no es válido o ≥ duration - 2). */
export async function loadTrack(
  audioBlob: Blob,
  meta: TrackMetadata,
  startAt?: number,
): Promise<void> {
  if (!isInitialized) {
    initAudioController();
  }

  const audioEl = getAudio();
  audioEl.pause();

  audioEl.src = createSafeObjectUrl(audioBlob);

  resetPositionState();
  updateMediaSession(meta);

  if (startAt !== undefined && Number.isFinite(startAt) && startAt > 0) {
    await waitForMetadata(audioEl);
    const total = audioEl.duration;
    if (Number.isFinite(total) && startAt < total - 2) {
      audioEl.currentTime = startAt;
    }
  }

  try {
    await audioEl.play();
    setPlaybackState('playing');
    syncMediaSessionHandlers();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return;
    }
    console.error('[audioController] Error al reproducir:', err);
    withStore((s) => s._setIsPlaying(false));
  }
}

// ─── Controles de transporte ────────────────────────────────────────────────

/** Indica si hay una fuente de audio activa (ObjectURL en módulo + atributo src). */
export function hasSource(): boolean {
  return currentObjectUrl !== null && Boolean(getAudio().getAttribute('src'));
}

export function togglePlayback(): void {
  const audioEl = getAudio();
  if (audioEl.paused) {
    audioEl.play().catch(() => {
      /* La primera reproducción debe venir de un gesto del usuario */
    });
  } else {
    audioEl.pause();
  }
}

export function seekTo(time: number): void {
  const audioEl = getAudio();
  if (!Number.isFinite(time)) return;
  audioEl.currentTime = Math.max(0, time);
  syncPositionState();
}

export function stopPlayback(): void {
  const audioEl = getAudio();
  audioEl.pause();
  audioEl.currentTime = 0;

  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }

  artworkToken++;
  resetPositionState();
  setPlaybackState('none');

  audioEl.removeAttribute('src');
  audioEl.load();
  withStore((s) => s._setIsPlaying(false));
}

// ─── MediaSession API (Parche iOS Lock Screen & Dynamic Island) ─────────────

/**
 * Re-aplica los handlers de MediaSession en el orden requerido por iOS:
 * 1) Desactiva explícitamente `seekbackward` y `seekforward` (evita saltos ±10s).
 * 2) Registra `play`, `pause`, `previoustrack`, `nexttrack` y `seekto`.
 */
function syncMediaSessionHandlers(): void {
  const session = getMediaSession();
  if (!session) return;

  for (const disabledAction of ['seekbackward', 'seekforward'] as const) {
    try {
      session.setActionHandler(disabledAction, null);
    } catch {
      /* ignorar si no está soportada */
    }
  }

  const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
    ['play', () => {
      getAudio().play().catch(() => {});
    }],
    ['pause', () => {
      getAudio().pause();
    }],
    ['previoustrack', () => withStore((s) => void s.playPrevious())],
    ['nexttrack', () => withStore((s) => void s.playNext())],
    ['seekto', (details) => {
      const time = details.seekTime;
      if (time == null || !Number.isFinite(time)) return;
      seekTo(time);
      withStore((s) => s._setCurrentTime(time));
    }],
  ];

  for (const [action, handler] of handlers) {
    try {
      session.setActionHandler(action, handler);
    } catch {
      /* acción no soportada */
    }
  }
}

function setMediaMetadata(meta: TrackMetadata, artwork: MediaImage[]): void {
  const session = getMediaSession();
  if (!session || typeof MediaMetadata === 'undefined') return;
  try {
    session.metadata = new MediaMetadata({
      title: meta.title,
      artist: meta.artist,
      album: meta.album,
      artwork,
    });
  } catch {
    /* metadata inválida */
  }
}

export function updateMediaSession(meta: TrackMetadata): void {
  if (!getMediaSession()) return;

  const token = ++artworkToken;
  setMediaMetadata(meta, []);

  if (!meta.coverBlob) return;
  void blobToArtworkDataUrl(meta.coverBlob).then((dataUrl) => {
    if (!dataUrl || token !== artworkToken) return;
    setMediaMetadata(meta, [{ src: dataUrl, sizes: '512x512', type: 'image/jpeg' }]);
  });
}

/**
 * Convierte coverBlob en un Data URL Base64 JPEG de 512x512 usando un canvas
 * offscreen (iOS Safari suele rechazar URLs blob: en la pantalla de bloqueo).
 */
function blobToArtworkDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const tempUrl = URL.createObjectURL(blob);
    const img = new Image();

    const finish = (result: string | null) => {
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(tempUrl);
      resolve(result);
    };

    img.onload = () => {
      try {
        const { naturalWidth: w, naturalHeight: h } = img;
        if (!w || !h) return finish(null);

        const canvas = document.createElement('canvas');
        canvas.width = ARTWORK_SIZE;
        canvas.height = ARTWORK_SIZE;
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(null);

        ctx.fillStyle = '#121212';
        ctx.fillRect(0, 0, ARTWORK_SIZE, ARTWORK_SIZE);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const side = Math.min(w, h);
        ctx.drawImage(
          img,
          (w - side) / 2,
          (h - side) / 2,
          side,
          side,
          0,
          0,
          ARTWORK_SIZE,
          ARTWORK_SIZE,
        );

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        canvas.width = 0;
        canvas.height = 0;

        finish(dataUrl.startsWith('data:image/jpeg') ? dataUrl : null);
      } catch {
        finish(null);
      }
    };

    img.onerror = () => finish(null);
    img.src = tempUrl;
  });
}
