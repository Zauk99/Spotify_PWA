// ─── Backup y restauración local en JSON (sin Blobs) ───────────────────────
// Exporta e importa únicamente metadatos ligeros de Favoritos y Playlists.
// NUNCA incluye `audioBlob` ni `coverBlob`.

import type { Playlist, PlaylistSmartRule, TrackSummary } from '@/types/music';
import { getAllPlaylists, getAllTrackSummaries, savePlaylist } from '@/lib/db';
import { normalizeKey } from '@/lib/metadataParser';
import { saveFavorites } from '@/lib/playerPersistence';
import { usePlayerStore } from '@/store/usePlayerStore';

export const BACKUP_SCHEMA_VERSION = 1 as const;
export const BACKUP_APP_ID = 'kova' as const;

const DURATION_TOLERANCE_SEC = 2;

export interface BackupTrackRef {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
}

export interface BackupPlaylist {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  smartRule?: PlaylistSmartRule;
  tracks: BackupTrackRef[];
}

export interface KovaBackupV1 {
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  app: typeof BACKUP_APP_ID;
  exportedAt: string;
  favorites: BackupTrackRef[];
  playlists: BackupPlaylist[];
}

export interface BackupImportSummary {
  playlistsImported: number;
  favoritesRestored: number;
  missingTracks: number;
}

function toBackupTrackRef(track: TrackSummary): BackupTrackRef {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    duration: track.duration,
  };
}

function formatBackupDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** Construye el payload JSON versionado con favoritos y playlists (sin Blobs). */
export async function createBackupPayload(): Promise<KovaBackupV1> {
  const [summaries, playlists] = await Promise.all([
    getAllTrackSummaries(),
    getAllPlaylists(),
  ]);

  const byId = new Map<string, TrackSummary>();
  for (const track of summaries) {
    byId.set(track.id, track);
  }

  const favoriteIds = usePlayerStore.getState().favoriteTrackIds;
  const favorites: BackupTrackRef[] = [];
  const seenFavs = new Set<string>();
  for (const id of favoriteIds) {
    if (seenFavs.has(id)) continue;
    const found = byId.get(id);
    if (!found) continue;
    seenFavs.add(id);
    favorites.push(toBackupTrackRef(found));
  }

  const backupPlaylists: BackupPlaylist[] = playlists.map((pl) => {
    const tracks: BackupTrackRef[] = [];
    if (!pl.smartRule) {
      for (const id of pl.trackIds) {
        const found = byId.get(id);
        if (found) tracks.push(toBackupTrackRef(found));
      }
    }
    return {
      id: pl.id,
      name: pl.name,
      ...(pl.description ? { description: pl.description } : {}),
      createdAt: pl.createdAt,
      ...(pl.smartRule ? { smartRule: pl.smartRule } : {}),
      tracks,
    };
  });

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt: new Date().toISOString(),
    favorites,
    playlists: backupPlaylists,
  };
}

/** Genera y descarga `kova-backup-YYYY-MM-DD.json`, revocando el ObjectURL al instante. */
export async function exportBackupToJson(): Promise<{
  filename: string;
  playlistsCount: number;
  favoritesCount: number;
}> {
  const payload = await createBackupPayload();
  const filename = `kova-backup-${formatBackupDate(new Date())}.json`;
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }

  return {
    filename,
    playlistsCount: payload.playlists.length,
    favoritesCount: payload.favorites.length,
  };
}

// ─── Validación estricta del JSON de importación ────────────────────────────

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateTrackRef(raw: unknown, label: string): BackupTrackRef {
  if (!isPlainObject(raw)) {
    throw new Error(`Formato inválido en ${label}: cada canción debe ser un objeto.`);
  }
  if (typeof raw.id !== 'string' || raw.id.trim() === '') {
    throw new Error(`Formato inválido en ${label}: falta el identificador de pista.`);
  }
  if (
    typeof raw.title !== 'string' ||
    typeof raw.artist !== 'string' ||
    typeof raw.album !== 'string'
  ) {
    throw new Error(`Formato inválido en ${label}: faltan metadatos de texto.`);
  }
  if (typeof raw.duration !== 'number' || !Number.isFinite(raw.duration) || raw.duration < 0) {
    throw new Error(`Formato inválido en ${label}: la duración de la pista no es válida.`);
  }

  return {
    id: raw.id,
    title: raw.title,
    artist: raw.artist,
    album: raw.album,
    duration: raw.duration,
  };
}

function validateSmartRule(raw: unknown, label: string): PlaylistSmartRule {
  if (!isPlainObject(raw)) {
    throw new Error(`Formato inválido en ${label}: smartRule no es un objeto.`);
  }
  if (
    raw.type !== 'artist' ||
    typeof raw.artistKey !== 'string' ||
    raw.artistKey.trim() === '' ||
    typeof raw.artistName !== 'string' ||
    raw.artistName.trim() === ''
  ) {
    throw new Error(`Formato inválido en ${label}: regla de playlist inteligente no válida.`);
  }
  return {
    type: 'artist',
    artistKey: raw.artistKey,
    artistName: raw.artistName,
  };
}

function validatePlaylist(raw: unknown, index: number): BackupPlaylist {
  const label = `playlists[${index}]`;
  if (!isPlainObject(raw)) {
    throw new Error(`Formato inválido en ${label}: cada playlist debe ser un objeto.`);
  }
  if (typeof raw.id !== 'string' || raw.id.trim() === '') {
    throw new Error(`Formato inválido en ${label}: falta el ID de la playlist.`);
  }
  if (typeof raw.name !== 'string' || raw.name.trim() === '') {
    throw new Error(`Formato inválido en ${label}: falta el nombre de la playlist.`);
  }
  if (raw.description !== undefined && typeof raw.description !== 'string') {
    throw new Error(`Formato inválido en ${label}: la descripción debe ser texto.`);
  }
  if (typeof raw.createdAt !== 'number' || !Number.isFinite(raw.createdAt) || raw.createdAt < 0) {
    throw new Error(`Formato inválido en ${label}: fecha de creación no válida.`);
  }
  if (!Array.isArray(raw.tracks)) {
    throw new Error(`Formato inválido en ${label}: falta la lista de canciones.`);
  }

  const smartRule =
    raw.smartRule !== undefined ? validateSmartRule(raw.smartRule, label) : undefined;
  const tracks = raw.tracks.map((item, i) => validateTrackRef(item, `${label}.tracks[${i}]`));

  return {
    id: raw.id,
    name: raw.name.trim(),
    ...(raw.description !== undefined ? { description: raw.description } : {}),
    createdAt: raw.createdAt,
    ...(smartRule ? { smartRule } : {}),
    tracks,
  };
}

export function parseAndValidateBackup(jsonText: string): KovaBackupV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('El archivo no contiene un JSON válido.');
  }

  if (!isPlainObject(parsed)) {
    throw new Error('El archivo de backup tiene una estructura no válida.');
  }
  if (parsed.app !== BACKUP_APP_ID) {
    throw new Error('Este archivo no corresponde a un backup de Kova.');
  }
  if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new Error(
      `Versión de esquema no compatible (${String(parsed.schemaVersion ?? 'desconocida')}).`,
    );
  }
  if (typeof parsed.exportedAt !== 'string' || parsed.exportedAt.trim() === '') {
    throw new Error('Falta la fecha de exportación en el archivo de backup.');
  }
  if (!Array.isArray(parsed.favorites)) {
    throw new Error('Falta la lista de favoritos en el archivo de backup.');
  }
  if (!Array.isArray(parsed.playlists)) {
    throw new Error('Falta la lista de playlists en el archivo de backup.');
  }

  const favorites = parsed.favorites.map((item, i) => validateTrackRef(item, `favorites[${i}]`));
  const playlists = parsed.playlists.map((item, i) => validatePlaylist(item, i));

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt: parsed.exportedAt,
    favorites,
    playlists,
  };
}

// ─── Emparejamiento y fusión sin sobrescritura destructiva ──────────────────

function makeTitleArtistKey(title: string, artist: string): string {
  return `${normalizeKey(title)}::${normalizeKey(artist)}`;
}

function buildLocalTrackIndex(tracks: TrackSummary[]) {
  const byId = new Map<string, TrackSummary>();
  const byTitleArtist = new Map<string, TrackSummary[]>();

  for (const track of tracks) {
    byId.set(track.id, track);
    const key = makeTitleArtistKey(track.title, track.artist);
    const bucket = byTitleArtist.get(key);
    if (bucket) bucket.push(track);
    else byTitleArtist.set(key, [track]);
  }

  return { byId, byTitleArtist };
}

function matchLocalTrack(
  ref: BackupTrackRef,
  index: ReturnType<typeof buildLocalTrackIndex>,
): TrackSummary | null {
  const exact = index.byId.get(ref.id);
  if (exact) return exact;

  const key = makeTitleArtistKey(ref.title, ref.artist);
  const candidates = index.byTitleArtist.get(key);
  if (!candidates || candidates.length === 0) return null;

  if (ref.duration > 0) {
    let best: TrackSummary | null = null;
    let bestDiff = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) {
      if (candidate.duration <= 0) {
        if (!best) best = candidate;
        continue;
      }
      const diff = Math.abs(candidate.duration - ref.duration);
      if (diff <= DURATION_TOLERANCE_SEC && diff < bestDiff) {
        best = candidate;
        bestDiff = diff;
      }
    }
    return best;
  }

  return candidates[0];
}

function disambiguatePlaylistName(baseName: string, usedNormalizedNames: Set<string>): string {
  if (!usedNormalizedNames.has(normalizeKey(baseName))) {
    return baseName;
  }
  const firstCandidate = `${baseName} (importada)`;
  if (!usedNormalizedNames.has(normalizeKey(firstCandidate))) {
    return firstCandidate;
  }
  let counter = 2;
  while (usedNormalizedNames.has(normalizeKey(`${baseName} (importada ${counter})`))) {
    counter += 1;
  }
  return `${baseName} (importada ${counter})`;
}

/**
 * Valida el archivo JSON de backup y fusiona favoritos y playlists con la biblioteca local.
 * No escribe nada si la validación falla.
 */
export async function importBackupFromJson(jsonText: string): Promise<BackupImportSummary> {
  // 1. Validación estricta antes de cualquier escritura.
  const backup = parseAndValidateBackup(jsonText);

  // 2. Cargar biblioteca y playlists actuales.
  const [localTracks, existingPlaylists] = await Promise.all([
    getAllTrackSummaries(),
    getAllPlaylists(),
  ]);
  const trackIndex = buildLocalTrackIndex(localTracks);
  const missingKeys = new Set<string>();

  const resolveRef = (ref: BackupTrackRef): string | null => {
    const matched = matchLocalTrack(ref, trackIndex);
    if (matched) return matched.id;
    missingKeys.add(ref.id || makeTitleArtistKey(ref.title, ref.artist));
    return null;
  };

  // 3. Fusionar favoritos sin duplicados.
  const currentFavorites = usePlayerStore.getState().favoriteTrackIds;
  const favSet = new Set<string>(currentFavorites);
  const addedFavorites: string[] = [];

  for (const ref of backup.favorites) {
    const localId = resolveRef(ref);
    if (localId && !favSet.has(localId)) {
      favSet.add(localId);
      addedFavorites.push(localId);
    }
  }

  if (addedFavorites.length > 0) {
    const mergedFavorites = [...addedFavorites, ...currentFavorites];
    saveFavorites(mergedFavorites);
    usePlayerStore.setState({ favoriteTrackIds: mergedFavorites });
  }

  // 4. Crear o fusionar playlists sin sobrescribir playlists distintas con el mismo nombre.
  const existingById = new Map<string, Playlist>();
  const usedNames = new Set<string>();
  for (const pl of existingPlaylists) {
    existingById.set(pl.id, pl);
    usedNames.add(normalizeKey(pl.name));
  }

  let playlistsImported = 0;

  for (const bp of backup.playlists) {
    const matchedIds: string[] = [];
    const seenInPlaylist = new Set<string>();
    for (const ref of bp.tracks) {
      const localId = resolveRef(ref);
      if (localId && !seenInPlaylist.has(localId)) {
        seenInPlaylist.add(localId);
        matchedIds.push(localId);
      }
    }

    const existing = existingById.get(bp.id);
    if (existing) {
      if (!existing.smartRule && !bp.smartRule) {
        const existingSet = new Set(existing.trackIds);
        const toAppend = matchedIds.filter((id) => !existingSet.has(id));
        if (toAppend.length > 0) {
          await savePlaylist({
            ...existing,
            trackIds: [...existing.trackIds, ...toAppend],
          });
        }
      }
      playlistsImported += 1;
      continue;
    }

    const finalName = disambiguatePlaylistName(bp.name, usedNames);
    usedNames.add(normalizeKey(finalName));

    const created: Playlist = {
      id: bp.id,
      name: finalName,
      ...(bp.description ? { description: bp.description } : {}),
      trackIds: bp.smartRule ? [] : matchedIds,
      ...(bp.smartRule ? { smartRule: bp.smartRule } : {}),
      createdAt: bp.createdAt,
    };

    await savePlaylist(created);
    existingById.set(created.id, created);
    playlistsImported += 1;
  }

  return {
    playlistsImported,
    favoritesRestored: addedFavorites.length,
    missingTracks: missingKeys.size,
  };
}
