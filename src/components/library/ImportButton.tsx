'use client';

import { useId, useState, type ChangeEvent } from 'react';
import { Loader2, Plus, Upload } from 'lucide-react';
import {
  IMPORT_IN_PROGRESS_MESSAGE,
  importAudioFiles,
  type ImportBatchResult,
  type ImportProgress,
} from '@/lib/importer';

interface ImportButtonProps {
  variant?: 'icon' | 'primary';
  label?: string;
  onImported: (result: ImportBatchResult) => void;
  onProgress?: (progress: ImportProgress | null) => void;
  onNotify?: (message: string) => void;
}

const ACCEPTED_AUDIO =
  '.mp3,.m4a,.wav,.aac,.ogg,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav';

export default function ImportButton({
  variant = 'icon',
  label = 'Importar MP3',
  onImported,
  onProgress,
  onNotify,
}: ImportButtonProps) {
  const inputId = useId();
  const [importing, setImporting] = useState(false);

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    let rejectedAsConcurrent = false;
    setImporting(true);
    try {
      const result = await importAudioFiles(
        files,
        (progress) => onProgress?.(progress),
        (warning) => onNotify?.(warning),
      );
      if (
        result.imported.length > 0 ||
        result.skippedDuplicates > 0 ||
        result.failed.length > 0
      ) {
        onImported(result);
      }
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Error inesperado al importar';
      rejectedAsConcurrent = message === IMPORT_IN_PROGRESS_MESSAGE;
      onNotify?.(message);
    } finally {
      setImporting(false);
      if (!rejectedAsConcurrent) {
        onProgress?.(null);
      }
      e.target.value = '';
    }
  };

  return (
    <label
      htmlFor={inputId}
      aria-label={variant === 'icon' ? label : undefined}
      className={
        variant === 'primary'
          ? `inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-subtle bg-accent px-5 text-sm font-semibold text-accent-foreground transition-transform active:scale-95 ${
              importing ? 'pointer-events-none opacity-60' : ''
            }`
          : `flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-primary transition-transform active:scale-95 active:bg-surface-hover ${
              importing ? 'pointer-events-none opacity-60' : ''
            }`
      }
    >
      <input
        id={inputId}
        type="file"
        accept={ACCEPTED_AUDIO}
        multiple
        disabled={importing}
        onChange={handleFilesSelected}
        className="sr-only"
      />

      {variant === 'primary' ? (
        <>
          {importing ? (
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
          ) : (
            <Upload size={18} aria-hidden="true" />
          )}
          <span>{importing ? 'Importando…' : label}</span>
        </>
      ) : importing ? (
        <Loader2 size={22} className="animate-spin text-accent" aria-hidden="true" />
      ) : (
        <Plus size={24} aria-hidden="true" />
      )}
    </label>
  );
}
