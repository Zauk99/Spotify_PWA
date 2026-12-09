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
let activeDb: IDBPDatabase<MusicDB> | null = null;

function getDB(): Promise<IDBPDatabase<MusicDB>> {
  if (!dbPromise) {
    const opening = openDB<MusicDB>(DB_NAME, DB_VERSION, {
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
      blocking() {
        activeDb?.close();
        activeDb = null;
        dbPromise = null;
      },
      terminated() {
        activeDb = null;
        dbPromise = null;
      },
    })
      .then((db) => {
        activeDb = db;
        return db;
      })
      .catch((err) => {
        activeDb = null;
        if (dbPromise === opening) {
          dbPromise = null;
        }
        throw err;
      });

    dbPromise = opening;
  }
  return dbPromise;
}

// ─── Mappers internos ───────────────────────────────────────────────────────

function toSummary(record: TrackRecord): TrackSummary {
  return {
    id: record.id,
    title: record.title,
    artist: record.artist,
    album: record.album,
    duration: record.duration,
    contentHash: record.contentHash,
    createdAt: record.createdAt,
  };
}

function toMetadata(record: TrackRecord): TrackMetadata {
  return {
    ...toSummary(record),
    coverBlob: record.coverBlob,
  };
}

// ─── Track CRUD ─────────────────────────────────────────────────────────────

/** Guarda un TrackRecord completo (metadatos + audioBlob) en IndexedDB. */
export async function addTrack(track: TrackRecord): Promise<void> {
  const db = await getDB();
  await db.put('tracks', track);
}

export interface TrackMetadataUpdates {
  title: string;
  artist: string;
  album: string;
  coverBlob?: Blob | null;
}

/**
 * Actualiza únicamente `title`, `artist`, `album` y opcionalmente `coverBlob`
 * en IndexedDB, preservando intactos `id`, `audioBlob`, `duration`, `contentHash` y `createdAt`.
 */
export async function updateTrackMetadata(
  trackId: string,
  updates: TrackMetadataUpdates,
): Promise<TrackMetadata> {
  const db = await getDB();
  const tx = db.transaction('tracks', 'readwrite');
  const store = tx.objectStore('tracks');
  const existing = await store.get(trackId);

  if (!existing) {
    await tx.done;
    throw new Error(`No se encontró la pista "${trackId}" en la biblioteca local.`);
  }

  const nextTitle = updates.title.trim();
  if (!nextTitle) {
    await tx.done;
    throw new Error('El título de la canción es obligatorio.');
  }

  const nextArtist = updates.artist.trim();
  const nextAlbum = updates.album.trim();
  const coverUnchanged = updates.coverBlob === undefined;

  // Evita reescribir el registro (y su audioBlob) si no hubo cambios reales.
  if (
    coverUnchanged &&
    existing.title === nextTitle &&
    existing.artist === nextArtist &&
    existing.album === nextAlbum
  ) {
    await tx.done;
    return toMetadata(existing);
  }

  // Preserva la referencia original de audioBlob sin clonarla ni alterarla.
  const updated: TrackRecord = {
    id: existing.id,
    title: nextTitle,
    artist: nextArtist,
    album: nextAlbum,
    duration: existing.duration,
    audioBlob: existing.audioBlob,
    contentHash: existing.contentHash,
    createdAt: existing.createdAt,
  };

  if (updates.coverBlob instanceof Blob) {
    updated.coverBlob = updates.coverBlob;
  } else if (updates.coverBlob !== null && existing.coverBlob) {
    updated.coverBlob = existing.coverBlob;
  }

  await store.put(updated);
  await tx.done;
  return toMetadata(updated);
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
  return toMetadata(record);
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
  return allRecords.map(toSummary).reverse();
}

/** Devuelve todos los metadatos de tracks (sin audioBlob) ordenados por createdAt desc. */
export async function getAllTrackMetadata(): Promise<TrackMetadata[]> {
  const db = await getDB();
  const allRecords = await db.getAllFromIndex('tracks', 'by-createdAt');
  return allRecords.map(toMetadata).reverse();
}

/** Devuelve metadatos de un lote de tracks por sus IDs (preserva el orden). */
export async function getTrackMetadataBatch(ids: string[]): Promise<TrackMetadata[]> {
  const db = await getDB();
  const tx = db.transaction('tracks', 'readonly');
  const store = tx.objectStore('tracks');

  const results: TrackMetadata[] = [];
  for (const id of ids) {
    const record = await store.get(id);
    if (record) results.push(toMetadata(record));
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
    if (record) results.push(toSummary(record));
  }

  await tx.done;
  return results;
}

/**
 * Elimina una pista de IndexedDB y limpia su referencia de `trackIds` en todas
 * las playlists manuales dentro de UNA única transacción `readwrite` atómica.
 */
export async function deleteTrack(id: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['tracks', 'playlists'], 'readwrite');
  const tracksStore = tx.objectStore('tracks');
  const playlistsStore = tx.objectStore('playlists');

  await tracksStore.delete(id);

  let cursor = await playlistsStore.openCursor();
  while (cursor) {
    const playlist = cursor.value;
    if (!playlist.smartRule && playlist.trackIds.includes(id)) {
      await cursor.update({
        ...playlist,
        trackIds: playlist.trackIds.filter((trackId) => trackId !== id),
      });
    }
    cursor = await cursor.continue();
  }

  await tx.done;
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

/** Añade un trackId al final de una playlist en una única transacción readwrite. */
export async function addTrackToPlaylist(playlistId: string, trackId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('playlists', 'readwrite');
  const store = tx.objectStore('playlists');
  const playlist = await store.get(playlistId);

  if (playlist && !playlist.trackIds.includes(trackId)) {
    await store.put({
      ...playlist,
      trackIds: [...playlist.trackIds, trackId],
    });
  }

  await tx.done;
}

/** Elimina un trackId de una playlist en una única transacción readwrite. */
export async function removeTrackFromPlaylist(playlistId: string, trackId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('playlists', 'readwrite');
  const store = tx.objectStore('playlists');
  const playlist = await store.get(playlistId);

  if (playlist && playlist.trackIds.includes(trackId)) {
    await store.put({
      ...playlist,
      trackIds: playlist.trackIds.filter((id) => id !== trackId),
    });
  }

  await tx.done;
}

/** Persiste el orden actualizado de `trackIds` en una playlist manual. */
export async function reorderPlaylistTracks(
  playlistId: string,
  trackIds: string[],
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('playlists', 'readwrite');
  const store = tx.objectStore('playlists');
  const playlist = await store.get(playlistId);

  if (playlist && !playlist.smartRule) {
    await store.put({
      ...playlist,
      trackIds: [...trackIds],
    });
  }

  await tx.done;
}
