// ─── IndexedDB — Esquema relacional cliente (idb wrapper) ──────────────────
// Store `tracks`: metadatos + audioBlob indexados por `id`.
// Store `playlists`: objetos ligeros con `trackIds: string[]` (solo refs).
// NUNCA se duplican Blobs dentro de playlists.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { TrackRecord, TrackMetadata, TrackSummary, Playlist } from '@/types/music';
import { extractArtists, normalizeKey } from '@/lib/metadataParser';

// ─── Schema ─────────────────────────────────────────────────────────────────
interface MusicDB extends DBSchema {
  tracks: {
    key: string;
    value: TrackRecord;
    indexes: {
      'by-title': string;
      'by-artist': string;
      'by-album': string;
      'by-createdAt': number;
    };
  };
  playlists: {
    key: string;
    value: Playlist;
    indexes: {
      'by-name': string;
      'by-createdAt': number;
    };
  };
}

// ─── Database Singleton ─────────────────────────────────────────────────────
const DB_NAME = 'spotify-local-pwa';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<MusicDB>> | null = null;

function getDB(): Promise<IDBPDatabase<MusicDB>> {
  if (!dbPromise) {
    dbPromise = openDB<MusicDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // ── Tracks Store ──
        if (!db.objectStoreNames.contains('tracks')) {
          const trackStore = db.createObjectStore('tracks', { keyPath: 'id' });
          trackStore.createIndex('by-title', 'title');
          trackStore.createIndex('by-artist', 'artist');
          trackStore.createIndex('by-album', 'album');
          trackStore.createIndex('by-createdAt', 'createdAt');
        }

        // ── Playlists Store ──
        if (!db.objectStoreNames.contains('playlists')) {
          const playlistStore = db.createObjectStore('playlists', { keyPath: 'id' });
          playlistStore.createIndex('by-name', 'name');
          playlistStore.createIndex('by-createdAt', 'createdAt');
        }
      },
    });
  }
  return dbPromise;
}

// ─── Track CRUD ─────────────────────────────────────────────────────────────

/** Guarda un TrackRecord completo (metadatos + audioBlob) en IndexedDB. */
export async function addTrack(track: TrackRecord): Promise<void> {
  const db = await getDB();
  await db.put('tracks', track);
}

/** Recupera el registro completo (incluido audioBlob) — SOLO al reproducir. */
export async function getTrackRecord(id: string): Promise<TrackRecord | undefined> {
  const db = await getDB();
  return db.get('tracks', id);
}

/**
 * Recupera únicamente los metadatos ligeros de una pista (sin audioBlob).
 * Ideal para listar en la UI sin saturar la RAM.
 */
export async function getTrackMetadata(id: string): Promise<TrackMetadata | undefined> {
  const record = await getTrackRecord(id);
  if (!record) return undefined;

  // Excluir audioBlob del resultado
  return {
    id: record.id,
    title: record.title,
    artist: record.artist,
    album: record.album,
    duration: record.duration,
    coverBlob: record.coverBlob,
    contentHash: record.contentHash,
    createdAt: record.createdAt,
  };
}

/** Recupera solo la carátula de una pista (para miniaturas en la UI). */
export async function getTrackCover(id: string): Promise<Blob | undefined> {
  const record = await getTrackRecord(id);
  return record?.coverBlob;
}

/** Devuelve resúmenes ligeros (sin audioBlob ni coverBlob) ordenados por createdAt desc. */
export async function getAllTrackSummaries(): Promise<TrackSummary[]> {
  const db = await getDB();
  const allRecords = await db.getAllFromIndex('tracks', 'by-createdAt');

  return allRecords
    .map((record): TrackSummary => ({
      id: record.id,
      title: record.title,
      artist: record.artist,
      album: record.album,
      duration: record.duration,
      contentHash: record.contentHash,
      createdAt: record.createdAt,
    }))
    .reverse();
}

/** Devuelve todos los metadatos de tracks (sin audioBlob) ordenados por createdAt desc. */
export async function getAllTrackMetadata(): Promise<TrackMetadata[]> {
  const db = await getDB();
  const allRecords = await db.getAllFromIndex('tracks', 'by-createdAt');

  return allRecords
    .map((record): TrackMetadata => ({
      id: record.id,
      title: record.title,
      artist: record.artist,
      album: record.album,
      duration: record.duration,
      coverBlob: record.coverBlob,
      contentHash: record.contentHash,
      createdAt: record.createdAt,
    }))
    .reverse(); // Más recientes primero
}

/** Devuelve metadatos de un lote de tracks por sus IDs (preserva el orden). */
export async function getTrackMetadataBatch(ids: string[]): Promise<TrackMetadata[]> {
  const db = await getDB();
  const tx = db.transaction('tracks', 'readonly');
  const store = tx.objectStore('tracks');

  const results: TrackMetadata[] = [];
  for (const id of ids) {
    const record = await store.get(id);
    if (record) {
      results.push({
        id: record.id,
        title: record.title,
        artist: record.artist,
        album: record.album,
        duration: record.duration,
        coverBlob: record.coverBlob,
        contentHash: record.contentHash,
        createdAt: record.createdAt,
      });
    }
  }

  await tx.done;
  return results;
}

/** Devuelve resúmenes ligeros (sin Blobs) de un lote de tracks por IDs en orden. */
export async function getTrackSummariesBatch(ids: string[]): Promise<TrackSummary[]> {
  if (ids.length === 0) return [];
  const db = await getDB();
  const tx = db.transaction('tracks', 'readonly');
  const store = tx.objectStore('tracks');

  const results: TrackSummary[] = [];
  for (const id of ids) {
    const record = await store.get(id);
    if (record) {
      results.push({
        id: record.id,
        title: record.title,
        artist: record.artist,
        album: record.album,
        duration: record.duration,
        contentHash: record.contentHash,
        createdAt: record.createdAt,
      });
    }
  }

  await tx.done;
  return results;
}

/** Elimina una pista de IndexedDB (libera el Blob de la DB). */
export async function deleteTrack(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('tracks', id);
}

/** Devuelve el número total de pistas importadas. */
export async function getTrackCount(): Promise<number> {
  const db = await getDB();
  return db.count('tracks');
}

/** Devuelve el conjunto de IDs de pistas que disponen de coverBlob en IndexedDB. */
export async function getTrackIdsWithCover(): Promise<Set<string>> {
  const db = await getDB();
  const tx = db.transaction('tracks', 'readonly');
  const ids = new Set<string>();
  let cursor = await tx.store.openCursor();
  while (cursor) {
    if (cursor.value.coverBlob) {
      ids.add(cursor.value.id);
    }
    cursor = await cursor.continue();
  }
  await tx.done;
  return ids;
}

/**
 * Resuelve las pistas de una playlist:
 * • Si tiene `smartRule` de tipo `'artist'`, filtra dinámicamente todas las
 *   canciones cuyo `extractArtists(track)` coincida con `artistKey` (más recientes primero).
 * • Si es manual, preserva el orden exacto de `playlist.trackIds`.
 */
export function resolvePlaylistTracks<T extends TrackSummary>(
  playlist: Playlist,
  allTracks: T[],
): T[] {
  if (playlist.smartRule?.type === 'artist') {
    const targetKey = playlist.smartRule.artistKey;
    return allTracks
      .filter((track) =>
        extractArtists(track).some((artist) => normalizeKey(artist) === targetKey),
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  if (playlist.trackIds.length === 0) return [];
  const byId = new Map<string, T>();
  for (const track of allTracks) {
    byId.set(track.id, track);
  }

  const resolved: T[] = [];
  for (const id of playlist.trackIds) {
    const found = byId.get(id);
    if (found) resolved.push(found);
  }
  return resolved;
}

// ─── Playlist CRUD ──────────────────────────────────────────────────────────

/** Crea o actualiza una playlist (solo referencias por ID, sin Blobs de tracks). */
export async function savePlaylist(playlist: Playlist): Promise<void> {
  const db = await getDB();
  await db.put('playlists', playlist);
}

/** Recupera una playlist por su ID. */
export async function getPlaylist(id: string): Promise<Playlist | undefined> {
  const db = await getDB();
  return db.get('playlists', id);
}

/** Devuelve todas las playlists ordenadas por createdAt descendente. */
export async function getAllPlaylists(): Promise<Playlist[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex('playlists', 'by-createdAt');
  return all.reverse();
}

/** Elimina una playlist (no elimina las pistas referenciadas). */
export async function deletePlaylist(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('playlists', id);
}

/** Añade un trackId al final de una playlist existente (si no está ya). */
export async function addTrackToPlaylist(playlistId: string, trackId: string): Promise<void> {
  const db = await getDB();
  const playlist = await db.get('playlists', playlistId);
  if (!playlist) return;

  if (!playlist.trackIds.includes(trackId)) {
    playlist.trackIds.push(trackId);
    await db.put('playlists', playlist);
  }
}

/** Elimina un trackId de una playlist existente. */
export async function removeTrackFromPlaylist(playlistId: string, trackId: string): Promise<void> {
  const db = await getDB();
  const playlist = await db.get('playlists', playlistId);
  if (!playlist) return;

  playlist.trackIds = playlist.trackIds.filter((id) => id !== trackId);
  await db.put('playlists', playlist);
}
