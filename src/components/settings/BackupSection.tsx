'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Download, Loader2, Upload } from 'lucide-react';
import { exportBackupToJson, importBackupFromJson } from '@/lib/backup';

interface BackupSectionProps {
  onBackupImported?: () => void;
}

interface BackupFeedback {
  message: string;
  isError?: boolean;
}

export default function BackupSection({ onBackupImported }: BackupSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const [feedback, setFeedback] = useState<BackupFeedback | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const handleExport = async () => {
    if (busy) return;
    setBusy('export');
    try {
      const { playlistsCount, favoritesCount } = await exportBackupToJson();
      setFeedback({
        message: `Backup exportado: ${playlistsCount} ${playlistsCount === 1 ? 'playlist' : 'playlists'} y ${favoritesCount} ${favoritesCount === 1 ? 'favorita' : 'favoritas'}.`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo exportar el backup.';
      setFeedback({ message, isError: true });
    } finally {
      setBusy(null);
    }
  };

  const handleImportClick = () => {
    if (busy) return;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;

    setBusy('import');
    try {
      const text = await file.text();
      const summary = await importBackupFromJson(text);
      onBackupImported?.();
      const parts = [
        `${summary.playlistsImported} ${summary.playlistsImported === 1 ? 'playlist' : 'playlists'}`,
        `${summary.favoritesRestored} ${summary.favoritesRestored === 1 ? 'favorita nueva' : 'favoritas nuevas'}`,
      ];
      if (summary.missingTracks > 0) {
        parts.push(
          `${summary.missingTracks} ${summary.missingTracks === 1 ? 'pista no encontrada' : 'pistas no encontradas'}`,
        );
      }
      setFeedback({ message: `Importación lista: ${parts.join(' · ')}.` });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'El archivo de backup no es válido.';
      setFeedback({ message, isError: true });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-5">
      <p className="mb-3 text-xs font-semibold tracking-wider text-muted uppercase">
        Copia de seguridad (JSON)
      </p>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={busy !== null}
          className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-left text-xs font-semibold text-primary transition-colors active:bg-surface-hover disabled:opacity-60"
        >
          {busy === 'export' ? (
            <Loader2 size={17} className="shrink-0 animate-spin text-[var(--accent)]" aria-hidden="true" />
          ) : (
            <Download size={17} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
          )}
          <span className="min-w-0 flex-1">Exportar backup (JSON)</span>
        </button>

        <button
          type="button"
          onClick={handleImportClick}
          disabled={busy !== null}
          className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-left text-xs font-semibold text-primary transition-colors active:bg-surface-hover disabled:opacity-60"
        >
          {busy === 'import' ? (
            <Loader2 size={17} className="shrink-0 animate-spin text-[var(--accent)]" aria-hidden="true" />
          ) : (
            <Upload size={17} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
          )}
          <span className="min-w-0 flex-1">Importar backup</span>
        </button>
      </div>

      {feedback && (
        <p
          role="status"
          aria-live="polite"
          className={`mt-2.5 rounded-xl border bg-surface px-3.5 py-2 text-xs tabular-nums ${
            feedback.isError
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-border-subtle text-primary'
          }`}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}
