import type { TrackMetadata, TrackSummary } from '@/types/music';

export const SINGLES_ALBUM_NAME = 'Singles / Sin álbum';
const DEFAULT_ALBUM_NORMALIZED = 'album desconocido';
const DEFAULT_ARTIST_NORMALIZED = 'artista desconocido';
const SLASH_TOKEN = '~slash~';

/**
 * Normaliza una cadena para comparaciones y claves:
 * minúsculas, sin diacríticos y con espacios colapsados.
 */
export function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** Codifica una clave normalizada para usarla en segmentos de URL dinámicos. */
export function encodeRouteKey(key: string): string {
  return encodeURIComponent(key.replace(/\//g, SLASH_TOKEN));
}

/** Decodifica el parámetro de URL dinámico a la clave normalizada original. */
export function decodeRouteKey(param: string): string {
  try {
    return decodeURIComponent(param).replaceAll(SLASH_TOKEN, '/');
  } catch {
    return param.replaceAll(SLASH_TOKEN, '/');
  }
}

/**
 * Extrae la lista deduplicada de artistas de una pista:
 * 1) Divide `track.artist` por `,`, `;` y `ft.`/`feat.`/`featuring` (respeta `&` para dúos).
 * 2) Extrae colaboraciones en `track.title` con formato `(ft. ...)` / `[feat. ...]`,
 *    dividiendo múltiples colaboradores por `,`, `;` o `&`.
 * 3) Deduplica por `normalizeKey` preservando el nombre original.
 */
export function extractArtists(
  track: Pick<TrackMetadata, 'title' | 'artist'>,
): string[] {
  const seen = new Set<string>();
  const artists: string[] = [];

  const pushCandidate = (raw: string) => {
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    if (!cleaned) return;
    const key = normalizeKey(cleaned);
    if (!key || seen.has(key)) return;
    seen.add(key);
    artists.push(cleaned);
  };

  // 1. Artistas del campo `artist` (sin partir por `&`)
  const rawArtist = track.artist?.trim() ?? '';
  if (rawArtist) {
    const parts = rawArtist.split(/\s*(?:,|;|\b(?:ft\.|feat\.|featuring|\bft\b|\bfeat\b))\s*/i);
    for (const part of parts) {
      pushCandidate(part);
    }
  }

  // 2. Artistas invitados dentro del título: (feat. X, Y & Z) o [ft. X]
  const title = track.title ?? '';
  const featRegex = /[\(\[]\s*(?:ft\.?|feat\.?|featuring)\s+([^\)\]]+)[\)\]]/gi;
  let match: RegExpExecArray | null;
  while ((match = featRegex.exec(title)) !== null) {
    const guests = match[1].split(/\s*(?:,|;|&)\s*/);
    for (const guest of guests) {
      pushCandidate(guest);
    }
  }

  // Si había "Artista desconocido" pero el título sí traía un artista real, priorizar los reales
  if (artists.length > 1 && normalizeKey(artists[0]) === DEFAULT_ARTIST_NORMALIZED) {
    artists.shift();
  }

  return artists.length > 0 ? artists : ['Artista desconocido'];
}

/** Devuelve el artista principal (primer artista extraído) de una pista. */
export function getPrimaryArtist(
  track: Pick<TrackMetadata, 'title' | 'artist'>,
): string {
  return extractArtists(track)[0] ?? 'Artista desconocido';
}

// ─── Agrupadores de Artistas y Álbumes ──────────────────────────────────────

export interface ArtistGroup {
  key: string;
  name: string;
  tracks: TrackSummary[];
  coverTrackId: string | null;
}

export interface AlbumGroup {
  key: string;
  name: string;
  primaryArtist: string;
  tracks: TrackSummary[];
  coverTrackId: string | null;
}

export function groupTracksByArtist(
  tracks: TrackSummary[],
  coverIds?: ReadonlySet<string>,
): ArtistGroup[] {
  const map = new Map<string, ArtistGroup>();

  for (const track of tracks) {
    const trackArtists = extractArtists(track);
    for (const artistName of trackArtists) {
      const key = normalizeKey(artistName);
      if (!key) continue;

      let group = map.get(key);
      if (!group) {
        group = { key, name: artistName, tracks: [], coverTrackId: null };
        map.set(key, group);
      }
      group.tracks.push(track);
      if (!group.coverTrackId && (!coverIds || coverIds.has(track.id))) {
        group.coverTrackId = track.id;
      }
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }),
  );
}

function resolveAlbumDisplayName(rawAlbum: string): string {
  const trimmed = rawAlbum?.trim() ?? '';
  if (!trimmed || normalizeKey(trimmed) === DEFAULT_ALBUM_NORMALIZED) {
    return SINGLES_ALBUM_NAME;
  }
  return trimmed;
}

export function groupTracksByAlbum(
  tracks: TrackSummary[],
  coverIds?: ReadonlySet<string>,
): AlbumGroup[] {
  const map = new Map<
    string,
    {
      key: string;
      name: string;
      tracks: TrackSummary[];
      coverTrackId: string | null;
      artistFreq: Map<string, { name: string; count: number }>;
    }
  >();

  for (const track of tracks) {
    const displayName = resolveAlbumDisplayName(track.album);
    const key = normalizeKey(displayName);

    let entry = map.get(key);
    if (!entry) {
      entry = {
        key,
        name: displayName,
        tracks: [],
        coverTrackId: null,
        artistFreq: new Map(),
      };
      map.set(key, entry);
    }

    entry.tracks.push(track);
    if (!entry.coverTrackId && (!coverIds || coverIds.has(track.id))) {
      entry.coverTrackId = track.id;
    }

    const primary = getPrimaryArtist(track);
    const pKey = normalizeKey(primary);
    const prev = entry.artistFreq.get(pKey);
    if (prev) {
      prev.count += 1;
    } else {
      entry.artistFreq.set(pKey, { name: primary, count: 1 });
    }
  }

  return Array.from(map.values())
    .map((entry): AlbumGroup => {
      let topArtist = 'Varios artistas';
      let topCount = 0;
      for (const candidate of entry.artistFreq.values()) {
        if (candidate.count > topCount) {
          topCount = candidate.count;
          topArtist = candidate.name;
        }
      }
      return {
        key: entry.key,
        name: entry.name,
        primaryArtist: topArtist,
        tracks: entry.tracks,
        coverTrackId: entry.coverTrackId,
      };
    })
    .sort((a, b) => {
      if (a.name === SINGLES_ALBUM_NAME) return 1;
      if (b.name === SINGLES_ALBUM_NAME) return -1;
      return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
    });
}
