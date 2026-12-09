'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Bug, Check, ShieldCheck, X } from 'lucide-react';
import { APP_VERSION, BUILD_HASH } from '@/lib/appVersion';
import { THEMES, applyTheme, getStoredTheme, type ThemeId } from '@/lib/theme';
import InstallGuideModal from '@/components/pwa/InstallGuideModal';
import BackupSection from './BackupSection';
import StorageMaintenanceSection from './StorageMaintenanceSection';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

const subscribeNoop = () => () => {};

export default function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [selectedTheme, setSelectedTheme] = useState<ThemeId | null>(null);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [storageRefreshKey, setStorageRefreshKey] = useState(0);

  const activeTheme: ThemeId = selectedTheme ?? (isClient ? getStoredTheme() : 'kova');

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

  const handleSelectTheme = (id: ThemeId) => {
    setSelectedTheme(id);
    applyTheme(id);
  };

  const handleClose = () => {
    setInstallGuideOpen(false);
    onClose();
  };

  return createPortal(
    <div
      aria-hidden={!open}
      className={`fixed inset-0 z-[100] flex items-end justify-center sm:items-center ${
        open ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <div
        onClick={handleClose}
        className="absolute inset-0 touch-none overscroll-none bg-black/60 transition-opacity duration-200"
        style={{ opacity: open ? 1 : 0 }}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Ajustes"
        className="relative flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-2xl border border-border-subtle bg-elevated text-primary transition-[opacity,transform] duration-200 sm:rounded-2xl"
        style={{
          opacity: open ? 1 : 0,
          transform: open ? 'translate3d(0, 0, 0)' : 'translate3d(0, 24px, 0)',
        }}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border-subtle px-5 py-3.5">
          <h2 className="text-lg font-bold tracking-tight text-primary">Ajustes</h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar ajustes"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-muted active:bg-surface-hover active:text-primary"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="scroll-area flex-1 px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <p className="mb-3 text-xs font-semibold tracking-wider text-muted uppercase">
            Temas de interfaz
          </p>

          <div className="flex flex-col gap-2.5">
            {THEMES.map((theme) => {
              const isSelected = activeTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleSelectTheme(theme.id)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[68px] w-full items-center gap-3.5 rounded-xl bg-surface p-3 text-left transition-transform active:scale-[0.99] ${
                    isSelected
                      ? 'ring-2 ring-accent'
                      : 'border border-border-subtle'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="relative h-11 w-14 shrink-0 overflow-hidden rounded-lg border"
                    style={{
                      backgroundColor: theme.base,
                      borderColor: theme.borderSubtle,
                    }}
                  >
                    <div
                      className="absolute inset-y-1.5 right-1.5 left-5 flex items-center justify-end rounded-md pr-1.5"
                      style={{
                        backgroundColor: theme.surface,
                        border: `1px solid ${theme.borderSubtle}`,
                      }}
                    >
                      <span
                        className="h-4 w-4 rounded-md"
                        style={{ backgroundColor: theme.accent }}
                      />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-primary">
                      {theme.name}
                    </p>
                    <p className="truncate text-xs text-muted">{theme.subtitle}</p>
                  </div>

                  <div
                    aria-hidden="true"
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                      isSelected
                        ? 'bg-accent text-accent-foreground'
                        : 'border border-border-subtle'
                    }`}
                  >
                    {isSelected && <Check size={14} strokeWidth={3} />}
                  </div>
                </button>
              );
            })}
          </div>

          <StorageMaintenanceSection
            open={open}
            refreshKey={storageRefreshKey}
            onOpenInstallGuide={() => setInstallGuideOpen(true)}
          />

          <BackupSection
            onBackupImported={() => setStorageRefreshKey((k) => k + 1)}
          />

          <div className="mt-6 border-t border-border-subtle pt-5">
            <p className="mb-3 text-xs font-semibold tracking-wider text-muted uppercase">
              Privacidad y soporte
            </p>

            <div className="rounded-xl border border-border-subtle bg-surface p-3.5">
              <div className="flex items-start gap-3">
                <ShieldCheck size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-primary">Privacidad 100 % local</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Kova funciona íntegramente en tu dispositivo, sin servidores, cuentas ni rastreo. Tus archivos de audio nunca salen de aquí.
                  </p>
                </div>
              </div>
            </div>

            <a
              href="https://github.com/Zauk99/kova-player/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-xs font-semibold text-primary transition-colors active:bg-surface-hover"
            >
              <span className="flex items-center gap-2.5">
                <Bug size={17} className="shrink-0 text-accent" aria-hidden="true" />
                <span>Reportar un fallo</span>
              </span>
              <ArrowUpRight size={16} className="shrink-0 text-muted" aria-hidden="true" />
            </a>

            <p className="mt-4 text-center text-xs text-[var(--text-secondary)] tabular-nums">
              Kova v{APP_VERSION} · build {BUILD_HASH}
            </p>
          </div>
        </div>
      </section>
      <InstallGuideModal
        open={open && installGuideOpen}
        onClose={() => setInstallGuideOpen(false)}
      />
    </div>,
    document.body,
  );
}
