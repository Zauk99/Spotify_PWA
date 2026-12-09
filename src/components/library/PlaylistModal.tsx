'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { Playlist } from '@/types/music';
import PlaylistForm from './PlaylistForm';

interface PlaylistModalProps {
  open: boolean;
  playlist?: Playlist | null;
  onClose: () => void;
  onSaved: (playlist: Playlist) => void;
}

const subscribeNoop = () => () => {};

export default function PlaylistModal({
  open,
  playlist,
  onClose,
  onSaved,
}: PlaylistModalProps) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);

  useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const mainEl = document.querySelector('main');
    const prevMainOverflow = mainEl?.style.overflow ?? '';

    document.body.style.overflow = 'hidden';
    if (mainEl) mainEl.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      if (mainEl) mainEl.style.overflow = prevMainOverflow;
    };
  }, [open]);

  if (!isClient) return null;

  return createPortal(
    <div
      aria-hidden={!open}
      className={`fixed inset-x-0 top-0 bottom-edge z-[100] flex items-end justify-center sm:items-center ${
        open ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <div
        onClick={onClose}
        className="absolute inset-0 touch-none overscroll-none bg-black/60 transition-opacity duration-200"
        style={{ opacity: open ? 1 : 0 }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={playlist ? 'Editar playlist' : 'Nueva playlist'}
        className="relative w-full max-w-md rounded-t-2xl border border-border-subtle bg-elevated p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-primary transition-[opacity,transform] duration-200 sm:rounded-2xl"
        style={{
          opacity: open ? 1 : 0,
          transform: open ? 'translate3d(0, 0, 0)' : 'translate3d(0, 24px, 0)',
        }}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">
            {playlist ? 'Editar playlist' : 'Nueva playlist'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-muted active:text-primary"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {open && (
          <PlaylistForm
            key={playlist?.id ?? 'new'}
            playlist={playlist}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
