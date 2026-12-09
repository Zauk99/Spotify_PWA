'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Disc3,
  Heart,
  ListEnd,
  ListMusic,
  ListPlus,
  Pencil,
  Trash2,
  User,
} from 'lucide-react';
import type { Playlist, TrackSummary } from '@/types/music';
import { addTrackToPlaylist, deleteTrack, getAllPlaylists } from '@/lib/db';
import {
  SINGLES_ALBUM_NAME,
  getPrimaryArtist,
  normalizeKey,
} from '@/lib/metadataParser';
import { albumHref, artistHref, navigateTo } from '@/lib/navigation';
import { emitTrackDeleted } from '@/hooks/useTrackDeleted';
import { usePlayerStore } from '@/store/usePlayerStore';
import TrackCover from '@/components/player/TrackCover';
import EditTrackSheet from './EditTrackSheet';

interface TrackActionSheetProps {
  track: TrackSummary;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

const CLOSE_MS = 260;

function ActionItem(props: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium active:bg-surface-hover disabled:opacity-50 ${
        props.danger ? 'text-red-400' : 'text-primary'
      }`}
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center" aria-hidden="true">
        {props.icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{props.label}</span>
    </button>
  );
}

export default function TrackActionSheet({ track, onClose, onNotify }: TrackActionSheetProps) {
  const [entered, setEntered] = useState(false);
  const [mode, setMode] = useState<'actions' | 'playlists'>('actions');
  const [editing, setEditing] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[] | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);

  const isFavorite = usePlayerStore((s) => s.favoriteTrackIds.includes(track.id));
  const toggleFavorite = usePlayerStore((s) => s.toggleFavorite);
  const playNextInQueue = usePlayerStore((s) => s.playNextInQueue);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const removeTrackEverywhere = usePlayerStore((s) => s.removeTrackEverywhere);

  const close = useCallback(() => {
    setEntered(false);
    window.setTimeout(onClose, CLOSE_MS);
  }, [onClose]);

  // Entrada animada, bloqueo de scroll, foco y cierre con Escape.
  useEffect(() => {
    if (editing) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const raf = window.requestAnimationFrame(() => {
      setEntered(true);
      dialogRef.current?.focus({ preventScroll: true });
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, [close, editing]);

  const done = (message: string) => {
    onNotify?.(message);
    close();
  };

  const openPlaylists = () => {
    setMode('playlists');
    if (playlists) return;
    getAllPlaylists()
      .then((list) => setPlaylists(list.filter((p) => !p.smartRule)))
      .catch(() => setPlaylists([]));
  };

  const addToPlaylist = async (pl: Playlist) => {
    if (busy) return;
    setBusy(true);
    try {
      await addTrackToPlaylist(pl.id, track.id);
      done(`Añadida a ${pl.name}`);
    } catch (err) {
      console.error('[TrackActionSheet] Error al añadir a playlist:', err);
      setBusy(false);
    }
  };

  const goTo = (href: string) => {
    close();
    navigateTo(href);
  };

  const confirmRemove = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteTrack(track.id);
      await removeTrackEverywhere(track.id);
      emitTrackDeleted(track.id);
      done('Canción eliminada de la biblioteca');
    } catch (err) {
      console.error('[TrackActionSheet] Error al eliminar:', err);
      setBusy(false);
    }
  };

  const hasAlbum = track.album.trim() !== '' && normalizeKey(track.album) !== 'album desconocido';
  const albumName = hasAlbum ? track.album : SINGLES_ALBUM_NAME;

  if (editing) {
    return <EditTrackSheet track={track} onClose={onClose} onNotify={onNotify} />;
  }

  return createPortal(
    <div className="fixed inset-0 z-[100]" onClick={(e) => e.stopPropagation()}>
      <div
        onClick={close}
        className="absolute inset-0 touch-none overscroll-none bg-black/60 transition-opacity duration-300"
        style={{ opacity: entered ? 1 : 0 }}
      />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Acciones de ${track.title}`}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-2xl border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] outline-none transition-transform duration-300"
        style={{
          transform: entered ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          {mode === 'playlists' ? (
            <button
              type="button"
              onClick={() => setMode('actions')}
              aria-label="Volver a acciones"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-primary active:scale-90"
            >
              <ArrowLeft size={22} aria-hidden="true" />
            </button>
          ) : (
            <TrackCover trackId={track.id} className="h-12 w-12 shrink-0 rounded-xl border border-border-subtle" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {mode === 'playlists' ? 'Añadir a una playlist' : track.title}
            </p>
            <p className="truncate text-xs text-muted">
              {mode === 'playlists' ? track.title : track.artist}
            </p>
          </div>
        </header>

        <div className="scroll-area min-h-0 flex-1 px-2 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {mode === 'playlists' ? (
            playlists === null ? (
              <p className="px-3 py-6 text-center text-sm text-muted">Cargando playlists…</p>
            ) : playlists.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted">
                No tienes playlists manuales. Crea una desde Biblioteca.
              </p>
            ) : (
              playlists.map((pl) => (
                <ActionItem
                  key={pl.id}
                  icon={<ListMusic size={20} />}
                  label={pl.name}
                  disabled={busy}
                  onClick={() => void addToPlaylist(pl)}
                />
              ))
            )
          ) : (
            <>
              <ActionItem
                icon={<ListPlus size={20} />}
                label="Reproducir a continuación"
                onClick={() => {
                  playNextInQueue(track.id);
                  done(`Se reproducirá a continuación: ${track.title}`);
                }}
              />
              <ActionItem
                icon={<ListEnd size={20} />}
                label="Añadir a la cola"
                onClick={() => {
                  addToQueue(track.id);
                  done(`Añadida a la cola: ${track.title}`);
                }}
              />
              <ActionItem
                icon={<Heart size={20} fill={isFavorite ? 'currentColor' : 'none'} />}
                label={isFavorite ? 'Quitar de Favoritas' : 'Añadir a Favoritas'}
                onClick={() => {
                  toggleFavorite(track.id);
                  done(isFavorite ? 'Quitada de Favoritas' : 'Añadida a Favoritas');
                }}
              />
              <ActionItem icon={<ListMusic size={20} />} label="Añadir a una playlist" onClick={openPlaylists} />
              <ActionItem
                icon={<Pencil size={20} />}
                label="Editar metadatos"
                onClick={() => setEditing(true)}
              />
              <ActionItem
                icon={<User size={20} />}
                label="Ir al artista"
                onClick={() => goTo(artistHref(normalizeKey(getPrimaryArtist(track))))}
              />
              <ActionItem
                icon={<Disc3 size={20} />}
                label="Ir al álbum"
                onClick={() => goTo(albumHref(normalizeKey(albumName)))}
              />
              <div className="mt-1 border-t border-[var(--border-subtle)] pt-1">
                {confirmDelete ? (
                  <div className="flex items-center gap-2 px-1 py-1">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[44px] flex-1 rounded-xl border border-border-subtle text-sm font-medium text-primary active:bg-surface-hover"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void confirmRemove()}
                      className="min-h-[44px] flex-1 rounded-xl border border-red-400/30 bg-red-400/10 text-sm font-semibold text-red-400 active:bg-red-400/20 disabled:opacity-50"
                    >
                      Eliminar definitivamente
                    </button>
                  </div>
                ) : (
                  <ActionItem
                    danger
                    icon={<Trash2 size={20} />}
                    label="Eliminar de la biblioteca"
                    onClick={() => setConfirmDelete(true)}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
