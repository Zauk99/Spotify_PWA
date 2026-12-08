'use client';

import { useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import type { Playlist } from '@/types/music';
import { savePlaylist } from '@/lib/db';
import SmartArtistPicker from './SmartArtistPicker';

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

export default function PlaylistForm({
  playlist,
  onClose,
  onSaved,
}: {
  playlist?: Playlist | null;
  onClose: () => void;
  onSaved: (playlist: Playlist) => void;
}) {
  const [mode, setMode] = useState<'manual' | 'smart'>(
    playlist?.smartRule ? 'smart' : 'manual',
  );
  const [name, setName] = useState(playlist?.name ?? '');
  const [description, setDescription] = useState(playlist?.description ?? '');
  const [selectedArtist, setSelectedArtist] = useState<{
    key: string;
    name: string;
  } | null>(
    playlist?.smartRule
      ? { key: playlist.smartRule.artistKey, name: playlist.smartRule.artistName }
      : null,
  );
  const [nameEdited, setNameEdited] = useState(Boolean(playlist));
  const [saving, setSaving] = useState(false);

  const canSave =
    Boolean(name.trim()) && (mode === 'manual' || selectedArtist !== null) && !saving;

  const handleSelectArtist = (artist: { key: string; name: string }) => {
    setSelectedArtist(artist);
    if (!nameEdited || !name.trim()) setName(artist.name);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !canSave) return;

    setSaving(true);
    try {
      const smartRule =
        mode === 'smart' && selectedArtist
          ? {
              type: 'artist' as const,
              artistKey: selectedArtist.key,
              artistName: selectedArtist.name,
            }
          : undefined;

      const next: Playlist = playlist
        ? {
            ...playlist,
            name: trimmedName,
            description: mode === 'manual' ? description.trim() || undefined : undefined,
            smartRule,
          }
        : {
            id: generateId(),
            name: trimmedName,
            description: mode === 'manual' ? description.trim() || undefined : undefined,
            trackIds: [],
            smartRule,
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
    <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
      {!playlist && (
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border-subtle bg-surface p-1">
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
              mode === 'manual' ? 'bg-accent text-accent-foreground' : 'text-muted'
            }`}
          >
            Manual
          </button>
          <button
            type="button"
            onClick={() => setMode('smart')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
              mode === 'smart' ? 'bg-accent text-accent-foreground' : 'text-muted'
            }`}
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>Inteligente</span>
          </button>
        </div>
      )}

      {mode === 'smart' && (
        <SmartArtistPicker
          selectedArtistKey={selectedArtist?.key ?? null}
          onSelectArtist={handleSelectArtist}
        />
      )}

      <div>
        <label htmlFor="pl-name" className="mb-1 block text-xs font-medium text-muted">
          Nombre de la playlist
        </label>
        <input
          id="pl-name"
          type="text"
          required
          maxLength={60}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setNameEdited(true);
          }}
          placeholder={mode === 'smart' ? 'Se autorrellena con el artista' : 'Ej. Entreno sin conexión'}
          className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3 text-base text-primary placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent"
        />
      </div>

      {mode === 'manual' && (
        <div>
          <label htmlFor="pl-desc" className="mb-1 block text-xs font-medium text-muted">
            Descripción (opcional)
          </label>
          <input
            id="pl-desc"
            type="text"
            maxLength={120}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Añade una descripción corta"
            className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3 text-base text-primary placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
      )}

      <div className="mt-1 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] rounded-xl border border-border-subtle bg-surface px-5 text-sm font-medium text-muted active:bg-surface-hover active:text-primary"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!canSave}
          className="min-h-[44px] rounded-xl border border-border-subtle bg-accent px-6 text-sm font-semibold text-accent-foreground transition-transform active:scale-95 disabled:opacity-50"
        >
          {saving ? 'Guardando…' : playlist ? 'Guardar' : 'Crear'}
        </button>
      </div>
    </form>
  );
}
