'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, ListMusic, Music2, Sparkles } from 'lucide-react';
import type { Playlist, TrackSummary } from '@/types/music';
import {
  getAllPlaylists,
  getAllTrackSummaries,
  getTrackIdsWithCover,
  resolvePlaylistTracks,
} from '@/lib/db';
import { initAudioController } from '@/lib/audioController';
import { formatImportResultToast, type ImportBatchResult } from '@/lib/importer';
import { groupTracksByArtist } from '@/lib/metadataParser';
import { playlistHref } from '@/lib/navigation';
import { useStatusToast } from '@/hooks/useStatusToast';
import { usePlayerStore } from '@/store/usePlayerStore';
import ClientLink from '@/components/navigation/ClientLink';
import TrackCover from '@/components/player/TrackCover';
import ImportButton from './ImportButton';
import StatusToast from './StatusToast';
import { useTrackDeleted } from '@/hooks/useTrackDeleted';
import TrackRow from './TrackRow';

export default function HomeView() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [coverIds, setCoverIds] = useState<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const { toast, showToast, dismissToast } = useStatusToast();

  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const setContextQueue = usePlayerStore((s) => s.setContextQueue);
  const recentPlays = usePlayerStore((s) => s.recentPlays);

  useEffect(() => {
    let active = true;
    Promise.all([getAllPlaylists(), getAllTrackSummaries(), getTrackIdsWithCover()])
      .then(([playlistList, trackList, covers]) => {
        if (!active) return;
        setPlaylists(playlistList);
        setTracks(trackList);
        setCoverIds(covers);
      })
      .catch((err) => console.error('[HomeView] Error leyendo IndexedDB:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useTrackDeleted((id) => setTracks((prev) => prev.filter((t) => t.id !== id)));

  const artistCount = useMemo(() => groupTracksByArtist(tracks).length, [tracks]);
  const recentTracks = useMemo(() => tracks.slice(0, 10), [tracks]);
  const previewTracks = useMemo(() => tracks.slice(0, 6), [tracks]);
  const listenedTracks = useMemo(() => {
    const byId = new Map(tracks.map((t) => [t.id, t]));
    return recentPlays.flatMap((r) => byId.get(r.trackId) ?? []);
  }, [tracks, recentPlays]);

  const handlePlayListened = useCallback(
    (trackId: string) => {
      const idx = listenedTracks.findIndex((t) => t.id === trackId);
      if (idx < 0) return;
      initAudioController();
      void setContextQueue(listenedTracks.map((t) => t.id), idx, 'Escuchadas recientemente');
    },
    [listenedTracks, setContextQueue],
  );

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
      const idx = tracks.findIndex((t) => t.id === trackId);
      if (idx < 0) return;
      initAudioController();
      void setContextQueue(tracks.map((t) => t.id), idx, 'Añadidas recientemente');
    },
    [tracks, setContextQueue],
  );

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-base px-4 pb-3.5 pt-[calc(1rem+env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-3">
          <div aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M7.5 6.5V17.5M16.5 6.5L11 12L16.5 17.5" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-primary">Kova</h1>
            <p className="truncate text-xs tabular-nums text-muted">
              {loading
                ? 'Cargando biblioteca…'
                : `${tracks.length} ${tracks.length === 1 ? 'canción' : 'canciones'} · ${artistCount} ${artistCount === 1 ? 'artista' : 'artistas'}`}
            </p>
          </div>
        </div>
        <ImportButton variant="icon" label="Importar canciones locales" onImported={handleImported} onNotify={showToast} />
      </header>

      <div className="scroll-area min-h-0 flex-1 pb-36">
        {loading ? (
          <p className="px-4 py-6 text-sm text-muted">Cargando…</p>
        ) : tracks.length === 0 && playlists.length === 0 ? (
          <div className="px-4 pt-6">
            <div className="flex flex-col items-start rounded-2xl border border-border-subtle bg-surface p-6">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-accent">
                <Music2 size={22} aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-primary">Reproducción local pura</h2>
              <p className="mt-1 mb-5 text-sm leading-relaxed text-muted">
                Importa tus archivos de audio para escucharlos sin conexión, sin cuentas y sin salir de tu dispositivo.
              </p>
              <ImportButton variant="primary" label="Importar archivos de audio" onImported={handleImported} onNotify={showToast} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6 pt-4">
            {recentTracks.length > 0 && (
              <section aria-label="Añadidas recientemente">
                <div className="mb-2.5 flex items-center justify-between px-4">
                  <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Añadidas recientemente</h2>
                  <ClientLink href="/library" className="inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-accent active:opacity-75">
                    <span>Biblioteca</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </ClientLink>
                </div>
                <div className="flex gap-3.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {recentTracks.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handlePlayTrack(track.id)}
                      className="w-32 shrink-0 text-left transition-transform active:scale-[0.98]"
                    >
                      <div className="aspect-square w-32 overflow-hidden rounded-xl border border-border-subtle bg-surface">
                        <TrackCover trackId={track.id} className="h-full w-full rounded-none" />
                      </div>
                      <p className={`mt-2 truncate text-xs font-semibold ${currentTrackId === track.id ? 'text-accent' : 'text-primary'}`}>
                        {track.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted">{track.artist}</p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {listenedTracks.length > 0 && (
              <section aria-label="Escuchadas recientemente">
                <h2 className="mb-2.5 px-4 text-xs font-semibold tracking-wider text-muted uppercase">Escuchadas recientemente</h2>
                <div className="flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {listenedTracks.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handlePlayListened(track.id)}
                      className="flex min-h-[56px] w-56 shrink-0 items-center gap-2.5 rounded-xl border border-border-subtle bg-surface p-2 text-left transition-colors active:bg-surface-hover"
                    >
                      <TrackCover trackId={track.id} className="h-10 w-10 rounded-lg border border-border-subtle" />
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-xs font-semibold ${currentTrackId === track.id ? 'text-accent' : 'text-primary'}`}>{track.title}</p>
                        <p className="mt-0.5 truncate text-[11px] text-muted">{track.artist}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {playlists.length > 0 ? (
              <section aria-label="Tus playlists" className="px-4">
                <h2 className="mb-3 text-xs font-semibold tracking-wider text-muted uppercase">Colecciones</h2>
                <ul className="flex flex-col gap-2.5">
                  {playlists.map((pl) => {
                    const resolved = resolvePlaylistTracks(pl, tracks);
                    const coverId = resolved.find((t) => coverIds.has(t.id))?.id ?? resolved[0]?.id;
                    const isSmart = Boolean(pl.smartRule);
                    return (
                      <li key={pl.id}>
                        <ClientLink href={playlistHref(pl.id)} className="flex min-h-[64px] items-center gap-3.5 rounded-xl border border-border-subtle bg-surface p-2.5 transition-colors active:bg-surface-hover">
                          {coverId ? (
                            <TrackCover trackId={coverId} className="h-12 w-12 rounded-xl border border-border-subtle" />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-muted">
                              <ListMusic size={20} aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-semibold text-primary">{pl.name}</p>
                              {isSmart && <Sparkles size={13} className="shrink-0 text-accent" aria-label="Playlist inteligente" />}
                            </div>
                            <p className="mt-0.5 truncate text-xs tabular-nums text-muted">
                              {isSmart ? 'Automática' : 'Playlist'} · {resolved.length} {resolved.length === 1 ? 'canción' : 'canciones'}
                            </p>
                          </div>
                          <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                        </ClientLink>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : (
              <section aria-label="Pistas en tu biblioteca">
                <h2 className="mb-2 px-4 text-xs font-semibold tracking-wider text-muted uppercase">En tu biblioteca</h2>
                <ul className="touch-pan-y divide-y divide-border-subtle border-y border-border-subtle">
                  {previewTracks.map((track) => (
                    <li key={track.id}>
                      <TrackRow track={track} onPlay={handlePlayTrack} onQueued={(t) => showToast(`Añadida a la cola: ${t.title}`)} onNotify={showToast} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
      <StatusToast message={toast} onDismiss={dismissToast} />
    </div>
  );
}
