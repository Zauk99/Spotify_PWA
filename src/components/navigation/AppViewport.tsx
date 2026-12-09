'use client';

import CollectionDetailView from '@/components/library/CollectionDetailView';
import HomeView from '@/components/library/HomeView';
import LibraryView from '@/components/library/LibraryView';
import PlaylistDetailView from '@/components/library/PlaylistDetailView';
import SearchView from '@/components/library/SearchView';
import { useCurrentNav, type NavTab } from '@/lib/navigation';

interface AppViewportProps {
  initialView: NavTab;
}

export default function AppViewport({ initialView }: AppViewportProps) {
  const current = useCurrentNav(initialView);

  switch (current.type) {
    case 'tab':
      if (current.tab === 'search') return <SearchView />;
      if (current.tab === 'library') return <LibraryView />;
      return <HomeView />;
    case 'playlist':
      return <PlaylistDetailView key={current.playlistId} playlistId={current.playlistId} />;
    case 'favorites':
      return <CollectionDetailView key="favorites" kind="favorites" routeKey="favorites" />;
    case 'artist':
      return (
        <CollectionDetailView
          key={`artist:${current.routeKey}`}
          kind="artist"
          routeKey={current.routeKey}
        />
      );
    case 'album':
      return (
        <CollectionDetailView
          key={`album:${current.routeKey}`}
          kind="album"
          routeKey={current.routeKey}
        />
      );
  }
}
