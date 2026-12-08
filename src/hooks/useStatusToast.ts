'use client';

import { useCallback, useEffect, useState } from 'react';

interface ToastEntry {
  id: number;
  message: string;
  expiresAt: number;
}

let nextToastId = 0;

export function useStatusToast(durationMs = 3000) {
  const [entry, setEntry] = useState<ToastEntry | null>(null);

  const showToast = useCallback(
    (message: string) => {
      nextToastId += 1;
      setEntry({
        id: nextToastId,
        message,
        expiresAt: Date.now() + durationMs,
      });
    },
    [durationMs],
  );

  const dismissToast = useCallback(() => {
    setEntry(null);
  }, []);

  useEffect(() => {
    if (!entry) return;
    const remaining = Math.max(0, entry.expiresAt - Date.now());
    const timerId = window.setTimeout(() => {
      setEntry((current) => (current?.id === entry.id ? null : current));
    }, remaining);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [entry]);

  return {
    toast: entry?.message ?? null,
    showToast,
    dismissToast,
  };
}
