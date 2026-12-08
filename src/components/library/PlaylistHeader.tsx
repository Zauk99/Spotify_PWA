'use client';

import {
  ArrowLeft,
  ListMusic,
  Pencil,
  Play,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Playlist } from '@/types/music';
import { useTrackArtwork } from '@/hooks/useTrackArtwork';

interface PlaylistHeaderProps {
  playlist: Playlist;
  coverTrackId: string | null;
  trackCount: number;
  shuffle: boolean;
  confirmDelete: boolean;
  onBack: () => void;
  onEdit: () => void;
  onToggleDelete: () => void;
  onConfirmDelete: () => void;
  onAddTracks: () => void;
  onToggleShuffle: () => void;
  onPlayAll: () => void;
}

export default function PlaylistHeader({
  playlist,
  coverTrackId,
  trackCount,
  shuffle,
  confirmDelete,
  onBack,
  onEdit,
  onToggleDelete,
  onConfirmDelete,
  onAddTracks,
  onToggleShuffle,
  onPlayAll,
}: PlaylistHeaderProps) {
  const { coverUrl, ambientColor } = useTrackArtwork(coverTrackId);
  const isSmart = Boolean(playlist.smartRule);

  return (
    <div
      className="px-4 pb-5 pt-[calc(0.75rem+env(safe-area-inset-top))]"
      style={{
        background: `linear-gradient(to bottom, color-mix(in srgb, ${ambientColor} 42%, var(--bg-base)) 0%, var(--bg-base) 100%)`,
      }}
    >
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver a biblioteca"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center text-primary active:scale-90"
        >
          <ArrowLeft size={24} aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onEdit}
            aria-label="Editar playlist"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-primary active:scale-90"
          >
            <Pencil size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleDelete}
            aria-label="Eliminar playlist"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center active:scale-90 ${
              confirmDelete ? 'text-red-500' : 'text-primary'
            }`}
          >
            <Trash2 size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {confirmDelete && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated px-3 py-2">
          <span className="text-xs text-primary">¿Eliminar playlist? Las canciones se conservan.</span>
          <button
            type="button"
            onClick={onConfirmDelete}
            className="min-h-[36px] shrink-0 rounded-xl border border-border-subtle bg-red-500 px-3 text-xs font-semibold text-white"
          >
            Eliminar
          </button>
        </div>
      )}

      <div className="flex items-end gap-4">
        <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border-subtle bg-elevated">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt={playlist.name} className="h-full w-full object-cover" />
          ) : (
            <ListMusic size={40} className="text-muted" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          {isSmart && (
            <span className="mb-1 inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2 py-0.5 text-[10px] font-semibold text-accent">
              <Sparkles size={11} aria-hidden="true" />
              Playlist inteligente
            </span>
          )}
          <h1 className="truncate text-2xl font-bold tracking-tight text-primary">{playlist.name}</h1>
          {playlist.smartRule ? (
            <p className="mt-1 truncate text-xs text-muted">
              Auto-actualizable · {playlist.smartRule.artistName}
            </p>
          ) : (
            playlist.description && (
              <p className="mt-1 truncate text-xs text-muted">{playlist.description}</p>
            )
          )}
          <p className="mt-1 text-xs tabular-nums text-muted">
            {trackCount} {trackCount === 1 ? 'canción' : 'canciones'}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        {isSmart ? (
          <span className="text-xs text-muted">Se actualiza al importar nuevos MP3</span>
        ) : (
          <button
            type="button"
            onClick={onAddTracks}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-4 text-xs font-semibold text-primary active:bg-surface-hover"
          >
            <Plus size={16} aria-hidden="true" />
            <span>Añadir canciones</span>
          </button>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label={shuffle ? 'Desactivar aleatorio' : 'Activar aleatorio'}
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border-subtle bg-surface active:scale-95 ${
              shuffle ? 'text-accent' : 'text-muted'
            }`}
          >
            <Shuffle size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={trackCount === 0}
            onClick={onPlayAll}
            aria-label="Reproducir playlist"
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border border-border-subtle bg-accent text-accent-foreground active:scale-95 disabled:opacity-40"
          >
            <Play size={22} fill="currentColor" className="translate-x-[1px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
