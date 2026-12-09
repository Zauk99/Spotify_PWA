'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type TouchEvent,
} from 'react';

interface ItemRect {
  top: number;
  height: number;
  midY: number;
}

interface ActiveDrag {
  pointerId: number;
  fromIndex: number;
  overIndex: number;
  startY: number;
  rects: ItemRect[];
  items: HTMLElement[];
}

interface UseDragReorderOptions {
  itemCount: number;
  enabled?: boolean;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

const SHIFT_TRANSITION = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';

function resetItemStyles(items: HTMLElement[]): void {
  for (const el of items) {
    el.style.transition = '';
    el.style.transform = '';
    el.style.willChange = '';
  }
}

/**
 * Hook nativo de Drag to Reorder a 60 FPS usando Pointer Events y
 * transformaciones exclusivas por GPU (`translate3d` y `scale`).
 */
export function useDragReorder({
  itemCount,
  enabled = true,
  onReorder,
}: UseDragReorderOptions) {
  const listRef = useRef<HTMLUListElement | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);

  useEffect(() => {
    return () => {
      if (dragRef.current) {
        resetItemStyles(dragRef.current.items);
        dragRef.current = null;
      }
    };
  }, []);

  const finishDrag = useCallback(
    (e: PointerEvent<HTMLButtonElement>, commit: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      e.stopPropagation();

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        /* captura ya liberada */
      }

      const { fromIndex, overIndex, items } = drag;
      resetItemStyles(items);
      dragRef.current = null;
      setDraggingIndex(null);

      if (commit && fromIndex !== overIndex) {
        onReorder(fromIndex, overIndex);
      }
    },
    [onReorder],
  );

  const getHandleProps = useCallback(
    (index: number) => ({
      onTouchStart: (e: TouchEvent<HTMLButtonElement>) => {
        e.stopPropagation();
      },
      onClick: (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
      },
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (!enabled || itemCount < 2) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        const list = listRef.current;
        if (!list) return;
        const items = Array.from(list.children) as HTMLElement[];
        if (index < 0 || index >= items.length) return;

        const rects: ItemRect[] = items.map((el) => {
          const r = el.getBoundingClientRect();
          return { top: r.top, height: r.height, midY: r.top + r.height / 2 };
        });

        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* navegadores sin capture */
        }

        const activeEl = items[index];
        activeEl.style.willChange = 'transform';
        activeEl.style.transition = 'none';
        activeEl.style.transform = 'translate3d(0, 0, 0) scale(1.01)';

        dragRef.current = {
          pointerId: e.pointerId,
          fromIndex: index,
          overIndex: index,
          startY: e.clientY,
          rects,
          items,
        };
        setDraggingIndex(index);

        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(8);
        }
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;
        e.stopPropagation();

        const deltaY = e.clientY - drag.startY;
        const activeEl = drag.items[drag.fromIndex];
        if (activeEl) {
          activeEl.style.transform = `translate3d(0, ${deltaY}px, 0) scale(1.01)`;
        }

        const origin = drag.rects[drag.fromIndex];
        const currentMidY = origin.midY + deltaY;
        let nextOver = drag.fromIndex;

        if (deltaY > 0) {
          for (let i = drag.fromIndex + 1; i < drag.rects.length; i++) {
            if (currentMidY > drag.rects[i].midY) nextOver = i;
            else break;
          }
        } else if (deltaY < 0) {
          for (let i = drag.fromIndex - 1; i >= 0; i--) {
            if (currentMidY < drag.rects[i].midY) nextOver = i;
            else break;
          }
        }

        if (nextOver !== drag.overIndex) {
          drag.overIndex = nextOver;
          const shiftPx = origin.height;
          for (let i = 0; i < drag.items.length; i++) {
            if (i === drag.fromIndex) continue;
            const sibling = drag.items[i];
            let shift = 0;
            if (drag.fromIndex < nextOver && i > drag.fromIndex && i <= nextOver) {
              shift = -shiftPx;
            } else if (drag.fromIndex > nextOver && i >= nextOver && i < drag.fromIndex) {
              shift = shiftPx;
            }
            sibling.style.transition = SHIFT_TRANSITION;
            sibling.style.willChange = shift !== 0 ? 'transform' : 'auto';
            sibling.style.transform = `translate3d(0, ${shift}px, 0)`;
          }
        }
      },
      onPointerUp: (e: PointerEvent<HTMLButtonElement>) => finishDrag(e, true),
      onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => finishDrag(e, false),
    }),
    [enabled, finishDrag, itemCount],
  );

  return { listRef, draggingIndex, getHandleProps };
}
