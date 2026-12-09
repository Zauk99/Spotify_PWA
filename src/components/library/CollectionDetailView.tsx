'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Disc3, Heart, Play, Shuffle, User } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import { getAllTrackSummaries, getTrackIdsWithCover } from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import {
  decodeRouteKey,
  groupTracksByAlbum,
  groupTracksByArtist,
} from '@/lib/metadataParser';
import { navigateTo } from '@/lib/navigation';
import { useStatusToast } from '@/hooks/useStatusToast';
import { useTrackArtwork } from '@/hooks/useTrackArtwork';
import { usePlayerStore } from '@/store/usePlayerStore';
import StatusToast from './StatusToast';
import { useTrackDeleted } from '@/hooks/useTrackDeleted';
import TrackRow from './TrackRow';

interface CollectionDetailViewProps {
  kind: 'artist' | 'album' | 'favorites';
  routeKey: string;
  /** Vuelta personalizada (Favoritas se abre en cliente sin cambiar de ruta). */
  onBack?: () => void;
}

export default function CollectionDetailView({
  kind,
  routeKey,
  onBack,
}: CollectionDetailViewProps) {
  const goBack = onBack ?? (() => navigateTo('/library'));
  const favoriteTrackIds = usePlayerStore((s) => s.favoriteTrackIds);
  const [allTracks, setAllTracks] = useState<TrackSummary[]>([]);
  const [coverIds, setCoverIds] = useState<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const { toast, showToast, dismissToast } = useStatusToast();

  const shuffle = usePlayerStore((s) => s.shuffle);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const setContextQueue = usePlayerStore((s) => s.setContextQueue);

  useTrackDeleted((id) => setAllTracks((prev) => prev.filter((t) => t.id !== id)));

  const targetKey = useMemo(() => decodeRouteKey(routeKey), [routeKey]);

  useEffect(() => {
    let active = true;
    Promise.all([getAllTrackSummaries(), getTrackIdsWithCover()])
      .then(([summaries, covers]) => {
        if (!active) return;
        setAllTracks(summaries);
        setCoverIds(covers);
      })
      .catch((err) => console.error('[CollectionDetailView] Error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const collection = useMemo(() => {
    if (kind === 'favorites') {
      const byId = new Map(allTracks.map((t) => [t.id, t]));
      const favs = favoriteTrackIds.flatMap((id) => byId.get(id) ?? []);
      return {
        name: 'Favoritas',
        subtitle: 'Colección automática',
        tracks: favs,
        coverTrackId: favs.find((t) => coverIds.has(t.id))?.id ?? favs[0]?.id ?? null,
      };
    }
    if (kind === 'artist') {
      const found = groupTracksByArtist(allTracks, coverIds).find((g) => g.key === targetKey);
      return found
        ? { name: found.name, subtitle: 'Artista', tracks: found.tracks, coverTrackId: found.coverTrackId }
        : null;
    }
    const found = groupTracksByAlbum(allTracks, coverIds).find((g) => g.key === targetKey);
    return found
      ? {
          name: found.name,
          subtitle: `Álbum • ${found.primaryArtist}`,
          tracks: found.tracks,
          coverTrackId: found.coverTrackId,
        }
      : null;
  }, [allTracks, coverIds, favoriteTrackIds, kind, targetKey]);

  const { coverUrl, ambientColor } = useTrackArtwork(collection?.coverTrackId ?? null);

  const handlePlay = (startIndex = 0) => {
    if (!collection || collection.tracks.length === 0) return;
    initAudioController();
    void setContextQueue(collection.tracks.map((t) => t.id), startIndex, collection.name);
  };

  const handleShufflePlay = () => {
    if (!collection || collection.tracks.length === 0) return;
    if (!shuffle) toggleShuffle();
    initAudioController();
    const startIdx = Math.floor(Math.random() * collection.tracks.length);
    void setContextQueue(collection.tracks.map((t) => t.id), startIdx, collection.name);
  };

  if (loading) {
    return (
      <div className="p-6 pt-[calc(1.5rem+env(safe-area-inset-top))] text-sm text-muted">
        Cargando…
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="flex flex-col items-start gap-4 p-6 pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={goBack}
          className="flex min-h-[44px] items-center gap-2 text-sm text-primary"
        >
          <ArrowLeft size={20} aria-hidden="true" />
          <span>Volver a biblioteca</span>
        </button>
        <p className="text-sm text-muted">No se encontraron canciones para esta vista.</p>
      </div>
    );
  }

  const PlaceholderIcon = kind === 'artist' ? User : kind === 'favorites' ? Heart : Disc3;

  return (
    <div className="scroll-area relative flex h-full flex-col pb-36">
      <div
        className="px-4 pb-5 pt-[calc(0.75rem+env(safe-area-inset-top))]"
        style={{
          background: `linear-gradient(to bottom, color-mix(in srgb, ${ambientColor} 42%, var(--bg-base)) 0%, var(--bg-base) 100%)`,
        }}
      >
        <div className="mb-4 flex items-center">
          <button
            type="button"
            onClick={goBack}
            aria-label="Volver a biblioteca"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-primary active:scale-90"
          >
            <ArrowLeft size={24} aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-end gap-4">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border-subtle bg-elevated">
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverUrl} alt={collection.name} className="h-full w-full object-cover" />
            ) : (
              <PlaceholderIcon size={40} className="text-muted" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-muted">{collection.subtitle}</p>
            <h1 className="mt-0.5 truncate font-display text-3xl font-normal leading-tight tracking-tight text-primary">
              {collection.name}
            </h1>
            <p className="mt-1 text-xs tabular-nums text-muted">
              {collection.tracks.length}{' '}
              {collection.tracks.length === 1 ? 'canción' : 'canciones'}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleShufflePlay}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-4 text-xs font-semibold active:scale-95 ${
              shuffle ? 'text-accent' : 'text-primary'
            }`}
          >
            <Shuffle size={16} aria-hidden="true" />
            <span>Aleatorio</span>
          </button>
          <button
            type="button"
            onClick={() => handlePlay(0)}
            aria-label={`Reproducir ${collection.name}`}
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border border-border-subtle bg-accent text-accent-foreground active:scale-95"
          >
            <Play size={22} fill="currentColor" className="translate-x-[1px]" aria-hidden="true" />
          </button>
        </div>
      </div>

      <ul className="touch-pan-y divide-y divide-border-subtle">
        {collection.tracks.map((track, idx) => (
          <li key={track.id}>
            <TrackRow
              track={track}
              onPlay={() => handlePlay(idx)}
              onQueued={(t) => showToast(`Añadida a la cola: ${t.title}`)}
              onNotify={showToast}
            />
          </li>
        ))}
      </ul>

      <StatusToast message={toast} onDismiss={dismissToast} />
    </div>
  );
}
