import { Suspense } from 'react';
import PlaylistDetailView from '@/components/library/PlaylistDetailView';

async function PlaylistDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PlaylistDetailView playlistId={id} />;
}

export default function PlaylistDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted">Cargando playlist…</div>}>
      <PlaylistDetailContent params={params} />
    </Suspense>
  );
}
