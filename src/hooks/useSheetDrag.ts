'use client';

import { useRef, type TouchEvent } from 'react';

const TRANSITION_CURVE = 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)';

interface UseSheetDragOptions {
  isOpen: boolean;
  thresholdPx?: number;
  onClose: () => void;
}

/**
 * Gestiona el gesto de arrastrar hacia abajo para cerrar un Bottom Sheet
 * usando exclusivamente transformaciones GPU (`translate3d`).
 */
export function useSheetDrag({
  isOpen,
  thresholdPx = 100,
  onClose,
}: UseSheetDragOptions) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const startYRef = useRef(0);
  const startXRef = useRef(0);
  const dragYRef = useRef(0);
  const draggingRef = useRef(false);

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    startYRef.current = e.touches[0].clientY;
    startXRef.current = e.touches[0].clientX;
    dragYRef.current = 0;
    draggingRef.current = false;
  };

  const onTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1 || !sheetRef.current) return;
    const deltaY = e.touches[0].clientY - startYRef.current;
    const deltaX = e.touches[0].clientX - startXRef.current;

    if (!draggingRef.current) {
      if (deltaY > 6 && deltaY > Math.abs(deltaX)) {
        draggingRef.current = true;
      } else {
        return;
      }
    }

    const clampedY = Math.max(0, deltaY);
    dragYRef.current = clampedY;
    sheetRef.current.style.transition = 'none';
    sheetRef.current.style.willChange = 'transform';
    sheetRef.current.style.transform = `translate3d(0, ${clampedY}px, 0)`;
  };

  const onTouchEnd = () => {
    const el = sheetRef.current;
    if (!el) return;
    const finalY = dragYRef.current;
    const wasDragging = draggingRef.current;

    draggingRef.current = false;
    dragYRef.current = 0;
    el.style.willChange = 'auto';
    el.style.transition = TRANSITION_CURVE;

    if (wasDragging && finalY > thresholdPx) {
      el.style.transform = 'translate3d(0, 100%, 0)';
      onClose();
    } else {
      el.style.transform = isOpen ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)';
    }
  };

  return {
    sheetRef,
    transitionCurve: TRANSITION_CURVE,
    dragHandlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: onTouchEnd,
    },
  };
}
