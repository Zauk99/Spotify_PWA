'use client';

import type { ButtonHTMLAttributes } from 'react';

interface DragHandleProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

/**
 * Tirador táctil Hi-Fi de 3 barras (área mínima 44x44px).
 * Usa `touch-action: none` y `select-none` para no activar scroll ni Swipe to Queue.
 */
export default function DragHandle({ label, className = '', ...rest }: DragHandleProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`flex min-h-[44px] min-w-[44px] shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-xl text-[var(--text-secondary)] active:cursor-grabbing active:text-[var(--accent)] ${className}`}
      {...rest}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M3 5.5H15M3 9H15M3 12.5H15"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
