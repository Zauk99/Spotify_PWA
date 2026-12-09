'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Playlist, TrackSummary } from '@/types/music';
import {
  deletePlaylist,
  getAllTrackSummaries,
  getPlaylist,
  getTrackIdsWithCover,
  removeTrackFromPlaylist,
  reorderPlaylistTracks,
  resolvePlaylistTracks,
} from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import { navigateTo } from '@/lib/navigation';
import { useDragReorder } from '@/hooks/useDragReorder';
import { useStatusToast } from '@/hooks/useStatusToast';
import { usePlayerStore } from '@/store/usePlayerStore';
import DragHandle from '@/components/ui/DragHandle';
import AddTracksSheet from './AddTracksSheet';
import PlaylistHeader from './PlaylistHeader';
import PlaylistModal from './PlaylistModal';
import StatusToast from './StatusToast';
import { useTrackDeleted } from '@/hooks/useTrackDeleted';
import TrackRow from './TrackRow';

export default function PlaylistDetailView({ playlistId }: { playlistId: string }) {
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [allTracks, setAllTracks] = useState<TrackSummary[]>([]);
  const [coverIds, setCoverIds] = useState<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { toast, showToast, dismissToast } = useStatusToast();

  const shuffle = usePlayerStore((s) => s.shuffle);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const setContextQueue = usePlayerStore((s) => s.setContextQueue);

  const refreshPlaylist = useCallback(async () => {
    const [pl, summaries, covers] = await Promise.all([
      getPlaylist(playlistId),
      getAllTrackSummaries(),
      getTrackIdsWithCover(),
    ]);
    setPlaylist(pl ?? null);
    setAllTracks(summaries);
    setCoverIds(covers);
  }, [playlistId]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getPlaylist(playlistId),
      getAllTrackSummaries(),
      getTrackIdsWithCover(),
    ])
      .then(([pl, summaries, covers]) => {
        if (!active) return;
        setPlaylist(pl ?? null);
        setAllTracks(summaries);
        setCoverIds(covers);
      })
      .catch((err) => console.error('[PlaylistDetailView] Error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [playlistId]);

  useTrackDeleted((id) => setAllTracks((prev) => prev.filter((t) => t.id !== id)));

  const tracks = useMemo(
    () => (playlist ? resolvePlaylistTracks(playlist, allTracks) : []),
    [playlist, allTracks],
  );

  const coverTrackId = useMemo(
    () => tracks.find((t) => coverIds.has(t.id))?.id ?? tracks[0]?.id ?? null,
    [tracks, coverIds],
  );

  const handlePlay = (startIndex = 0) => {
    if (!playlist || tracks.length === 0) return;
    initAudioController();
    void setContextQueue(tracks.map((t) => t.id), startIndex, playlist.name);
  };

  const handleRemoveTrack = async (trackId: string) => {
    if (!playlist || playlist.smartRule) return;
    await removeTrackFromPlaylist(playlist.id, trackId);
    setPlaylist((p) => (p ? { ...p, trackIds: p.trackIds.filter((id) => id !== trackId) } : p));
    showToast('Canción quitada de la playlist');
  };

  const handleDeletePlaylist = async () => {
    if (!playlist) return;
    await deletePlaylist(playlist.id);
    navigateTo('/library', { replace: true });
  };

  const canReorder = Boolean(playlist && !playlist.smartRule && tracks.length > 1);

  const handleReorderTracks = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (!playlist || playlist.smartRule) return;
      const nextIds = tracks.map((t) => t.id);
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= nextIds.length ||
        toIndex >= nextIds.length
      ) {
        return;
      }
      const [moved] = nextIds.splice(fromIndex, 1);
      nextIds.splice(toIndex, 0, moved);

      setPlaylist((prev) => (prev ? { ...prev, trackIds: nextIds } : prev));
      void reorderPlaylistTracks(playlist.id, nextIds).catch((err) => {
        console.error('[PlaylistDetailView] Error guardando orden:', err);
        showToast('No se pudo guardar el orden');
        void refreshPlaylist();
      });
    },
    [playlist, refreshPlaylist, showToast, tracks],
  );

  const { listRef, draggingIndex, getHandleProps } = useDragReorder({
    itemCount: tracks.length,
    enabled: canReorder,
    onReorder: handleReorderTracks,
  });

  if (loading) {
    return (
      <div className="p-6 pt-[calc(1.5rem+env(safe-area-inset-top))] text-sm text-muted">
        Cargando playlist…
      </div>
    );
  }

  if (!playlist) {
    return (
      <div className="flex flex-col items-start gap-4 p-6 pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => navigateTo('/library')}
          className="flex min-h-[44px] items-center gap-2 text-sm text-primary"
        >
          <ArrowLeft size={20} aria-hidden="true" />
          <span>Volver a biblioteca</span>
        </button>
        <p className="text-sm text-muted">No se encontró esta playlist.</p>
      </div>
    );
  }

  const isSmart = Boolean(playlist.smartRule);

  return (
    <div className="scroll-area relative flex h-full flex-col pb-36">
      <PlaylistHeader
        playlist={playlist}
        coverTrackId={coverTrackId}
        trackCount={tracks.length}
        shuffle={shuffle}
        confirmDelete={confirmDelete}
        onBack={() => navigateTo('/library')}
        onEdit={() => setEditOpen(true)}
        onToggleDelete={() => setConfirmDelete((v) => !v)}
        onConfirmDelete={() => void handleDeletePlaylist()}
        onAddTracks={() => setAddOpen(true)}
        onToggleShuffle={toggleShuffle}
        onPlayAll={() => handlePlay(0)}
      />

      {tracks.length === 0 ? (
        <p className="px-6 py-10 text-center text-sm text-muted">
          {isSmart
            ? 'No hay canciones de este artista todavía. Se añadirán automáticamente al importarlas.'
            : 'Esta playlist aún no tiene canciones. Pulsa "Añadir canciones" para empezar.'}
        </p>
      ) : (
        <ul ref={listRef} className="touch-pan-y divide-y divide-border-subtle">
          {tracks.map((track, index) => {
            const isDragging = draggingIndex === index;
            return (
              <li key={track.id} className={isDragging ? 'relative z-20' : undefined}>
                <TrackRow
                  track={track}
                  isDragging={isDragging}
                  dragHandle={
                    canReorder ? (
                      <DragHandle
                        label={`Reordenar ${track.title}`}
                        className="-ml-2"
                        {...getHandleProps(index)}
                      />
                    ) : undefined
                  }
                  onPlay={() => handlePlay(index)}
                  onQueued={(t) => showToast(`Añadida a la cola: ${t.title}`)}
                  onNotify={(msg) => {
                    showToast(msg);
                    void refreshPlaylist();
                  }}
                  onRemove={isSmart ? undefined : (id) => void handleRemoveTrack(id)}
                />
              </li>
            );
          })}
        </ul>
      )}

      {!isSmart && (
        <AddTracksSheet
          open={addOpen}
          playlistId={playlist.id}
          trackIds={playlist.trackIds}
          onClose={() => setAddOpen(false)}
          onTrackToggled={() => void refreshPlaylist()}
        />
      )}
      <PlaylistModal
        open={editOpen}
        playlist={playlist}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setPlaylist(updated);
          showToast('Playlist actualizada');
        }}
      />
      <StatusToast message={toast} onDismiss={dismissToast} />
    </div>
  );
}
