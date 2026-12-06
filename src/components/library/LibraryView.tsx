'use client';

import { useCallback, useEffect, useState } from 'react';
import { Music2, Play, Shuffle } from 'lucide-react';
import type { Playlist, TrackSummary } from '@/types/music';
import { getAllPlaylists, getAllTrackSummaries } from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import {
  formatImportResultToast,
  type ImportBatchResult,
  type ImportProgress,
} from '@/lib/importer';
import { useStatusToast } from '@/hooks/useStatusToast';
import { usePlayerStore } from '@/store/usePlayerStore';
import SettingsSheet from '@/components/settings/SettingsSheet';
import ImportButton from './ImportButton';
import LibraryHeader, { type LibraryFilter } from './LibraryHeader';
import PlaylistList from './PlaylistList';
import PlaylistModal from './PlaylistModal';
import StatusToast from './StatusToast';
import TrackRow from './TrackRow';

export default function LibraryView() {
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const { toast, showToast } = useStatusToast();

  const shuffle = usePlayerStore((s) => s.shuffle);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const setContextQueue = usePlayerStore((s) => s.setContextQueue);

  useEffect(() => {
    let active = true;
    Promise.all([getAllTrackSummaries(), getAllPlaylists()])
      .then(([trackList, playlistList]) => {
        if (!active) return;
        setTracks(trackList);
        setPlaylists(playlistList);
      })
      .catch((err) => console.error('[LibraryView] Error leyendo IndexedDB:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleImported = useCallback(
    (result: ImportBatchResult) => {
      if (result.imported.length > 0) {
        setTracks((prev) => [...[...result.imported].reverse(), ...prev]);
      }
      showToast(formatImportResultToast(result));
    },
    [showToast],
  );

  const handlePlayTrack = useCallback(
    (trackId: string) => {
      const index = tracks.findIndex((t) => t.id === trackId);
      if (index < 0) return;
      initAudioController();
      void setContextQueue(tracks.map((t) => t.id), index, 'Tu biblioteca');
    },
    [tracks, setContextQueue],
  );

  const handlePlayPlaylist = useCallback(
    (pl: Playlist) => {
      if (pl.trackIds.length === 0) return;
      initAudioController();
      void setContextQueue(pl.trackIds, 0, pl.name);
    },
    [setContextQueue],
  );

  const handlePlayAll = () => {
    if (tracks.length === 0) return;
    initAudioController();
    void setContextQueue(tracks.map((t) => t.id), 0, 'Tu biblioteca');
  };

  const handleQueued = useCallback(
    (track: TrackSummary) => showToast(`Añadida a la cola: ${track.title}`),
    [showToast],
  );

  const showPlaylists = filter === 'all' || filter === 'playlists';
  const showTracks = filter === 'all' || filter === 'tracks';

  return (
    <div className="relative flex h-full flex-col">
      <LibraryHeader
        loading={loading}
        playlistCount={playlists.length}
        trackCount={tracks.length}
        filter={filter}
        onFilterChange={setFilter}
        onCreatePlaylist={() => setModalOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onImported={handleImported}
        onProgress={setProgress}
      />

      <div className="scroll-area min-h-0 flex-1 pb-36 pt-1">
        {progress && progress.total > 0 && (
          <div className="mx-4 mb-2 rounded-md bg-surface px-3 py-2 text-xs text-muted">
            <p className="truncate">
              Importando {Math.min(progress.completed + 1, progress.total)} de {progress.total}
              {progress.currentFileName ? ` · ${progress.currentFileName}` : ''}
            </p>
          </div>
        )}

        {showPlaylists && (
          <PlaylistList playlists={playlists} onCreateClick={() => setModalOpen(true)} onPlayPlaylist={handlePlayPlaylist} />
        )}

        {showTracks && tracks.length > 0 && (
          <div className="flex items-center justify-between px-4 pb-2 pt-1">
            <p className="text-xs text-muted">Desliza a la derecha para encolar</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label={shuffle ? 'Desactivar aleatorio' : 'Activar aleatorio'}
                aria-pressed={shuffle}
                className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:scale-90 ${
                  shuffle ? 'text-accent' : 'text-muted'
                }`}
              >
                <Shuffle size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handlePlayAll}
                aria-label="Reproducir biblioteca"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-accent text-accent-foreground active:scale-90"
              >
                <Play size={22} fill="currentColor" className="translate-x-[1px]" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {showTracks && !loading && tracks.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface text-muted">
              <Music2 size={32} aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-primary">Tu biblioteca está vacía</h2>
            <p className="mt-1 mb-6 max-w-xs text-sm text-muted">
              Importa tus archivos MP3 locales para escucharlos sin conexión y sin anuncios.
            </p>
            <ImportButton variant="primary" label="Importar archivos MP3" onImported={handleImported} onProgress={setProgress} />
          </div>
        )}

        {showTracks && tracks.length > 0 && (
          <ul className="touch-pan-y divide-y divide-border-subtle">
            {tracks.map((track) => (
              <li key={track.id}>
                <TrackRow track={track} onPlay={handlePlayTrack} onQueued={handleQueued} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <PlaylistModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(created) => {
          setPlaylists((prev) => [created, ...prev]);
          showToast(`Playlist creada: ${created.name}`);
        }}
      />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <StatusToast message={toast} />
    </div>
  );
}
