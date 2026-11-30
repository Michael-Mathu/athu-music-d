import { useEffect, useState } from 'react';
import { extractPalette, type ArtPalette } from '../lib/color';

/** Extracts (and caches) a color palette from an artwork URL. */
export function useArtworkPalette(src: string | null | undefined): ArtPalette | null {
  const [palette, setPalette] = useState<ArtPalette | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!src) {
      setPalette(null);
      return;
    }
    void extractPalette(src).then((p) => {
      if (!cancelled) setPalette(p);
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  return palette;
}
