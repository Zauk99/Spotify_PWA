import { Suspense } from 'react';
import CollectionDetailView from '@/components/library/CollectionDetailView';

async function ArtistDetailContent({
  params,
}: {
  params: Promise<{ artistKey: string }>;
}) {
  const { artistKey } = await params;
  return <CollectionDetailView kind="artist" routeKey={artistKey} />;
}

export default function ArtistDetailPage({
  params,
}: {
  params: Promise<{ artistKey: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-6 pt-[calc(1.5rem+env(safe-area-inset-top))] text-sm text-muted">
          Cargando artista…
        </div>
      }
    >
      <ArtistDetailContent params={params} />
    </Suspense>
  );
}
