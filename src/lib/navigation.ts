'use client';

import { useSyncExternalStore } from 'react';
import { encodeRouteKey } from '@/lib/metadataParser';

export type NavTab = 'home' | 'search' | 'library';

export type NavEntry =
  | { type: 'tab'; tab: NavTab }
  | { type: 'playlist'; playlistId: string }
  | { type: 'favorites' }
  | { type: 'artist'; routeKey: string }
  | { type: 'album'; routeKey: string };

const MAX_NAV_STACK = 20;

const SERVER_STACKS: Record<NavTab, readonly NavEntry[]> = {
  home: [{ type: 'tab', tab: 'home' }],
  search: [{ type: 'tab', tab: 'search' }],
  library: [{ type: 'tab', tab: 'library' }],
};

let initialized = false;
let navStack: readonly NavEntry[] = [{ type: 'tab', tab: 'home' }];
const listeners = new Set<() => void>();

export function playlistHref(playlistId: string): string {
  return `/library?playlist=${encodeURIComponent(playlistId)}`;
}

export function artistHref(artistKey: string): string {
  return `/library?artist=${encodeRouteKey(artistKey)}`;
}

export function albumHref(albumKey: string): string {
  return `/library?album=${encodeRouteKey(albumKey)}`;
}

export function favoritesHref(): string {
  return '/library?favorites=1';
}

export function navEntryToHref(entry: NavEntry): string {
  switch (entry.type) {
    case 'tab':
      if (entry.tab === 'search') return '/search';
      if (entry.tab === 'library') return '/library';
      return '/';
    case 'playlist':
      return playlistHref(entry.playlistId);
    case 'favorites':
      return favoritesHref();
    case 'artist':
      return `/library?artist=${entry.routeKey}`;
    case 'album':
      return `/library?album=${entry.routeKey}`;
  }
}

export function parseNavEntry(pathname: string, search = ''): NavEntry {
  const cleanPath =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;

  if (cleanPath === '/search') {
    return { type: 'tab', tab: 'search' };
  }

  if (cleanPath === '/library') {
    const params = new URLSearchParams(search);
    if (params.get('favorites') === '1') {
      return { type: 'favorites' };
    }
    const playlistId = params.get('playlist');
    if (playlistId) {
      return { type: 'playlist', playlistId };
    }
    const artistKey = params.get('artist');
    if (artistKey) {
      return { type: 'artist', routeKey: encodeURIComponent(artistKey) };
    }
    const albumKey = params.get('album');
    if (albumKey) {
      return { type: 'album', routeKey: encodeURIComponent(albumKey) };
    }
    return { type: 'tab', tab: 'library' };
  }

  if (cleanPath.startsWith('/library/artist/')) {
    const routeKey = cleanPath.slice('/library/artist/'.length);
    return routeKey ? { type: 'artist', routeKey } : { type: 'tab', tab: 'library' };
  }

  if (cleanPath.startsWith('/library/album/')) {
    const routeKey = cleanPath.slice('/library/album/'.length);
    return routeKey ? { type: 'album', routeKey } : { type: 'tab', tab: 'library' };
  }

  if (cleanPath.startsWith('/library/')) {
    const rawId = cleanPath.slice('/library/'.length);
    if (!rawId) return { type: 'tab', tab: 'library' };
    try {
      return { type: 'playlist', playlistId: decodeURIComponent(rawId) };
    } catch {
      return { type: 'playlist', playlistId: rawId };
    }
  }

  return { type: 'tab', tab: 'home' };
}

export function isSameNavEntry(a: NavEntry, b: NavEntry): boolean {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case 'tab':
      return b.type === 'tab' && a.tab === b.tab;
    case 'playlist':
      return b.type === 'playlist' && a.playlistId === b.playlistId;
    case 'favorites':
      return true;
    case 'artist':
      return b.type === 'artist' && a.routeKey === b.routeKey;
    case 'album':
      return b.type === 'album' && a.routeKey === b.routeKey;
  }
}

function ensureInitialized(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  const parsed = parseNavEntry(window.location.pathname, window.location.search);
  navStack = parsed.type === 'tab' ? [parsed] : [{ type: 'tab', tab: 'library' }, parsed];
}

function syncUrlQuietly(top: NavEntry): void {
  if (typeof window === 'undefined') return;
  try {
    const nextUrl = navEntryToHref(top);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  } catch {
    // Ignorar en entornos restringidos; la pila en memoria es la fuente de verdad.
  }
}

function setNavStack(next: readonly NavEntry[]): void {
  navStack = next;
  const top = next[next.length - 1];
  if (top) syncUrlQuietly(top);
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Apila un destino encima de la pila actual (LIFO, máx. 20 entradas).
 * Evita duplicados consecutivos y conserva siempre la raíz en el índice 0.
 */
export function pushNav(entry: NavEntry): void {
  ensureInitialized();
  const top = navStack[navStack.length - 1];
  if (top && isSameNavEntry(top, entry)) return;

  let next: NavEntry[] = [...navStack, entry];
  if (next.length > MAX_NAV_STACK) {
    next = [next[0], ...next.slice(next.length - (MAX_NAV_STACK - 1))];
  }
  setNavStack(next);
}

/** Retrocede un nivel en la pila; si solo queda la raíz, no hace nada. */
export function popNav(): void {
  ensureInitialized();
  if (navStack.length <= 1) return;
  setNavStack(navStack.slice(0, -1));
}

/** Reinicia la pila a la pestaña raíz indicada. */
export function switchTab(tab: NavTab): void {
  ensureInitialized();
  if (navStack.length === 1 && navStack[0].type === 'tab' && navStack[0].tab === tab) {
    return;
  }
  setNavStack([{ type: 'tab', tab }]);
}

/**
 * Elimina cualquier entrada de una playlist borrada de toda la pila,
 * evitando que pulsar Atrás regrese a una playlist inexistente.
 */
export function removePlaylistFromNav(playlistId: string): void {
  ensureInitialized();
  const filtered: NavEntry[] = [];
  for (const entry of navStack) {
    if (entry.type === 'playlist' && entry.playlistId === playlistId) {
      continue;
    }
    const prev = filtered[filtered.length - 1];
    if (prev && isSameNavEntry(prev, entry)) {
      continue;
    }
    filtered.push(entry);
  }
  if (filtered.length === navStack.length) return;
  setNavStack(filtered.length > 0 ? filtered : [{ type: 'tab', tab: 'home' }]);
}

/**
 * Navegación 100 % en memoria desde un href interno (usada por ClientLink).
 * Las rutas raíz cambian de pestaña; los detalles se apilan sobre el contexto actual.
 */
export function navigateTo(href: string): void {
  if (typeof window === 'undefined') return;
  const target = new URL(href, window.location.origin);
  const entry = parseNavEntry(target.pathname, target.search);
  if (entry.type === 'tab') {
    switchTab(entry.tab);
  } else {
    pushNav(entry);
  }
}

function subscribeNav(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function getNavStackSnapshot(): readonly NavEntry[] {
  ensureInitialized();
  return navStack;
}

export function useNavStack(initialTab: NavTab = 'home'): readonly NavEntry[] {
  return useSyncExternalStore(
    subscribeNav,
    getNavStackSnapshot,
    () => SERVER_STACKS[initialTab],
  );
}

export function useCurrentNav(initialTab: NavTab = 'home'): NavEntry {
  const stack = useNavStack(initialTab);
  return stack[stack.length - 1] ?? SERVER_STACKS[initialTab][0];
}

export function useRootTab(initialTab: NavTab = 'home'): NavTab {
  const stack = useNavStack(initialTab);
  const root = stack[0];
  return root && root.type === 'tab' ? root.tab : initialTab;
}
