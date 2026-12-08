'use client';

import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

export function SearchSection({
  title,
  count,
  onSeeAll,
  children,
}: {
  title: string;
  count: number;
  onSeeAll?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="pb-2">
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <h2 className="text-sm font-semibold text-primary">
          {title} <span className="text-xs font-normal tabular-nums text-muted">{count}</span>
        </h2>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="flex min-h-[44px] items-center px-1 text-xs font-medium text-accent active:opacity-70"
          >
            Ver todo
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** Fila de artista / álbum / playlist; abre la vista en cliente (100 % offline). */
export function SearchEntityRow({
  icon,
  title,
  subtitle,
  onOpen,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2 text-left active:bg-surface-hover"
    >
      <span
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface text-muted"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-primary">{title}</span>
        <span className="block truncate text-xs tabular-nums text-muted">{subtitle}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
    </button>
  );
}
