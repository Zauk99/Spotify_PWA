// ─── Kova — Contratos de Datos (Type-Driven) ─────────────────────────────────
// Todas las interfaces son el contrato único entre IndexedDB, Zustand y la UI.
// NO usar `any`. NO duplicar Blobs fuera de IndexedDB.

// ─── Repeat Mode ────────────────────────────────────────────────────────────
/** Comportamiento al llegar al final de la cola de contexto. */
export type RepeatMode = 'off' | 'context' | 'track';

/** Modo del temporizador de apagado (Sleep Timer). */
export type SleepTimerMode = 'off' | 'timed' | 'end_of_track';

// ─── Track ──────────────────────────────────────────────────────────────────
/** Metadatos ligeros de una canción (sin el binario de audio). */
export interface TrackMetadata {
  /** UUID v4 generado al importar el archivo. */
  readonly id: string;
  title: string;
  artist: string;
  album: string;
  /** Duración en segundos. */
  duration: number;
  /** Carátula extraída del MP3 (puede faltar). */
  coverBlob?: Blob;
  /** Hash SHA-256 (o firma tamaño::nombre de respaldo) para evitar duplicados. */
  contentHash?: string;
  /** Timestamp de importación (Date.now()). */
  createdAt: number;
}

/** Metadatos sin Blobs: único formato permitido dentro de Zustand. */
export type TrackSummary = Omit<TrackMetadata, 'coverBlob'>;

/**
 * Registro completo almacenado en IndexedDB (store `tracks`).
 * Extiende los metadatos añadiendo el archivo binario MP3.
 * Solo debe cargarse en memoria cuando la pista va a reproducirse.
 */
export interface TrackRecord extends TrackMetadata {
  /** Blob del archivo MP3 original. */
  audioBlob: Blob;
}

// ─── Playlist ───────────────────────────────────────────────────────────────
/** Regla dinámica para playlists inteligentes auto-actualizables. */
export interface PlaylistSmartRule {
  type: 'artist';
  artistKey: string;
  artistName: string;
}

/** Referencia ligera a un conjunto ordenado de pistas (sin duplicar Blobs). */
export interface Playlist {
  readonly id: string;
  name: string;
  description?: string;
  /** Carátula personalizada de la playlist (opcional). */
  coverBlob?: Blob;
  /** Array ordenado de IDs de TrackRecord. NUNCA objetos Track completos. */
  trackIds: string[];
  /** Si está presente, las pistas se resuelven dinámicamente según la regla. */
  smartRule?: PlaylistSmartRule;
  createdAt: number;
}

// ─── Historial de reproducción ──────────────────────────────────────────────
/** Entrada de «Escuchadas recientemente» (persistida en localStorage). */
export interface RecentPlay {
  trackId: string;
  playedAt: number;
}

// ─── Player State ───────────────────────────────────────────────────────────
/** Estado completo del reproductor gestionado por Zustand. */
export interface PlayerState {
  // ── Pista activa ──
  currentTrackId: string | null;
  /** Metadatos cacheados de la pista activa (sin audioBlob). */
  currentTrackMeta: TrackSummary | null;
  isPlaying: boolean;

  // ── Progreso ──
  /** Posición actual de reproducción en segundos. */
  currentTime: number;
  /** Duración total de la pista activa en segundos. */
  duration: number;

  // ── Doble Cola ──
  /** Cola prioritaria FIFO — canciones añadidas manualmente. */
  userQueue: string[];
  /** Cola secundaria — pistas de la playlist/álbum activo. */
  contextQueue: string[];
  /** Respaldo del orden original para restaurar al desactivar shuffle. */
  originalContextQueue: string[];
  /** Historial real de pistas reproducidas (máx. últimas 50). */
  history: string[];
  /** Nombre legible del contexto activo (ej. "Tu biblioteca" o nombre de playlist). */
  contextName: string | null;

  // ── Favoritos e historial reciente (solo IDs) ──
  favoriteTrackIds: string[];
  /** Últimas 30 pistas reproducidas, la más reciente primero. */
  recentPlays: RecentPlay[];

  // ── Modos y UI del reproductor ──
  shuffle: boolean;
  repeatMode: RepeatMode;
  isFullScreenOpen: boolean;
  isQueueOpen: boolean;

  // ── Temporizador de apagado (Sleep Timer) ──
  sleepTimerMode: SleepTimerMode;
  /** Timestamp en ms en el que debe pausarse la reproducción (solo modo 'timed'). */
  sleepTimerEndAt: number | null;
  /** Contador ligero para refrescar carátulas/metadatos editados en vistas activas. */
  metadataVersion: number;
}

// ─── Player Actions ─────────────────────────────────────────────────────────
/** Acciones que mutan el PlayerState. Separadas para claridad en Zustand. */
export interface PlayerActions {
  // ── Reproducción ──
  /** Inicia la reproducción de una pista por su ID. */
  playTrack: (trackId: string) => Promise<void>;
  /** Alterna Play / Pause. */
  togglePlayPause: () => void;
  /** Avanza a la siguiente pista respetando la jerarquía de colas. */
  playNext: () => Promise<void>;
  /** Retrocede a la pista anterior o reinicia la actual (< 3 s). */
  playPrevious: () => Promise<void>;
  /** Busca una posición concreta en la pista (seek). */
  seekTo: (time: number) => void;

  // ── Cola ──
  /** Encola una pista al final de userQueue. */
  addToQueue: (trackId: string) => void;
  /** Inserta una pista al principio de userQueue (sin tocar contextQueue). */
  playNextInQueue: (trackId: string) => void;
  /** Elimina una pista de userQueue por su índice. */
  removeFromQueue: (index: number) => void;
  /** Vacía por completo userQueue. */
  clearUserQueue: () => void;
  /** Reordena userQueue moviendo un elemento (alias de reorderUserQueue). */
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  /** Reordena userQueue moviendo un elemento sin afectar a la pista activa. */
  reorderUserQueue: (fromIndex: number, toIndex: number) => void;
  /** Reordena las próximas pistas de contextQueue sin tocar currentTrackId. */
  reorderContextQueue: (fromIndex: number, toIndex: number) => void;
  /** Salta y reproduce una pista directamente desde userQueue o contextQueue. */
  playFromQueue: (source: 'user' | 'context', index: number) => Promise<void>;
  /** Carga una playlist/álbum como contexto de reproducción. */
  setContextQueue: (trackIds: string[], startIndex?: number, contextName?: string) => Promise<void>;
  /** Limpia una pista eliminada de todas las colas, historial y reproducción activa. */
  removeTrackEverywhere: (trackId: string) => Promise<void>;

  /** Añade o quita una pista de Favoritas. */
  toggleFavorite: (trackId: string) => void;

  // ── Modos y UI del reproductor ──
  /** Alterna shuffle (baraja/restaura solo contextQueue). */
  toggleShuffle: () => void;
  /** Cicla el modo de repetición: off → context → track → off. */
  cycleRepeatMode: () => void;
  /** Abre o cierra el reproductor a pantalla completa. */
  setFullScreenOpen: (open: boolean) => void;
  /** Abre o cierra el panel de cola. */
  setQueueOpen: (open: boolean) => void;

  // ── Temporizador de apagado (Sleep Timer) ──
  /** Activa el temporizador para pausar la reproducción tras `minutes` minutos. */
  setSleepTimerMinutes: (minutes: number) => void;
  /** Activa el temporizador para pausar al terminar la pista actual. */
  setSleepTimerEndOfTrack: () => void;
  /** Cancela cualquier temporizador activo. */
  cancelSleepTimer: () => void;
  /** Refresca metadatos editados en memoria (y en la pista activa si coincide). */
  applyTrackMetadataUpdate: (summary: TrackSummary) => void;

  // ── Sincronización interna (desde audioController) ──
  /** Actualiza currentTime (llamado por timeupdate del audio). */
  _setCurrentTime: (time: number) => void;
  /** Actualiza duration (llamado por loadedmetadata del audio). */
  _setDuration: (duration: number) => void;
  /** Marca la pista como terminada (llamado por ended). */
  _onTrackEnded: () => Promise<void>;
  /** Establece metadatos de la pista actual en el store. */
  _setCurrentTrackMeta: (meta: TrackSummary | null) => void;
  /** Fuerza el estado isPlaying (sincronización con audio real). */
  _setIsPlaying: (playing: boolean) => void;
}
