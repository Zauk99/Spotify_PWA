'use client';

import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import { getTrackSummariesBatch } from '@/lib/db';
import { useSheetDrag } from '@/hooks/useSheetDrag';
import { useDragReorder } from '@/hooks/useDragReorder';
import { usePlayerStore } from '@/store/usePlayerStore';
import QueueRow from './QueueRow';
import TrackCover from './TrackCover';

const MAX_CONTEXT_ITEMS = 80;

function stableKeys(ids: string[], prefix: string): string[] {
  const seen = new Map<string, number>();
  return ids.map((id) => {
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    return `${prefix}-${id}-${n}`;
  });
}

export default function QueueSheet() {
  const isQueueOpen = usePlayerStore((s) => s.isQueueOpen);
  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const currentTrackMeta = usePlayerStore((s) => s.currentTrackMeta);
  const userQueue = usePlayerStore((s) => s.userQueue);
  const contextQueue = usePlayerStore((s) => s.contextQueue);
  const contextName = usePlayerStore((s) => s.contextName);

  const setQueueOpen = usePlayerStore((s) => s.setQueueOpen);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const reorderUserQueue = usePlayerStore((s) => s.reorderUserQueue);
  const reorderContextQueue = usePlayerStore((s) => s.reorderContextQueue);
  const clearUserQueue = usePlayerStore((s) => s.clearUserQueue);
  const playFromQueue = usePlayerStore((s) => s.playFromQueue);

  const [metaMap, setMetaMap] = useState<Record<string, TrackSummary>>({});
  const visibleContext = useMemo(() => contextQueue.slice(0, MAX_CONTEXT_ITEMS), [contextQueue]);

  const {
    listRef: userListRef,
    draggingIndex: userDraggingIndex,
    getHandleProps: getUserHandleProps,
  } = useDragReorder({
    itemCount: userQueue.length,
    enabled: userQueue.length > 1,
    onReorder: reorderUserQueue,
  });

  const {
    listRef: contextListRef,
    draggingIndex: contextDraggingIndex,
    getHandleProps: getContextHandleProps,
  } = useDragReorder({
    itemCount: visibleContext.length,
    enabled: visibleContext.length > 1,
    onReorder: reorderContextQueue,
  });

  useEffect(() => {
    if (!isQueueOpen) return;
    const ids = Array.from(new Set([...userQueue, ...visibleContext]));
    if (ids.length === 0) return;

    let active = true;
    getTrackSummariesBatch(ids)
      .then((list) => {
        if (!active) return;
        const next: Record<string, TrackSummary> = {};
        for (const item of list) next[item.id] = item;
        setMetaMap(next);
      })
      .catch((err) => console.error('[QueueSheet] Error cargando cola:', err));

    return () => {
      active = false;
    };
  }, [isQueueOpen, userQueue, visibleContext]);

  const { sheetRef, transitionCurve, dragHandlers } = useSheetDrag({
    isOpen: isQueueOpen,
    thresholdPx: 90,
    onClose: () => setQueueOpen(false),
  });

  return (
    <div
      aria-hidden={!isQueueOpen}
      className={`fixed inset-0 z-[60] ${isQueueOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      <div
        onClick={() => setQueueOpen(false)}
        className="absolute inset-0 bg-black/60 transition-opacity duration-300"
        style={{ opacity: isQueueOpen ? 1 : 0 }}
      />

      <section
        ref={sheetRef}
        aria-label="Cola de reproducción"
        className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-2xl border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)] text-primary"
        style={{
          transform: isQueueOpen ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          transition: transitionCurve,
        }}
      >
        <header {...dragHandlers} className="shrink-0 touch-none border-b border-border-subtle px-4 pb-3 pt-2">
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-primary/25" />
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-primary">Cola de reproducción</h2>
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              aria-label="Cerrar cola"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center text-muted active:text-primary"
            >
              <X size={22} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="scroll-area flex-1 px-4 py-3">
          {currentTrackId && (
            <div className="mb-5">
              <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
                Sonando ahora
              </p>
              <div className="flex items-center gap-3 py-1">
                <TrackCover trackId={currentTrackId} className="h-11 w-11 rounded-lg border border-border-subtle" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-accent">
                    {currentTrackMeta?.title ?? 'Cargando…'}
                  </p>
                  <p className="truncate text-xs text-muted">{currentTrackMeta?.artist ?? ''}</p>
                </div>
              </div>
            </div>
          )}

          <div className="mb-5">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-xs font-semibold tracking-wide tabular-nums text-muted uppercase">
                Siguiente en la cola{userQueue.length > 0 ? ` (${userQueue.length})` : ''}
              </p>
              {userQueue.length > 0 && (
                <button
                  type="button"
                  onClick={clearUserQueue}
                  className="flex min-h-[44px] items-center px-2 text-xs font-semibold text-accent active:opacity-75"
                >
                  Vaciar cola
                </button>
              )}
            </div>
            {userQueue.length === 0 ? (
              <p className="py-2 text-xs text-muted">Sin canciones añadidas manualmente</p>
            ) : (
              <ul ref={userListRef} className="touch-pan-y divide-y divide-border-subtle">
                {stableKeys(userQueue, 'u').map((key, idx) => (
                  <QueueRow
                    key={key}
                    trackId={userQueue[idx]}
                    track={metaMap[userQueue[idx]]}
                    dragHandleProps={userQueue.length > 1 ? getUserHandleProps(idx) : undefined}
                    isDragging={userDraggingIndex === idx}
                    onPlay={() => void playFromQueue('user', idx)}
                    onRemove={() => removeFromQueue(idx)}
                  />
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="mb-2 truncate text-xs font-semibold tracking-wide text-muted uppercase">
              Siguiente desde: {contextName ?? 'Tu biblioteca'}
            </p>
            {visibleContext.length === 0 ? (
              <p className="py-2 text-xs text-muted">No hay más canciones en este contexto</p>
            ) : (
              <ul ref={contextListRef} className="touch-pan-y divide-y divide-border-subtle">
                {stableKeys(visibleContext, 'c').map((key, idx) => (
                  <QueueRow
                    key={key}
                    trackId={visibleContext[idx]}
                    track={metaMap[visibleContext[idx]]}
                    dragHandleProps={
                      visibleContext.length > 1 ? getContextHandleProps(idx) : undefined
                    }
                    isDragging={contextDraggingIndex === idx}
                    onPlay={() => void playFromQueue('context', idx)}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
