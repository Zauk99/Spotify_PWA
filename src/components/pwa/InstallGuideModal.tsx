'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share, Smartphone, X } from 'lucide-react';

export const INSTALL_HINT_DISMISSED_KEY = 'kova_install_hint_dismissed';

const subscribeNoop = () => () => {};

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return true;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean(nav.standalone)
  );
}

export function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return isIos && !isStandaloneMode();
}

export function InstallStepsBlock() {
  return (
    <div className="flex flex-col gap-2.5 text-xs leading-relaxed text-muted">
      <div className="flex items-start gap-3 rounded-xl border border-border-subtle bg-base/60 p-3">
        <Share size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-semibold text-primary">iOS Safari</p>
          <p className="mt-0.5">
            Pulsa <span className="font-medium text-primary">Compartir</span> en la barra inferior y elige{' '}
            <span className="font-medium text-primary">Añadir a pantalla de inicio</span>.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-border-subtle bg-base/60 p-3">
        <Download size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-semibold text-primary">Android y escritorio</p>
          <p className="mt-0.5">
            Abre el menú del navegador y selecciona{' '}
            <span className="font-medium text-primary">Instalar app</span> para usarla sin conexión.
          </p>
        </div>
      </div>
    </div>
  );
}

interface InstallGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export default function InstallGuideModal({ open, onClose }: InstallGuideModalProps) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!isClient || !open) return null;

  return createPortal(
    <div
      className="fixed inset-x-0 top-0 bottom-edge z-[110] flex items-end justify-center p-4 sm:items-center"
      role="presentation"
    >
      <div
        onClick={onClose}
        className="absolute inset-0 touch-none bg-black/65"
        aria-hidden="true"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Instalar Kova como aplicación"
        className="relative w-full max-w-md rounded-2xl border border-border-subtle bg-elevated p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-primary sm:pb-5"
      >
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface text-accent">
              <Smartphone size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-primary">
                Instalar Kova
              </h2>
              <p className="text-xs text-muted">Uso sin conexión a pantalla completa</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía de instalación"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-muted active:bg-surface-hover active:text-primary"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <InstallStepsBlock />

        <button
          type="button"
          onClick={onClose}
          className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-primary transition-colors active:bg-surface-hover"
        >
          Entendido
        </button>
      </section>
    </div>,
    document.body,
  );
}
