'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Heart, Music2, Play, Shuffle } from 'lucide-react';
import type { Playlist, TrackSummary } from '@/types/music';
import { getAllPlaylists, getAllTrackSummaries, getTrackIdsWithCover } from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import { formatImportResultToast, type ImportBatchResult, type ImportProgress } from '@/lib/importer';
import { groupTracksByAlbum, groupTracksByArtist } from '@/lib/metadataParser';
import { useStatusToast } from '@/hooks/useStatusToast';
import { usePlayerStore } from '@/store/usePlayerStore';
import SettingsSheet from '@/components/settings/SettingsSheet';
import AlbumList from './AlbumList';
import ArtistList from './ArtistList';
import ImportButton from './ImportButton';
import LibraryHeader, { type LibraryFilter } from './LibraryHeader';
import PlaylistList from './PlaylistList';
import PlaylistModal from './PlaylistModal';
import StatusToast from './StatusToast';
import CollectionDetailView from './CollectionDetailView';
import { useTrackDeleted } from '@/hooks/useTrackDeleted';
import TrackRow from './TrackRow';

export default function LibraryView() {
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [coverIds, setCoverIds] = useState<ReadonlySet<string>>(new Set());
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const { toast, showToast, dismissToast } = useStatusToast();

  const shuffle = usePlayerStore((s) => s.shuffle);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const setContextQueue = usePlayerStore((s) => s.setContextQueue);
  const favoriteTrackIds = usePlayerStore((s) => s.favoriteTrackIds);
  const favoriteCount = useMemo(() => {
    const ids = new Set(tracks.map((t) => t.id));
    return favoriteTrackIds.filter((id) => ids.has(id)).length;
  }, [tracks, favoriteTrackIds]);

  useEffect(() => {
    let active = true;
    Promise.all([getAllTrackSummaries(), getAllPlaylists(), getTrackIdsWithCover()])
      .then(([trackList, playlistList, covers]) => {
        if (!active) return;
        setTracks(trackList);
        setPlaylists(playlistList);
        setCoverIds(covers);
      })
      .catch((err) => console.error('[LibraryView] Error leyendo IndexedDB:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useTrackDeleted((id) => {
    setTracks((prev) => prev.filter((t) => t.id !== id));
    setPlaylists((prev) => prev.map((p) => ({ ...p, trackIds: p.trackIds.filter((t) => t !== id) })));
  });

  const artists = useMemo(() => groupTracksByArtist(tracks, coverIds), [tracks, coverIds]);
  const albums = useMemo(() => groupTracksByAlbum(tracks, coverIds), [tracks, coverIds]);

  const handleImported = useCallback(
    (result: ImportBatchResult) => {
      if (result.imported.length > 0) {
        setTracks((prev) => [...[...result.imported].reverse(), ...prev]);
        getTrackIdsWithCover().then(setCoverIds).catch(() => {});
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
    (pl: Playlist, resolvedIds: string[]) => {
      if (resolvedIds.length === 0) return;
      initAudioController();
      void setContextQueue(resolvedIds, 0, pl.name);
    },
    [setContextQueue],
  );

  const handlePlayAll = () => {
    if (tracks.length === 0) return;
    initAudioController();
    void setContextQueue(tracks.map((t) => t.id), 0, 'Tu biblioteca');
  };

  const showPlaylists = filter === 'all' || filter === 'playlists';

  if (favoritesOpen) {
    return (
      <CollectionDetailView kind="favorites" routeKey="favorites" onBack={() => setFavoritesOpen(false)} />
    );
  }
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
        onNotify={showToast}
      />

      <div className="scroll-area min-h-0 flex-1 pb-36 pt-1">
        {progress && progress.total > 0 && (
          <div className="mx-4 mb-2 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-xs tabular-nums text-muted">
            <p className="truncate">
              Importando {Math.min(progress.completed + 1, progress.total)} de {progress.total}
              {progress.currentFileName ? ` · ${progress.currentFileName}` : ''}
            </p>
          </div>
        )}

        {showPlaylists && (
          <div className="px-4 pb-2.5">
            <button
              type="button"
              onClick={() => setFavoritesOpen(true)}
              className="flex min-h-[64px] w-full items-center gap-3.5 rounded-xl border border-border-subtle bg-surface p-2.5 text-left transition-colors active:bg-surface-hover"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-accent">
                <Heart size={20} fill="currentColor" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-primary">Favoritas</p>
                <p className="mt-0.5 truncate text-xs tabular-nums text-muted">
                  Automática · {favoriteCount} {favoriteCount === 1 ? 'canción' : 'canciones'}
                </p>
              </div>
            </button>
          </div>
        )}

        {showPlaylists && (
          <PlaylistList
            playlists={playlists}
            allTracks={tracks}
            coverIds={coverIds}
            onCreateClick={() => setModalOpen(true)}
            onPlayPlaylist={handlePlayPlaylist}
          />
        )}

        {filter === 'artists' && <ArtistList artists={artists} />}
        {filter === 'albums' && <AlbumList albums={albums} />}

        {showTracks && tracks.length > 0 && (
          <div className="flex items-center justify-between px-4 pb-2.5 pt-1">
            <p className="text-xs text-muted">Desliza a la derecha para encolar</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label={shuffle ? 'Desactivar aleatorio' : 'Activar aleatorio'}
                aria-pressed={shuffle}
                className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border-subtle bg-surface transition-transform active:scale-95 ${
                  shuffle ? 'text-accent' : 'text-muted'
                }`}
              >
                <Shuffle size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handlePlayAll}
                aria-label="Reproducir biblioteca"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border-subtle bg-accent text-accent-foreground transition-transform active:scale-95"
              >
                <Play size={20} fill="currentColor" className="translate-x-[1px]" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {showTracks && !loading && tracks.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-muted">
              <Music2 size={30} aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-primary">Tu biblioteca está vacía</h2>
            <p className="mt-1 mb-6 max-w-xs text-sm text-muted">
              Importa tus archivos MP3 locales para escucharlos sin conexión y sin anuncios.
            </p>
            <ImportButton variant="primary" label="Importar archivos MP3" onImported={handleImported} onProgress={setProgress} onNotify={showToast} />
          </div>
        )}

        {showTracks && tracks.length > 0 && (
          <ul className="touch-pan-y divide-y divide-border-subtle">
            {tracks.map((track) => (
              <li key={track.id}>
                <TrackRow track={track} onPlay={handlePlayTrack} onQueued={(t) => showToast(`Añadida a la cola: ${t.title}`)} onNotify={showToast} />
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
      <StatusToast message={toast} onDismiss={dismissToast} />
    </div>
  );
}
