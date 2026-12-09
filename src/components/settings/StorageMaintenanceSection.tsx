'use client';

import { useEffect, useState } from 'react';
import { HardDrive, History, Loader2, RefreshCw, Smartphone } from 'lucide-react';
import { getAllPlaylists, getAllTrackSummaries } from '@/lib/db';

const HISTORY_STORAGE_KEY = 'kova_history_v1';
const SESSION_STORAGE_KEY = 'kova_session_v1';

interface StorageStats {
  usage: number | null;
  quota: number | null;
  supported: boolean;
  trackCount: number;
  playlistCount: number;
  loading: boolean;
}

function formatSize(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const gb = 1024 ** 3;
  if (bytes >= gb) return `${(bytes / gb).toFixed(2).replace('.', ',')} GB`;
  return `${(bytes / 1024 ** 2).toFixed(1).replace('.', ',')} MB`;
}

interface StorageMaintenanceSectionProps {
  open: boolean;
  refreshKey?: number;
  onOpenInstallGuide: () => void;
}

export default function StorageMaintenanceSection({
  open,
  refreshKey = 0,
  onOpenInstallGuide,
}: StorageMaintenanceSectionProps) {
  const [stats, setStats] = useState<StorageStats>({
    usage: null,
    quota: null,
    supported: true,
    trackCount: 0,
    playlistCount: 0,
    loading: true,
  });
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;

    const estimatePromise =
      typeof navigator !== 'undefined' && navigator.storage?.estimate
        ? navigator.storage.estimate().catch(() => null)
        : Promise.resolve(null);

    Promise.all([
      estimatePromise,
      getAllTrackSummaries().catch(() => []),
      getAllPlaylists().catch(() => []),
    ]).then(([estimate, tracks, playlists]) => {
      if (!active) return;
      const supported = estimate !== null && typeof estimate.usage === 'number';
      const quota =
        supported && typeof estimate.quota === 'number' && estimate.quota > 0
          ? estimate.quota
          : null;
      setStats({
        usage: supported ? (estimate.usage ?? 0) : null,
        quota,
        supported,
        trackCount: tracks.length,
        playlistCount: playlists.length,
        loading: false,
      });
    });

    return () => {
      active = false;
    };
  }, [open, refreshKey]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const handleClearHistoryAndSession = () => {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      setFeedback('Historial y sesión guardada eliminados');
    } catch {
      setFeedback('No se pudo limpiar el almacenamiento local');
    }
  };

  const handleCheckUpdates = async () => {
    if (checkingUpdate) return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      setFeedback('Actualización automática no disponible aquí');
      return;
    }

    setCheckingUpdate(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        setFeedback('Service Worker no registrado todavía');
        return;
      }

      await registration.update();
      if (registration.waiting || registration.installing) {
        setFeedback('Actualización encontrada. Usa el aviso para aplicarla.');
      } else {
        setFeedback('Kova ya está actualizado');
      }
    } catch {
      setFeedback('Sin conexión para comprobar actualizaciones');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const usagePercent =
    stats.usage !== null && stats.quota !== null && stats.quota > 0
      ? stats.usage > 0
        ? Math.max(2, Math.min(100, (stats.usage / stats.quota) * 100))
        : 0
      : 0;

  return (
    <div className="mt-6 border-t border-border-subtle pt-5">
      <p className="mb-3 text-xs font-semibold tracking-wider text-muted uppercase">
        Almacenamiento local
      </p>

      <div className="rounded-xl border border-border-subtle bg-surface p-3.5">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs font-semibold text-primary">
            <HardDrive size={16} className="shrink-0 text-accent" aria-hidden="true" />
            <span>Espacio ocupado</span>
          </span>
          <span className="text-xs font-semibold tabular-nums text-primary">
            {stats.loading
              ? 'Calculando…'
              : stats.supported && stats.usage !== null
                ? formatSize(stats.usage)
                : 'No disponible'}
          </span>
        </div>

        {!stats.loading && stats.supported && stats.quota !== null ? (
          <div className="mt-2.5">
            <div
              role="progressbar"
              aria-label="Uso de almacenamiento local"
              aria-valuenow={Math.round(usagePercent)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 w-full overflow-hidden rounded-md bg-elevated"
            >
              <div
                className="h-full rounded-md bg-accent transition-[width] duration-300"
                style={{ width: `${usagePercent}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] tabular-nums text-muted">
              {formatSize(stats.usage ?? 0)} de {formatSize(stats.quota)} disponibles
            </p>
          </div>
        ) : !stats.loading && !stats.supported ? (
          <p className="mt-1.5 text-[11px] text-muted">
            Tu navegador no expone el cálculo de cuota local.
          </p>
        ) : null}

        <p className="mt-2.5 border-t border-border-subtle pt-2.5 text-xs tabular-nums text-muted">
          {stats.loading
            ? 'Cargando resumen…'
            : `${stats.trackCount} ${stats.trackCount === 1 ? 'canción' : 'canciones'} · ${stats.playlistCount} ${stats.playlistCount === 1 ? 'playlist' : 'playlists'}`}
        </p>
      </div>

      <p className="mt-5 mb-3 text-xs font-semibold tracking-wider text-muted uppercase">
        Mantenimiento y aplicación
      </p>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={handleClearHistoryAndSession}
          className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-left text-xs font-semibold text-primary transition-colors active:bg-surface-hover"
        >
          <History size={17} className="shrink-0 text-accent" aria-hidden="true" />
          <span className="min-w-0 flex-1">Limpiar historial y sesión guardada</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCheckUpdates()}
          disabled={checkingUpdate}
          className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-left text-xs font-semibold text-primary transition-colors active:bg-surface-hover disabled:opacity-60"
        >
          {checkingUpdate ? (
            <Loader2 size={17} className="shrink-0 animate-spin text-accent" aria-hidden="true" />
          ) : (
            <RefreshCw size={17} className="shrink-0 text-accent" aria-hidden="true" />
          )}
          <span className="min-w-0 flex-1">
            {checkingUpdate ? 'Comprobando actualizaciones…' : 'Comprobar actualizaciones'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenInstallGuide}
          className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-left text-xs font-semibold text-primary transition-colors active:bg-surface-hover"
        >
          <Smartphone size={17} className="shrink-0 text-accent" aria-hidden="true" />
          <span className="min-w-0 flex-1">Guía de instalación (PWA)</span>
        </button>
      </div>

      {feedback && (
        <p
          role="status"
          aria-live="polite"
          className="mt-2.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs text-primary"
        >
          {feedback}
        </p>
      )}
    </div>
  );
}
