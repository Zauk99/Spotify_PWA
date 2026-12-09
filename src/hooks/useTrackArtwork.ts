'use client';

import { useEffect, useState } from 'react';
import { getTrackCover } from '@/lib/db';

const DEFAULT_AMBIENT = 'var(--bg-elevated)';

interface LoadedArtwork {
  trackId: string;
  coverUrl: string | null;
  ambientColor: string;
}

function clampChannel(value: number): number {
  return Math.max(40, Math.min(205, Math.round(value * 0.8)));
}

function extractAmbientColor(img: HTMLImageElement): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 8;
    const ctx = canvas.getContext('2d');
    if (!ctx) return DEFAULT_AMBIENT;

    ctx.drawImage(img, 0, 0, 8, 8);
    const { data } = ctx.getImageData(0, 0, 8, 8);
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    const pixels = data.length / 4;

    for (let i = 0; i < data.length; i += 4) {
      rSum += data[i];
      gSum += data[i + 1];
      bSum += data[i + 2];
    }

    if (pixels === 0) return DEFAULT_AMBIENT;
    return `rgb(${clampChannel(rSum / pixels)}, ${clampChannel(gSum / pixels)}, ${clampChannel(bSum / pixels)})`;
  } catch {
    return DEFAULT_AMBIENT;
  }
}

/**
 * Lee el coverBlob de IndexedDB bajo demanda, crea un ObjectURL local y extrae
 * el color dominante oscurecido para el degradado ambiental.
 * Revoca obligatoriamente el ObjectURL al cambiar de pista o desmontar.
 */
export function useTrackArtwork(
  trackId: string | null,
  revision = 0,
): {
  coverUrl: string | null;
  ambientColor: string;
} {
  const [loaded, setLoaded] = useState<LoadedArtwork | null>(null);

  useEffect(() => {
    if (!trackId) return;

    let cancelled = false;
    let objectUrl: string | null = null;

    getTrackCover(trackId)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setLoaded({ trackId, coverUrl: null, ambientColor: DEFAULT_AMBIENT });
          return;
        }

        objectUrl = URL.createObjectURL(blob);
        const currentUrl = objectUrl;
        const img = new Image();

        img.onload = () => {
          if (cancelled) {
            URL.revokeObjectURL(currentUrl);
            if (objectUrl === currentUrl) objectUrl = null;
            return;
          }
          const ambientColor = extractAmbientColor(img);
          setLoaded({ trackId, coverUrl: currentUrl, ambientColor });
        };

        img.onerror = () => {
          URL.revokeObjectURL(currentUrl);
          if (objectUrl === currentUrl) objectUrl = null;
          if (cancelled) return;
          setLoaded({ trackId, coverUrl: null, ambientColor: DEFAULT_AMBIENT });
        };

        img.src = currentUrl;
      })
      .catch(() => {
        /* sin carátula: usa valores por defecto */
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };
  }, [trackId, revision]);

  const isMatch = trackId !== null && loaded?.trackId === trackId;
  return {
    coverUrl: isMatch ? loaded.coverUrl : null,
    ambientColor: isMatch ? loaded.ambientColor : DEFAULT_AMBIENT,
  };
}
