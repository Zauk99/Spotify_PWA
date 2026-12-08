// ─── playerPersistence — localStorage seguro (sesión, favoritos, historial) ─
// Solo IDs y números: jamás Blobs ni ObjectURLs.

import type { RecentPlay, RepeatMode } from '@/types/music';

export const SESSION_KEY = 'kova_session_v1';
export const FAVORITES_KEY = 'kova_favorites_v1';
export const RECENT_KEY = 'kova_history_v1';
export const MAX_RECENT = 30;

export interface SavedSession {
  currentTrackId: string;
  currentTime: number;
  contextQueue: string[];
  userQueue: string[];
  originalContextQueue: string[];
  shuffle: boolean;
  repeatMode: RepeatMode;
  contextName?: string | null;
}

function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* modo privado o cuota llena: se ignora */
  }
}

function toIdArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export function loadSession(): SavedSession | null {
  const raw = readJson(SESSION_KEY) as Record<string, unknown> | null;
  if (!raw || typeof raw !== 'object' || typeof raw.currentTrackId !== 'string') return null;
  const time = typeof raw.currentTime === 'number' && Number.isFinite(raw.currentTime) ? raw.currentTime : 0;
  const repeat: RepeatMode =
    raw.repeatMode === 'context' || raw.repeatMode === 'track' ? raw.repeatMode : 'off';
  return {
    currentTrackId: raw.currentTrackId,
    currentTime: Math.max(0, time),
    contextQueue: toIdArray(raw.contextQueue),
    userQueue: toIdArray(raw.userQueue),
    originalContextQueue: toIdArray(raw.originalContextQueue),
    shuffle: raw.shuffle === true,
    repeatMode: repeat,
    contextName: typeof raw.contextName === 'string' ? raw.contextName : null,
  };
}

export function saveSession(session: SavedSession): void {
  writeJson(SESSION_KEY, session);
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignorar */
  }
}

export function loadFavorites(): string[] {
  return Array.from(new Set(toIdArray(readJson(FAVORITES_KEY))));
}

export function saveFavorites(ids: string[]): void {
  writeJson(FAVORITES_KEY, ids);
}

export function loadRecent(): RecentPlay[] {
  const raw = readJson(RECENT_KEY);
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: RecentPlay[] = [];
  for (const item of raw as Array<Partial<RecentPlay> | null>) {
    if (!item || typeof item.trackId !== 'string' || seen.has(item.trackId)) continue;
    seen.add(item.trackId);
    result.push({
      trackId: item.trackId,
      playedAt: typeof item.playedAt === 'number' ? item.playedAt : 0,
    });
  }
  return result.slice(0, MAX_RECENT);
}

export function saveRecent(items: RecentPlay[]): void {
  writeJson(RECENT_KEY, items);
}
