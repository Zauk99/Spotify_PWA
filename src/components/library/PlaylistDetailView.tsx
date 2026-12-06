'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import type { Playlist, TrackSummary } from '@/types/music';
import {
  deletePlaylist,
  getPlaylist,
  getTrackSummariesBatch,
  removeTrackFromPlaylist,
} from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import { useStatusToast } from '@/hooks/useStatusToast';
import { usePlayerStore } from '@/store/usePlayerStore';
import AddTracksSheet from './AddTracksSheet';
import PlaylistHeader from './PlaylistHeader';
import PlaylistModal from './PlaylistModal';
import StatusToast from './StatusToast';
import TrackRow from './TrackRow';

export default function PlaylistDetailView({ playlistId }: { playlistId: string }) {
  const router = useRouter();
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { toast, showToast } = useStatusToast();

  const shuffle = usePlayerStore((s) => s.shuffle);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const setContextQueue = usePlayerStore((s) => s.setContextQueue);

  const refreshPlaylist = useCallback(async () => {
    const pl = await getPlaylist(playlistId);
    if (!pl) {
      setPlaylist(null);
      setTracks([]);
      return;
    }
    const list = await getTrackSummariesBatch(pl.trackIds);
    setPlaylist(pl);
    setTracks(list);
  }, [playlistId]);

  useEffect(() => {
    let active = true;
    getPlaylist(playlistId)
      .then(async (pl) => {
        if (!active) return;
        if (!pl) {
          setPlaylist(null);
          setTracks([]);
          return;
        }
        const list = await getTrackSummariesBatch(pl.trackIds);
        if (!active) return;
        setPlaylist(pl);
        setTracks(list);
      })
      .catch((err) => console.error('[PlaylistDetailView] Error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [playlistId]);

  const handlePlay = (startIndex = 0) => {
    if (!playlist || tracks.length === 0) return;
    initAudioController();
    void setContextQueue(tracks.map((t) => t.id), startIndex, playlist.name);
  };

  const handleRemoveTrack = async (trackId: string) => {
    if (!playlist) return;
    await removeTrackFromPlaylist(playlist.id, trackId);
    setPlaylist((p) => (p ? { ...p, trackIds: p.trackIds.filter((id) => id !== trackId) } : p));
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    showToast('Canción quitada de la playlist');
  };

  const handleDeletePlaylist = async () => {
    if (!playlist) return;
    await deletePlaylist(playlist.id);
    router.push('/library');
  };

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
          onClick={() => router.push('/library')}
          className="flex min-h-[44px] items-center gap-2 text-sm text-primary"
        >
          <ArrowLeft size={20} aria-hidden="true" />
          <span>Volver a biblioteca</span>
        </button>
        <p className="text-sm text-muted">No se encontró esta playlist.</p>
      </div>
    );
  }

  return (
    <div className="scroll-area relative flex h-full flex-col pb-36">
      <PlaylistHeader
        playlist={playlist}
        trackCount={tracks.length}
        shuffle={shuffle}
        confirmDelete={confirmDelete}
        onBack={() => router.push('/library')}
        onEdit={() => setEditOpen(true)}
        onToggleDelete={() => setConfirmDelete((v) => !v)}
        onConfirmDelete={() => void handleDeletePlaylist()}
        onAddTracks={() => setAddOpen(true)}
        onToggleShuffle={toggleShuffle}
        onPlayAll={() => handlePlay(0)}
      />

      {tracks.length === 0 ? (
        <p className="px-6 py-10 text-center text-sm text-muted">
          Esta playlist aún no tiene canciones. Pulsa &ldquo;Añadir canciones&rdquo; para empezar.
        </p>
      ) : (
        <ul className="touch-pan-y divide-y divide-border-subtle">
          {tracks.map((track, index) => (
            <li key={track.id}>
              <TrackRow
                track={track}
                onPlay={() => handlePlay(index)}
                onQueued={(t) => showToast(`Añadida a la cola: ${t.title}`)}
                onRemove={(id) => void handleRemoveTrack(id)}
              />
            </li>
          ))}
        </ul>
      )}

      <AddTracksSheet
        open={addOpen}
        playlistId={playlist.id}
        trackIds={playlist.trackIds}
        onClose={() => setAddOpen(false)}
        onTrackToggled={() => void refreshPlaylist()}
      />
      <PlaylistModal
        open={editOpen}
        playlist={playlist}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setPlaylist(updated);
          showToast('Playlist actualizada');
        }}
      />
      <StatusToast message={toast} />
    </div>
  );
}
