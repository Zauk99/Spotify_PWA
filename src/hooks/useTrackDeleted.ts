'use client';

import { useEffect, useRef } from 'react';

const TRACK_DELETED_EVENT = 'kova:track-deleted';

/** Avisa a las vistas montadas de que una pista fue eliminada de la biblioteca. */
export function emitTrackDeleted(trackId: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<string>(TRACK_DELETED_EVENT, { detail: trackId }));
}

/** Suscribe una vista al borrado de pistas para quitarlas de su estado local. */
export function useTrackDeleted(handler: (trackId: string) => void): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    const listener = (e: Event) => handlerRef.current((e as CustomEvent<string>).detail);
    window.addEventListener(TRACK_DELETED_EVENT, listener);
    return () => window.removeEventListener(TRACK_DELETED_EVENT, listener);
  }, []);
}
