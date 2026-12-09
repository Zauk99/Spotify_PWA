'use client';

import { FolderPlus, Settings } from 'lucide-react';
import type { ImportBatchResult, ImportProgress } from '@/lib/importer';
import ImportButton from './ImportButton';

export type LibraryFilter =
  | 'all'
  | 'playlists'
  | 'artists'
  | 'albums'
  | 'tracks';

interface LibraryHeaderProps {
  loading: boolean;
  playlistCount: number;
  trackCount: number;
  filter: LibraryFilter;
  onFilterChange: (filter: LibraryFilter) => void;
  onCreatePlaylist: () => void;
  onOpenSettings: () => void;
  onImported: (result: ImportBatchResult) => void;
  onProgress: (progress: ImportProgress | null) => void;
  onNotify?: (message: string) => void;
}

const FILTERS: ReadonlyArray<[LibraryFilter, string]> = [
  ['all', 'Todo'],
  ['playlists', 'Playlists'],
  ['artists', 'Artistas'],
  ['albums', 'Álbumes'],
  ['tracks', 'Canciones'],
];

export default function LibraryHeader({
  loading,
  playlistCount,
  trackCount,
  filter,
  onFilterChange,
  onCreatePlaylist,
  onOpenSettings,
  onImported,
  onProgress,
  onNotify,
}: LibraryHeaderProps) {
  return (
    <header className="shrink-0 border-b border-border-subtle bg-base px-4 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate font-display text-3xl font-normal leading-tight tracking-tight text-primary">Tu biblioteca</h1>
          <p className="text-xs tabular-nums text-muted">
            {loading
              ? 'Cargando…'
              : `${playlistCount} ${playlistCount === 1 ? 'playlist' : 'playlists'} · ${trackCount} ${trackCount === 1 ? 'canción' : 'canciones'}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCreatePlaylist}
            aria-label="Nueva playlist"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-primary active:scale-95 active:bg-surface-hover"
          >
            <FolderPlus size={21} aria-hidden="true" />
          </button>
          <ImportButton
            variant="icon"
            label="Importar canciones MP3"
            onImported={onImported}
            onProgress={onProgress}
            onNotify={onNotify}
          />
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Abrir ajustes y temas"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-primary transition-transform active:scale-95 active:bg-surface-hover"
          >
            <Settings size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => onFilterChange(key)}
            className={`min-h-[36px] shrink-0 rounded-xl border border-border-subtle px-3.5 text-xs font-semibold transition-colors ${
              filter === key
                ? 'bg-accent text-accent-foreground'
                : 'bg-surface text-primary active:bg-surface-hover'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </header>
  );
}
