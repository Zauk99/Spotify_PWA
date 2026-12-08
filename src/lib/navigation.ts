'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { encodeRouteKey } from '@/lib/metadataParser';

export type KovaRoute =
  | { view: 'home' }
  | { view: 'search' }
  | { view: 'library' }
  | { view: 'playlist'; playlistId: string }
  | { view: 'artist'; routeKey: string }
  | { view: 'album'; routeKey: string };

const ROUTE_CHANGE_EVENT = 'kova:routechange';

export function playlistHref(playlistId: string): string {
  return `/library?playlist=${encodeURIComponent(playlistId)}`;
}

export function artistHref(artistKey: string): string {
  return `/library?artist=${encodeRouteKey(artistKey)}`;
}

export function albumHref(albumKey: string): string {
  return `/library?album=${encodeRouteKey(albumKey)}`;
}

export function parseKovaRoute(pathname: string, search = ''): KovaRoute {
  const cleanPath =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;

  if (cleanPath === '/search') {
    return { view: 'search' };
  }

  if (cleanPath === '/library') {
    const params = new URLSearchParams(search);
    const playlistId = params.get('playlist');
    if (playlistId) {
      return { view: 'playlist', playlistId };
    }
    const artistKey = params.get('artist');
    if (artistKey) {
      return { view: 'artist', routeKey: encodeURIComponent(artistKey) };
    }
    const albumKey = params.get('album');
    if (albumKey) {
      return { view: 'album', routeKey: encodeURIComponent(albumKey) };
    }
    return { view: 'library' };
  }

  if (cleanPath.startsWith('/library/artist/')) {
    const routeKey = cleanPath.slice('/library/artist/'.length);
    return routeKey ? { view: 'artist', routeKey } : { view: 'library' };
  }

  if (cleanPath.startsWith('/library/album/')) {
    const routeKey = cleanPath.slice('/library/album/'.length);
    return routeKey ? { view: 'album', routeKey } : { view: 'library' };
  }

  if (cleanPath.startsWith('/library/')) {
    const rawId = cleanPath.slice('/library/'.length);
    if (!rawId) return { view: 'library' };
    try {
      return { view: 'playlist', playlistId: decodeURIComponent(rawId) };
    } catch {
      return { view: 'playlist', playlistId: rawId };
    }
  }

  return { view: 'home' };
}

/**
 * Navegación 100 % en cliente mediante History API sin peticiones RSC
 * ni recargas de página (`window.location`), preservando audio y Zustand offline.
 */
export function navigateTo(
  href: string,
  options?: { replace?: boolean },
): void {
  if (typeof window === 'undefined') return;

  const target = new URL(href, window.location.origin);
  const nextUrl = `${target.pathname}${target.search}${target.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (nextUrl === currentUrl) return;

  if (options?.replace) {
    window.history.replaceState(window.history.state, '', nextUrl);
  } else {
    window.history.pushState(window.history.state, '', nextUrl);
  }

  window.dispatchEvent(new Event(ROUTE_CHANGE_EVENT));
}

export function isLibrarySection(route: KovaRoute): boolean {
  return (
    route.view === 'library' ||
    route.view === 'playlist' ||
    route.view === 'artist' ||
    route.view === 'album'
  );
}

function subscribeToLocation(onStoreChange: () => void): () => void {
  window.addEventListener('popstate', onStoreChange);
  window.addEventListener(ROUTE_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener('popstate', onStoreChange);
    window.removeEventListener(ROUTE_CHANGE_EVENT, onStoreChange);
  };
}

function getLocationSnapshot(): string {
  return `${window.location.pathname}${window.location.search}`;
}

function serverHrefForView(view: 'home' | 'search' | 'library'): string {
  if (view === 'search') return '/search';
  if (view === 'library') return '/library';
  return '/';
}

export function useKovaRoute(
  initialView: 'home' | 'search' | 'library' = 'home',
): KovaRoute {
  const locationHref = useSyncExternalStore(
    subscribeToLocation,
    getLocationSnapshot,
    () => serverHrefForView(initialView),
  );

  return useMemo(() => {
    const qIndex = locationHref.indexOf('?');
    const pathname = qIndex >= 0 ? locationHref.slice(0, qIndex) : locationHref;
    const search = qIndex >= 0 ? locationHref.slice(qIndex) : '';
    return parseKovaRoute(pathname, search);
  }, [locationHref]);
}
