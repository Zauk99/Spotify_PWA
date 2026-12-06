'use client';

import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { Playlist } from '@/types/music';
import { savePlaylist } from '@/lib/db';

interface PlaylistModalProps {
  open: boolean;
  playlist?: Playlist | null;
  onClose: () => void;
  onSaved: (playlist: Playlist) => void;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function PlaylistForm({
  playlist,
  onClose,
  onSaved,
}: {
  playlist?: Playlist | null;
  onClose: () => void;
  onSaved: (playlist: Playlist) => void;
}) {
  const [name, setName] = useState(playlist?.name ?? '');
  const [description, setDescription] = useState(playlist?.description ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || saving) return;

    setSaving(true);
    try {
      const next: Playlist = playlist
        ? {
            ...playlist,
            name: trimmedName,
            description: description.trim() || undefined,
          }
        : {
            id: generateId(),
            name: trimmedName,
            description: description.trim() || undefined,
            trackIds: [],
            createdAt: Date.now(),
          };
      await savePlaylist(next);
      onSaved(next);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="pl-name" className="mb-1.5 block text-xs font-medium text-muted">
          Nombre de la playlist
        </label>
        <input
          id="pl-name"
          type="text"
          required
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej. Entreno sin conexión"
          className="min-h-[44px] w-full rounded-md border border-border-subtle bg-surface px-3 text-sm text-primary placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent"
        />
      </div>

      <div>
        <label htmlFor="pl-desc" className="mb-1.5 block text-xs font-medium text-muted">
          Descripción (opcional)
        </label>
        <input
          id="pl-desc"
          type="text"
          maxLength={120}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Añade una descripción corta"
          className="min-h-[44px] w-full rounded-md border border-border-subtle bg-surface px-3 text-sm text-primary placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent"
        />
      </div>

      <div className="mt-1 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] rounded-full px-5 text-sm font-medium text-muted active:text-primary"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!name.trim() || saving}
          className="min-h-[44px] rounded-full bg-accent px-6 text-sm font-semibold text-accent-foreground transition-transform active:scale-95 disabled:opacity-50"
        >
          {saving ? 'Guardando…' : playlist ? 'Guardar' : 'Crear'}
        </button>
      </div>
    </form>
  );
}

const subscribeNoop = () => () => {};

export default function PlaylistModal({ open, playlist, onClose, onSaved }: PlaylistModalProps) {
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
      className={`fixed inset-0 z-[100] flex items-end justify-center sm:items-center ${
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
        <div className="mb-4 flex items-center justify-between">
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
