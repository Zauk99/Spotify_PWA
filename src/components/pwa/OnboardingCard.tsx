'use client';

import { useState, useSyncExternalStore } from 'react';
import { ChevronDown, HardDrive, Music2, Share, Smartphone, WifiOff, X } from 'lucide-react';
import type { ImportBatchResult } from '@/lib/importer';
import ImportButton from '@/components/library/ImportButton';
import {
  INSTALL_HINT_DISMISSED_KEY,
  InstallStepsBlock,
  isIosBrowser,
} from './InstallGuideModal';

const subscribeNoop = () => () => {};

const ONBOARDING_STEPS = [
  {
    num: '1',
    icon: Music2,
    title: 'Importa tus archivos',
    desc: 'Añade MP3, M4A o WAV desde tu dispositivo.',
  },
  {
    num: '2',
    icon: HardDrive,
    title: '100 % local y privado',
    desc: 'Sin cuentas ni servidores: todo queda guardado aquí.',
  },
  {
    num: '3',
    icon: WifiOff,
    title: 'Escucha sin conexión',
    desc: 'Organiza playlists y reproduce incluso en Modo Avión.',
  },
] as const;

interface OnboardingCardProps {
  onImported: (result: ImportBatchResult) => void;
  onNotify?: (message: string) => void;
}

export default function OnboardingCard({ onImported, onNotify }: OnboardingCardProps) {
  const [installOpen, setInstallOpen] = useState(false);

  return (
    <section
      aria-label="Bienvenida a Kova"
      className="flex flex-col rounded-2xl border border-border-subtle bg-surface p-5"
    >
      <div className="mb-4 flex items-center gap-3">
        <div
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-accent"
        >
          <Music2 size={20} />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight text-primary">
            Bienvenido a Kova
          </h2>
          <p className="text-xs text-muted">Reproducción local pura, sin cuenta</p>
        </div>
      </div>

      <ol className="mb-5 flex flex-col gap-2.5">
        {ONBOARDING_STEPS.map(({ num, icon: Icon, title, desc }) => (
          <li
            key={num}
            className="flex items-start gap-3 rounded-xl border border-border-subtle bg-elevated/60 p-3"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-surface text-xs font-semibold tabular-nums text-accent">
              {num}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Icon size={13} className="shrink-0 text-accent" aria-hidden="true" />
                <span>{title}</span>
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{desc}</p>
            </div>
          </li>
        ))}
      </ol>

      <ImportButton
        variant="primary"
        label="Importar primeros MP3"
        onImported={onImported}
        onNotify={onNotify}
      />

      <div className="mt-4 border-t border-border-subtle pt-3">
        <button
          type="button"
          onClick={() => setInstallOpen((prev) => !prev)}
          aria-expanded={installOpen}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-1 text-left text-xs font-medium text-muted transition-colors active:text-primary"
        >
          <span className="flex items-center gap-2">
            <Smartphone size={15} className="shrink-0 text-accent" aria-hidden="true" />
            <span>Cómo instalar Kova como app</span>
          </span>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={`shrink-0 transition-transform duration-200 ${
              installOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {installOpen && (
          <div className="mt-2">
            <InstallStepsBlock />
          </div>
        )}
      </div>
    </section>
  );
}

interface InstallHintBannerProps {
  className?: string;
}

export function InstallHintBanner({ className = '' }: InstallHintBannerProps) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [dismissed, setDismissed] = useState(false);

  if (!isClient || dismissed) return null;

  const alreadyDismissed = (() => {
    try {
      return window.localStorage.getItem(INSTALL_HINT_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  })();

  if (alreadyDismissed || !isIosBrowser()) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(INSTALL_HINT_DISMISSED_KEY, '1');
    } catch {
      // Ignorar si localStorage no está disponible en modo privado
    }
  };

  return (
    <aside
      aria-label="Instalar Kova en pantalla de inicio"
      className={`flex items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 ${className}`}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-accent">
        <Share size={16} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-primary">Instala Kova en tu iPhone</p>
        <p className="mt-0.5 text-[11px] leading-snug text-muted">
          Pulsa <span className="font-medium text-primary">Compartir</span> →{' '}
          <span className="font-medium text-primary">Añadir a pantalla de inicio</span>.
        </p>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Descartar aviso de instalación"
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-muted active:bg-surface-hover active:text-primary"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </aside>
  );
}
