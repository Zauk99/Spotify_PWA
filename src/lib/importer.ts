// ─── Importador de Audio Local (Zero-Dependency ID3v2 / ID3v1 + Metadata) ──
// Extrae título, artista, álbum, duración y carátula (coverBlob) de archivos
// MP3/audio locales sin librerías pesadas y sin saturar la RAM en iOS Safari:
// • Lee solo los bytes de cabecera ID3 mediante `file.slice(...)`.
// • Obtiene duración con un HTMLAudioElement temporal (sin AudioContext) y
//   revoca obligatoriamente el ObjectURL al terminar.

import type { TrackRecord, TrackSummary } from '@/types/music';
import { addTrack, getAllTrackSummaries } from '@/lib/db';

interface ParsedTags {
  title?: string;
  artist?: string;
  album?: string;
  coverBlob?: Blob;
}

export interface ImportProgress {
  completed: number;
  total: number;
  currentFileName: string;
}

export type ImportFailureReason = 'quota' | 'decode' | 'other';

export interface ImportFailure {
  name: string;
  reason: ImportFailureReason;
}

export interface ImportBatchResult {
  imported: TrackSummary[];
  skippedDuplicates: number;
  failed: ImportFailure[];
}

export const IMPORT_IN_PROGRESS_MESSAGE = 'Ya hay una importación en curso';

// Candado a nivel de módulo para impedir importaciones simultáneas
let isImporting = false;

export function isImportInProgress(): boolean {
  return isImporting;
}

// ─── Helpers de generación de ID y fallback ─────────────────────────────────

/** Genera UUID v4 con fallback compatible con contextos HTTP en LAN (iOS dev). */
function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Limpia el nombre del archivo para usarlo como título de respaldo. */
function titleFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  return withoutExt || 'Pista sin título';
}

const GENERIC_TITLES = new Set(['pista sin título', 'unknown', 'untitled', 'track']);

/** Clave normalizada `title::artist` (null si el título es vacío o genérico). */
function buildTrackSignature(title: string, artist: string): string | null {
  const cleanTitle = title.trim().toLowerCase();
  if (!cleanTitle || GENERIC_TITLES.has(cleanTitle)) return null;
  return `${cleanTitle}::${artist.trim().toLowerCase()}`;
}

/** Calcula SHA-256 sobre el ArrayBuffer ya leído, con fallback `size::name`. */
async function computeContentHash(buffer: ArrayBuffer, file: File): Promise<string> {
  if (
    typeof crypto !== 'undefined' &&
    crypto.subtle &&
    typeof crypto.subtle.digest === 'function'
  ) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      const bytes = new Uint8Array(digest);
      let hex = '';
      for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
      }
      return hex;
    } catch {
      /* fallback abajo */
    }
  }
  return `${file.size}::${file.name.trim().toLowerCase()}`;
}

function classifyImportError(err: unknown): ImportFailureReason {
  if (typeof DOMException !== 'undefined' && err instanceof DOMException) {
    if (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22
    ) {
      return 'quota';
    }
    if (err.name === 'EncodingError' || err.name === 'NotSupportedError') {
      return 'decode';
    }
  }
  if (err instanceof Error) {
    if (err.name === 'QuotaExceededError' || /quota/i.test(err.name)) {
      return 'quota';
    }
    if (
      err.name === 'EncodingError' ||
      err.name === 'NotSupportedError' ||
      /decode/i.test(err.name)
    ) {
      return 'decode';
    }
  }
  return 'other';
}

/** Formatea el mensaje resumen tras finalizar la importación de un lote. */
export function formatImportResultToast({
  imported,
  skippedDuplicates,
  failed,
}: ImportBatchResult): string {
  const hasQuotaError = failed.some((f) => f.reason === 'quota');

  if (imported.length === 0 && skippedDuplicates === 0 && failed.length > 0) {
    if (hasQuotaError) {
      return failed.length === 1
        ? `No se pudo importar "${failed[0].name}": almacenamiento lleno`
        : `${failed.length} fallaron: almacenamiento lleno`;
    }
    return failed.length === 1
      ? `Error al importar "${failed[0].name}"`
      : `${failed.length} archivos fallaron al importar`;
  }

  if (imported.length === 0 && skippedDuplicates > 0 && failed.length === 0) {
    return skippedDuplicates === 1
      ? 'Esta canción ya estaba en tu biblioteca'
      : 'Todas las canciones ya estaban en tu biblioteca';
  }

  if (skippedDuplicates === 0 && failed.length === 0) {
    if (imported.length === 1) {
      return `Importada: ${imported[0].title}`;
    }
    if (imported.length > 1) {
      return `${imported.length} canciones importadas`;
    }
    return 'No se seleccionaron archivos';
  }

  const parts: string[] = [];
  if (imported.length > 0) {
    parts.push(
      imported.length === 1 ? '1 importada' : `${imported.length} importadas`,
    );
  }
  if (skippedDuplicates > 0) {
    parts.push(
      skippedDuplicates === 1
        ? '1 duplicada omitida'
        : `${skippedDuplicates} duplicadas omitidas`,
    );
  }
  if (failed.length > 0) {
    const failCount =
      failed.length === 1 ? '1 falló' : `${failed.length} fallaron`;
    parts.push(hasQuotaError ? `${failCount}: almacenamiento lleno` : failCount);
  }

  return parts.join(' · ');
}

// ─── Decodificación ID3 ─────────────────────────────────────────────────────

function readSynchsafeInt(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function removeUnsync(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    out.push(bytes[i]);
    if (bytes[i] === 0xff && i + 1 < bytes.length && bytes[i + 1] === 0x00) {
      i++;
    }
  }
  return new Uint8Array(out);
}

/**
 * Decodifica un frame de texto ID3 preservando múltiples valores separados por `\0`
 * (ID3v2.4), limpiando U+FEFF residuales de BOM UTF-16 y descartando vacíos.
 */
function decodeTextValues(bytes: Uint8Array, encoding: number): string[] {
  if (bytes.length === 0) return [];

  let raw = '';
  try {
    if (encoding === 0) {
      raw = new TextDecoder('iso-8859-1').decode(bytes);
    } else if (encoding === 1) {
      // UTF-16 con BOM
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        raw = new TextDecoder('utf-16be').decode(bytes.subarray(2));
      } else if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        raw = new TextDecoder('utf-16le').decode(bytes.subarray(2));
      } else {
        raw = new TextDecoder('utf-16le').decode(bytes);
      }
    } else if (encoding === 2) {
      raw = new TextDecoder('utf-16be').decode(bytes);
    } else {
      raw = new TextDecoder('utf-8').decode(bytes);
    }
  } catch {
    raw = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }

  return raw
    .split('\0')
    .map((part) => part.replace(/\uFEFF/g, '').trim())
    .filter((part) => part.length > 0);
}

function findNullTerminator(bytes: Uint8Array, start: number, doubleByte: boolean): number {
  if (!doubleByte) {
    for (let i = start; i < bytes.length; i++) {
      if (bytes[i] === 0x00) return i;
    }
    return bytes.length;
  }
  for (let i = start; i + 1 < bytes.length; i += 2) {
    if (bytes[i] === 0x00 && bytes[i + 1] === 0x00) return i;
  }
  return bytes.length;
}

function normalizeImageMime(rawMime: string): string {
  const lower = rawMime.trim().toLowerCase();
  if (lower === 'png' || lower === 'image/png') return 'image/png';
  if (lower === 'webp' || lower === 'image/webp') return 'image/webp';
  if (lower === 'gif' || lower === 'image/gif') return 'image/gif';
  if (lower.startsWith('image/')) return lower;
  return 'image/jpeg';
}

function parseApicFrame(payload: Uint8Array, isV22: boolean): { blob: Blob; picType: number } | null {
  if (payload.length < 6) return null;

  const encoding = payload[0];
  let cursor = 1;
  let mime = 'image/jpeg';

  if (isV22) {
    mime = normalizeImageMime(new TextDecoder('ascii').decode(payload.subarray(1, 4)));
    cursor = 4;
  } else {
    const mimeEnd = findNullTerminator(payload, cursor, false);
    if (mimeEnd >= payload.length) return null;
    mime = normalizeImageMime(new TextDecoder('ascii').decode(payload.subarray(cursor, mimeEnd)));
    cursor = mimeEnd + 1;
  }

  if (cursor >= payload.length) return null;
  const picType = payload[cursor];
  cursor += 1;

  const doubleByte = encoding === 1 || encoding === 2;
  const descEnd = findNullTerminator(payload, cursor, doubleByte);
  const imgStart = descEnd + (doubleByte ? 2 : 1);
  if (imgStart >= payload.length) return null;

  const imgBytes = payload.slice(imgStart);
  if (imgBytes.byteLength === 0) return null;

  return { blob: new Blob([imgBytes], { type: mime }), picType };
}

/** Parsea cabecera ID3v2 (v2.2, v2.3, v2.4) leyendo solo los bytes de etiqueta. */
async function parseId3v2(file: File): Promise<ParsedTags> {
  const result: ParsedTags = {};
  if (file.size < 10) return result;

  const headerBuf = await file.slice(0, 10).arrayBuffer();
  const headerView = new DataView(headerBuf);

  // Magic bytes "ID3"
  if (
    headerView.getUint8(0) !== 0x49 ||
    headerView.getUint8(1) !== 0x44 ||
    headerView.getUint8(2) !== 0x33
  ) {
    return result;
  }

  const versionMajor = headerView.getUint8(3);
  if (versionMajor < 2 || versionMajor > 4) return result;

  const flags = headerView.getUint8(5);
  const tagUnsync = (flags & 0x80) !== 0;
  const hasExtendedHeader = (flags & 0x40) !== 0;
  const tagSize = readSynchsafeInt(headerView, 6);
  if (tagSize <= 0) return result;

  // Limitar lectura máxima a 8 MB para proteger la memoria en iOS
  const bytesToRead = Math.min(tagSize, file.size - 10, 8 * 1024 * 1024);
  const rawBody = new Uint8Array(await file.slice(10, 10 + bytesToRead).arrayBuffer());
  const body = tagUnsync && versionMajor < 4 ? removeUnsync(rawBody) : rawBody;
  const view = new DataView(body.buffer, body.byteOffset, body.byteLength);

  let offset = 0;

  // Saltar extended header si existe
  if (hasExtendedHeader && offset + 4 <= body.length) {
    if (versionMajor === 3) {
      const extSize = view.getUint32(offset);
      offset += 4 + extSize;
    } else if (versionMajor === 4) {
      const extSize = readSynchsafeInt(view, offset);
      offset += extSize;
    }
  }

  let hasFrontCover = false;
  const isV22 = versionMajor === 2;
  const frameHeaderSize = isV22 ? 6 : 10;

  while (offset + frameHeaderSize <= body.length) {
    // Padding con ceros indica fin de frames
    if (body[offset] === 0x00) break;

    let frameId = '';
    let frameSize = 0;
    let frameFlagsLo = 0;

    if (isV22) {
      frameId = String.fromCharCode(body[offset], body[offset + 1], body[offset + 2]);
      frameSize = (body[offset + 3] << 16) | (body[offset + 4] << 8) | body[offset + 5];
    } else {
      frameId = String.fromCharCode(
        body[offset],
        body[offset + 1],
        body[offset + 2],
        body[offset + 3],
      );
      frameSize =
        versionMajor === 4
          ? readSynchsafeInt(view, offset + 4)
          : view.getUint32(offset + 4);
      frameFlagsLo = body[offset + 9];
    }

    offset += frameHeaderSize;
    if (frameSize <= 0 || offset + frameSize > body.length) break;

    let payload = body.subarray(offset, offset + frameSize);
    offset += frameSize;

    // En ID3v2.4 cada frame puede llevar data-length indicator y unsync propio
    if (versionMajor === 4) {
      const hasDataLen = (frameFlagsLo & 0x01) !== 0;
      const frameUnsync = (frameFlagsLo & 0x02) !== 0 || tagUnsync;
      if (hasDataLen && payload.length > 4) {
        payload = payload.subarray(4);
      }
      if (frameUnsync) {
        payload = removeUnsync(payload);
      }
    }

    if (frameId === 'TIT2' || frameId === 'TT2') {
      const values = decodeTextValues(payload.subarray(1), payload[0]);
      if (values[0]) result.title = values[0];
    } else if (frameId === 'TPE1' || frameId === 'TP1') {
      const values = decodeTextValues(payload.subarray(1), payload[0]);
      if (values.length > 0) result.artist = values.join(', ');
    } else if (frameId === 'TALB' || frameId === 'TAL') {
      const values = decodeTextValues(payload.subarray(1), payload[0]);
      if (values[0]) result.album = values[0];
    } else if ((frameId === 'APIC' || frameId === 'PIC') && !hasFrontCover) {
      const parsed = parseApicFrame(payload, isV22);
      if (parsed) {
        result.coverBlob = parsed.blob;
        if (parsed.picType === 0x03) hasFrontCover = true;
      }
    }
  }

  return result;
}

/** Fallback ligero a ID3v1 (últimos 128 bytes del archivo). */
async function parseId3v1(file: File): Promise<ParsedTags> {
  const result: ParsedTags = {};
  if (file.size < 128) return result;

  const tail = new Uint8Array(await file.slice(file.size - 128).arrayBuffer());
  if (tail[0] !== 0x54 || tail[1] !== 0x41 || tail[2] !== 0x47) {
    return result; // No empieza por "TAG"
  }

  const decoder = new TextDecoder('iso-8859-1');
  const title = decoder.decode(tail.subarray(3, 33)).replace(/\0/g, '').trim();
  const artist = decoder.decode(tail.subarray(33, 63)).replace(/\0/g, '').trim();
  const album = decoder.decode(tail.subarray(63, 93)).replace(/\0/g, '').trim();

  if (title) result.title = title;
  if (artist) result.artist = artist;
  if (album) result.album = album;
  return result;
}

// ─── Extracción de duración (HTMLAudioElement temporal, sin AudioContext) ──

function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const tempUrl = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';

    let settled = false;
    const finish = (seconds: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      probe.onloadedmetadata = null;
      probe.onerror = null;
      URL.revokeObjectURL(tempUrl);
      probe.removeAttribute('src');
      probe.load();
      resolve(Number.isFinite(seconds) && seconds > 0 ? seconds : 0);
    };

    const timer = window.setTimeout(() => finish(0), 1500);
    probe.onloadedmetadata = () => finish(probe.duration);
    probe.onerror = () => finish(0);
    probe.src = tempUrl;
  });
}

// ─── API Pública de Importación ─────────────────────────────────────────────

async function processAudioFileWithDedup(
  file: File,
  existingHashes: Set<string>,
  existingSignatures: Set<string>,
): Promise<{ status: 'imported'; summary: TrackSummary } | { status: 'duplicate' }> {
  const arrayBuffer = await file.arrayBuffer();
  const contentHash = await computeContentHash(arrayBuffer, file);

  if (existingHashes.has(contentHash)) {
    return { status: 'duplicate' };
  }

  let tags = await parseId3v2(file);
  if (!tags.title || !tags.artist || !tags.album) {
    const v1 = await parseId3v1(file);
    tags = {
      title: tags.title ?? v1.title,
      artist: tags.artist ?? v1.artist,
      album: tags.album ?? v1.album,
      coverBlob: tags.coverBlob,
    };
  }

  const title = tags.title || titleFromFileName(file.name);
  const artist = tags.artist || 'Artista desconocido';
  const album = tags.album || 'Álbum desconocido';

  const signature = buildTrackSignature(title, artist);
  if (signature && existingSignatures.has(signature)) {
    return { status: 'duplicate' };
  }

  const duration = await readAudioDuration(file);
  const createdAt = Date.now();
  const id = generateId();

  // En iOS Safari PWA guardar un File directo en IndexedDB puede fallar;
  // materializar un Blob explícito antes de la transacción evita el error.
  const audioBlob = new Blob([arrayBuffer], {
    type: file.type || 'audio/mpeg',
  });

  const record: TrackRecord = {
    id,
    title,
    artist,
    album,
    duration,
    coverBlob: tags.coverBlob,
    contentHash,
    audioBlob,
    createdAt,
  };

  await addTrack(record);

  existingHashes.add(contentHash);
  if (signature) existingSignatures.add(signature);

  return {
    status: 'imported',
    summary: {
      id: record.id,
      title: record.title,
      artist: record.artist,
      album: record.album,
      duration: record.duration,
      contentHash: record.contentHash,
      createdAt: record.createdAt,
    },
  };
}

/** Extrae metadatos, guarda un archivo como TrackRecord en IndexedDB y devuelve su TrackSummary. */
export async function importSingleAudioFile(file: File): Promise<TrackSummary | null> {
  const res = await importAudioFiles([file]);
  return res.imported[0] ?? null;
}

async function checkLowStorageEstimate(
  files: File[],
  onWarning?: (message: string) => void,
): Promise<void> {
  if (!onWarning || files.length === 0) return;
  if (typeof navigator === 'undefined' || typeof navigator.storage?.estimate !== 'function') {
    return;
  }

  const totalBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);
  if (totalBytes <= 0) return;

  try {
    const { quota, usage } = await navigator.storage.estimate();
    if (typeof quota === 'number' && typeof usage === 'number' && quota > 0) {
      const freeBytes = Math.max(0, quota - usage);
      // Aviso no bloqueante cuando el espacio libre estimado es claramente menor (< 90% del lote)
      if (freeBytes < totalBytes * 0.9) {
        onWarning('Espacio libre estimado bajo; intentando importar igualmente…');
      }
    }
  } catch {
    /* ignorar si el navegador falla al estimar almacenamiento */
  }
}

/**
 * Importa secuencialmente varios archivos de audio locales omitiendo duplicados
 * (por contentHash SHA-256 o firma title::artist), controlando errores de cuota
 * y evitando importaciones simultáneas mediante candado de módulo.
 */
export async function importAudioFiles(
  files: FileList | File[],
  onProgress?: (progress: ImportProgress) => void,
  onWarning?: (message: string) => void,
): Promise<ImportBatchResult> {
  if (isImporting) {
    throw new Error(IMPORT_IN_PROGRESS_MESSAGE);
  }

  isImporting = true;
  try {
    const list = Array.from(files);
    const imported: TrackSummary[] = [];
    const failed: ImportFailure[] = [];
    let skippedDuplicates = 0;

    await checkLowStorageEstimate(list, onWarning);

    const existingHashes = new Set<string>();
    const existingSignatures = new Set<string>();

    try {
      const existing = await getAllTrackSummaries();
      for (const track of existing) {
        if (track.contentHash) existingHashes.add(track.contentHash);
        const sig = buildTrackSignature(track.title, track.artist);
        if (sig) existingSignatures.add(sig);
      }
    } catch (err) {
      console.error('[importer] Error leyendo pistas existentes:', err);
    }

    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      onProgress?.({ completed: i, total: list.length, currentFileName: file.name });
      try {
        const outcome = await processAudioFileWithDedup(
          file,
          existingHashes,
          existingSignatures,
        );
        if (outcome.status === 'duplicate') {
          skippedDuplicates++;
        } else {
          imported.push(outcome.summary);
        }
      } catch (err) {
        const reason = classifyImportError(err);
        console.error('[importer] Error importando archivo:', file.name, err);
        failed.push({ name: file.name, reason });
        if (reason === 'quota') {
          break;
        }
      }
    }

    onProgress?.({ completed: list.length, total: list.length, currentFileName: '' });
    return { imported, skippedDuplicates, failed };
  } finally {
    isImporting = false;
  }
}
