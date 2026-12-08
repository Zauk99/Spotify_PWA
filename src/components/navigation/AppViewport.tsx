'use client';

import CollectionDetailView from '@/components/library/CollectionDetailView';
import HomeView from '@/components/library/HomeView';
import LibraryView from '@/components/library/LibraryView';
import PlaylistDetailView from '@/components/library/PlaylistDetailView';
import SearchView from '@/components/library/SearchView';
import { useKovaRoute } from '@/lib/navigation';

interface AppViewportProps {
  initialView: 'home' | 'search' | 'library';
}

export default function AppViewport({ initialView }: AppViewportProps) {
  const route = useKovaRoute(initialView);

  switch (route.view) {
    case 'search':
      return <SearchView />;
    case 'library':
      return <LibraryView />;
    case 'playlist':
      return <PlaylistDetailView key={route.playlistId} playlistId={route.playlistId} />;
    case 'artist':
      return (
        <CollectionDetailView
          key={`artist:${route.routeKey}`}
          kind="artist"
          routeKey={route.routeKey}
        />
      );
    case 'album':
      return (
        <CollectionDetailView
          key={`album:${route.routeKey}`}
          kind="album"
          routeKey={route.routeKey}
        />
      );
    case 'home':
    default:
      return <HomeView />;
  }
}
