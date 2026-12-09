'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ImagePlus, Music2, Trash2, X } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import { getTrackCover, updateTrackMetadata } from '@/lib/db';
import { markMetadataWriteStart, refreshActiveTrackMetadata } from '@/lib/audioController';
import { usePlayerStore } from '@/store/usePlayerStore';

export const TRACK_UPDATED_EVENT = 'kova:track-updated';

export interface TrackUpdatedDetail {
  track: TrackSummary;
  coverChanged: boolean;
}

interface EditTrackSheetProps {
  track: TrackSummary;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

const CLOSE_MS = 240;
const MAX_COVER_BYTES = 5 * 1024 * 1024; // 5 MB

export default function EditTrackSheet({ track, onClose, onNotify }: EditTrackSheetProps) {
  const [entered, setEntered] = useState(false);
  const [title, setTitle] = useState(track.title);
  const [artist, setArtist] = useState(track.artist);
  const [album, setAlbum] = useState(track.album);
  const [coverMode, setCoverMode] = useState<'keep' | 'replace' | 'remove'>('keep');
  const [selectedCover, setSelectedCover] = useState<Blob | null>(null);
  const [existingCover, setExistingCover] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const dialogRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const forceClose = useCallback(() => {
    setEntered(false);
    window.setTimeout(onClose, CLOSE_MS);
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (isSaving) return;
    forceClose();
  }, [forceClose, isSaving]);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const raf = window.requestAnimationFrame(() => {
      setEntered(true);
      dialogRef.current?.focus({ preventScroll: true });
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) forceClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, [forceClose, isSaving]);

  useEffect(() => {
    let cancelled = false;
    getTrackCover(track.id)
      .then((blob) => {
        if (!cancelled) setExistingCover(blob ?? null);
      })
      .catch(() => {
        if (!cancelled) setExistingCover(null);
      });
    return () => {
      cancelled = true;
    };
  }, [track.id]);

  const activeBlob = coverMode === 'replace' ? selectedCover : coverMode === 'remove' ? null : existingCover;

  useEffect(() => {
    if (!activeBlob) return;
    let cancelled = false;
    const url = URL.createObjectURL(activeBlob);
    void Promise.resolve().then(() => {
      if (!cancelled) setPreview({ blob: activeBlob, url });
    });
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [activeBlob]);

  const previewUrl = activeBlob && preview?.blob === activeBlob ? preview.url : null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Selecciona un archivo de imagen válido.');
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setError('La imagen supera el límite de 5 MB.');
      return;
    }
    setError(null);
    setSelectedCover(file);
    setCoverMode('replace');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('El título es obligatorio.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const coverUpdate =
        coverMode === 'replace' ? selectedCover : coverMode === 'remove' ? null : undefined;

      // Protege la pista activa contra un evento `error`/`ended` espurio de WebKit al escribir en IDB.
      markMetadataWriteStart(track.id);

      const updatedMeta = await updateTrackMetadata(track.id, {
        title: trimmedTitle,
        artist: artist.trim() || 'Artista desconocido',
        album: album.trim(),
        coverBlob: coverUpdate,
      });

      const { coverBlob: _ignored, ...summary } = updatedMeta;
      void _ignored;

      const store = usePlayerStore.getState();
      store.applyTrackMetadataUpdate(summary);
      if (store.currentTrackId === track.id) {
        refreshActiveTrackMetadata(updatedMeta);
      }

      const coverChanged = coverMode !== 'keep';
      window.dispatchEvent(
        new CustomEvent<TrackUpdatedDetail>(TRACK_UPDATED_EVENT, {
          detail: { track: summary, coverChanged },
        }),
      );

      onNotify?.('Metadatos actualizados');
      forceClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los cambios.');
      setIsSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[110]" onClick={(e) => e.stopPropagation()}>
      <div
        onClick={requestClose}
        className="absolute inset-0 touch-none overscroll-none bg-black/65 transition-opacity duration-300"
        style={{ opacity: entered ? 1 : 0 }}
      />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Editar metadatos de ${track.title}`}
        tabIndex={-1}
        className="fixed inset-x-0 bottom-0 flex max-h-[90dvh] flex-col rounded-t-2xl border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] outline-none transition-transform duration-300"
        style={{
          transform: entered ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 text-[var(--text-primary)]">
          <h3 className="truncate text-base font-semibold text-[var(--text-primary)]">
            Editar metadatos
          </h3>
          <button
            type="button"
            disabled={isSaving}
            onClick={requestClose}
            aria-label="Cerrar edición"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] active:bg-[var(--bg-surface-hover)] active:text-[var(--text-primary)] disabled:opacity-40"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="scroll-area flex min-h-0 flex-1 flex-col gap-4 px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-elevated">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <Music2 size={28} className="text-muted" aria-hidden="true" />
              )}
            </div>
            <div className="flex flex-1 flex-col gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={isSaving}
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-elevated px-3 text-xs font-medium text-[var(--text-primary)] active:bg-surface-hover disabled:opacity-50"
              >
                <ImagePlus size={16} aria-hidden="true" />
                <span>Cambiar carátula</span>
              </button>
              {previewUrl && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setSelectedCover(null);
                    setCoverMode('remove');
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)] active:bg-surface-hover active:text-red-400 disabled:opacity-50"
                >
                  <Trash2 size={15} aria-hidden="true" />
                  <span>Quitar carátula</span>
                </button>
              )}
            </div>
          </div>

          <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span>Título *</span>
            <input
              type="text"
              required
              disabled={isSaving}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título de la canción"
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-elevated px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] disabled:opacity-60"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span>Artista</span>
            <input
              type="text"
              disabled={isSaving}
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Artista desconocido"
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-elevated px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] disabled:opacity-60"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span>Álbum</span>
            <input
              type="text"
              disabled={isSaving}
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              placeholder="Álbum (opcional)"
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-elevated px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] disabled:opacity-60"
            />
          </label>

          {error && <p className="text-xs font-medium text-red-400">{error}</p>}

          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={requestClose}
              className="min-h-[48px] flex-1 rounded-xl border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] active:bg-surface-hover disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || title.trim().length === 0}
              className="min-h-[48px] flex-1 rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-foreground)] transition-transform active:scale-95 disabled:opacity-50"
            >
              {isSaving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
