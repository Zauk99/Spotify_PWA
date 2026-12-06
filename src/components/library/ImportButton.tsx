'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { Loader2, Plus, Upload } from 'lucide-react';
import type { TrackSummary } from '@/types/music';
import { importAudioFiles, type ImportProgress } from '@/lib/importer';

interface ImportButtonProps {
  variant?: 'icon' | 'primary';
  label?: string;
  onImported: (tracks: TrackSummary[]) => void;
  onProgress?: (progress: ImportProgress | null) => void;
}

export default function ImportButton({
  variant = 'icon',
  label = 'Importar MP3',
  onImported,
  onProgress,
}: ImportButtonProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);

  const handleOpenPicker = () => {
    if (importing) return;
    inputRef.current?.click();
  };

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setImporting(true);
    try {
      const added = await importAudioFiles(files, (progress) => {
        onProgress?.(progress);
      });
      if (added.length > 0) {
        onImported(added);
      }
    } finally {
      setImporting(false);
      onProgress?.(null);
      e.target.value = '';
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        multiple
        onChange={handleFilesSelected}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {variant === 'primary' ? (
        <button
          type="button"
          onClick={handleOpenPicker}
          disabled={importing}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-black transition-transform active:scale-95 disabled:opacity-60"
        >
          {importing ? (
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
          ) : (
            <Upload size={18} aria-hidden="true" />
          )}
          <span>{importing ? 'Importando…' : label}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleOpenPicker}
          disabled={importing}
          aria-label={label}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-white transition-transform active:scale-90 active:bg-surface-hover disabled:opacity-60"
        >
          {importing ? (
            <Loader2 size={22} className="animate-spin text-accent" aria-hidden="true" />
          ) : (
            <Plus size={24} aria-hidden="true" />
          )}
        </button>
      )}
    </>
  );
}
