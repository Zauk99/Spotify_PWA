'use client';

interface StatusToastProps {
  message: string | null;
  onDismiss?: () => void;
}

/** Notificación ligera inferior acelerada por GPU (opacity + translate3d). */
export default function StatusToast({ message, onDismiss }: StatusToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 z-[45] flex justify-center transition-[opacity,transform] duration-200"
      style={{
        bottom: 'calc(9rem - var(--vp-short))',
        opacity: message ? 1 : 0,
        transform: message ? 'translate3d(0, 0, 0)' : 'translate3d(0, 8px, 0)',
      }}
    >
      {message &&
        (onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar aviso"
            className="pointer-events-auto max-w-full truncate rounded-xl border border-border-subtle bg-elevated px-4 py-2 text-xs font-medium tabular-nums text-primary transition-transform active:scale-95"
          >
            {message}
          </button>
        ) : (
          <span className="max-w-full truncate rounded-xl border border-border-subtle bg-elevated px-4 py-2 text-xs font-medium tabular-nums text-primary">
            {message}
          </span>
        ))}
    </div>
  );
}
