"use client";

import { useEffect, useState } from "react";
import { Music2 } from "lucide-react";
import { getTrackCover } from "@/lib/db";

interface TrackCoverProps {
  trackId: string;
  className?: string;
}

/**
 * Miniatura de carátula. El Blob se lee de IndexedDB bajo demanda y su
 * ObjectURL vive solo en estado local del componente (nunca en Zustand);
 * se revoca al cambiar de pista o desmontar.
 */
export default function TrackCover({ trackId, className = "" }: TrackCoverProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    getTrackCover(trackId)
      .then((blob) => {
        if (cancelled || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        /* sin carátula: se muestra el placeholder */
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl(null);
    };
  }, [trackId]);

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-elevated ${className}`}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          loading="lazy"
          onError={() => setUrl(null)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Music2 size={20} className="text-muted" aria-hidden="true" />
      )}
    </div>
  );
}
