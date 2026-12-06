'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import {
  THEMES,
  applyTheme,
  getStoredTheme,
  type ThemeId,
} from '@/lib/theme';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

const subscribeNoop = () => () => {};

export default function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [selectedTheme, setSelectedTheme] = useState<ThemeId | null>(null);

  const activeTheme: ThemeId = selectedTheme ?? (isClient ? getStoredTheme() : 'spotify');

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

  return createPortal(
    <div
      aria-hidden={!open}
      className={`fixed inset-0 z-[100] flex items-end justify-center sm:items-center ${
        open ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <div
        onClick={onClose}
        className="absolute inset-0 touch-none overscroll-none bg-black/75 transition-opacity duration-200"
        style={{ opacity: open ? 1 : 0 }}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Ajustes"
        className="relative flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-2xl bg-elevated text-primary transition-[opacity,transform] duration-200 sm:rounded-2xl"
        style={{
          opacity: open ? 1 : 0,
          transform: open ? 'translate3d(0, 0, 0)' : 'translate3d(0, 24px, 0)',
        }}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <h2 className="text-lg font-bold text-primary">Ajustes</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ajustes"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-muted active:text-primary"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="scroll-area flex-1 px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <p className="mb-3 text-xs font-semibold tracking-wider text-muted uppercase">
            Temas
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
                  className={`flex min-h-[64px] w-full items-center gap-3.5 rounded-xl bg-surface p-3 text-left transition-transform active:scale-[0.99] ${
                    isSelected ? 'ring-2 ring-accent' : 'ring-1 ring-white/[0.06]'
                  }`}
                >
                  {/* Vista previa de colores del tema (base + surface + círculo de acento) */}
                  <div
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/15"
                    style={{ backgroundColor: theme.base }}
                  >
                    <span
                      className="h-5 w-5 rounded-full shadow-sm"
                      style={{ backgroundColor: theme.accent }}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-primary">
                      {theme.name}
                    </p>
                    <p className="truncate text-xs text-muted">{theme.subtitle}</p>
                  </div>

                  <div
                    aria-hidden="true"
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      isSelected
                        ? 'bg-accent text-accent-foreground'
                        : 'border border-white/20'
                    }`}
                  >
                    {isSelected && <Check size={14} strokeWidth={3} />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
