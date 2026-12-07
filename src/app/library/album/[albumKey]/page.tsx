import { Suspense } from 'react';
import CollectionDetailView from '@/components/library/CollectionDetailView';

async function AlbumDetailContent({
  params,
}: {
  params: Promise<{ albumKey: string }>;
}) {
  const { albumKey } = await params;
  return <CollectionDetailView kind="album" routeKey={albumKey} />;
}

export default function AlbumDetailPage({
  params,
}: {
  params: Promise<{ albumKey: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-6 pt-[calc(1.5rem+env(safe-area-inset-top))] text-sm text-muted">
          Cargando álbum…
        </div>
      }
    >
      <AlbumDetailContent params={params} />
    </Suspense>
  );
}
