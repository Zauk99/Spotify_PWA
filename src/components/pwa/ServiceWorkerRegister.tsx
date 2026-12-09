'use client';

import { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { usePlayerStore } from '@/store/usePlayerStore';

export default function ServiceWorkerRegister() {
  const hasTrack = usePlayerStore((s) => Boolean(s.currentTrackId));
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let active = true;
    let refreshing = false;
    let hadController = Boolean(navigator.serviceWorker.controller);
    const cleanupFns: Array<() => void> = [];

    const onControllerChange = () => {
      // En la primera instalación (sin controlador previo), clients.claim() dispara
      // controllerchange; evitamos recargar en frío al usuario nuevo.
      if (!hadController) {
        hadController = true;
        return;
      }
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    cleanupFns.push(() =>
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange),
    );

    const exposeWaiting = (worker: ServiceWorker | null) => {
      if (!active || !worker) return;
      setWaitingWorker(worker);
      setDismissed(false);
    };

    const trackInstalling = (
      reg: ServiceWorkerRegistration,
      worker: ServiceWorker | null,
    ) => {
      if (!worker) return;
      const onStateChange = () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          exposeWaiting(reg.waiting ?? worker);
        }
      };
      worker.addEventListener('statechange', onStateChange);
      cleanupFns.push(() => worker.removeEventListener('statechange', onStateChange));
    };

    const register = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          if (!active) return;
          registrationRef.current = reg;

          if (reg.waiting) {
            exposeWaiting(reg.waiting);
          }

          if (reg.installing) {
            trackInstalling(reg, reg.installing);
          }

          const onUpdateFound = () => {
            trackInstalling(reg, reg.installing);
          };
          reg.addEventListener('updatefound', onUpdateFound);
          cleanupFns.push(() => reg.removeEventListener('updatefound', onUpdateFound));

          const onVisibilityChange = () => {
            if (document.visibilityState !== 'visible') return;
            reg.update().catch(() => {});
            if (reg.waiting) {
              exposeWaiting(reg.waiting);
            }
          };
          document.addEventListener('visibilitychange', onVisibilityChange);
          cleanupFns.push(() =>
            document.removeEventListener('visibilitychange', onVisibilityChange),
          );
        })
        .catch(() => {
          /* En HTTP sin certificado (LAN dev) Safari puede rechazar el SW; se ignora de forma segura */
        });
    };

    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
      cleanupFns.push(() => window.removeEventListener('load', register));
    }

    return () => {
      active = false;
      for (const fn of cleanupFns) fn();
    };
  }, []);

  const handleUpdate = () => {
    const target = registrationRef.current?.waiting ?? waitingWorker;
    if (!target) return;
    setIsUpdating(true);
    target.postMessage({ type: 'SKIP_WAITING' });
  };

  const visible = Boolean(waitingWorker) && !dismissed;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
      className={`fixed inset-x-2.5 z-[44] flex justify-center transition-[opacity,transform] duration-200 ${
        visible ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      style={{
        bottom: hasTrack
          ? 'calc(8.75rem + max(0px, env(safe-area-inset-bottom) - 12px) - var(--vp-short))'
          : 'calc(4.75rem + max(0px, env(safe-area-inset-bottom) - 12px) - var(--vp-short))',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 8px, 0)',
      }}
    >
      {visible && (
        <div className="flex w-full max-w-md items-center gap-2.5 rounded-xl border border-border-subtle bg-elevated py-1.5 pl-3.5 pr-1.5 text-primary">
          <RefreshCw
            size={16}
            aria-hidden="true"
            className={`shrink-0 text-accent ${isUpdating ? 'animate-spin' : ''}`}
          />
          <span className="min-w-0 flex-1 truncate text-xs font-medium">
            Nueva versión disponible
          </span>
          <button
            type="button"
            onClick={handleUpdate}
            disabled={isUpdating}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-foreground transition-transform active:scale-95 disabled:opacity-60"
          >
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Posponer actualización"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-muted transition-transform active:scale-90"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
