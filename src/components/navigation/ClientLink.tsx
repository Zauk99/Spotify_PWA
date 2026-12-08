'use client';

import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { navigateTo } from '@/lib/navigation';

interface ClientLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  replace?: boolean;
}

function isModifiedClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  const target = event.currentTarget.getAttribute('target');
  return (
    (target !== null && target !== '_self') ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  );
}

/**
 * Enlace semántico 100 % cliente que evita los fetches RSC (`?_rsc=...`) de
 * `next/link` y previene recargas duras (`window.location`) en Modo Avión.
 */
export default function ClientLink({
  href,
  replace,
  onClick,
  children,
  ...rest
}: ClientLinkProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || isModifiedClick(event)) return;
    event.preventDefault();
    navigateTo(href, { replace });
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
