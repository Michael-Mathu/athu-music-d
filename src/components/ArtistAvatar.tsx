import { memo, useState, type CSSProperties } from 'react';
import { useArtistMetadata } from '../lib/metadataWaterfall';
import { seededGradient } from '../lib/color';
import { initials } from '../lib/format';

interface ArtistAvatarProps {
  name: string;
  size?: number | string;
  className?: string;
  /** Skip the network lookup and render initials only. */
  offline?: boolean;
  fontSize?: number;
}

export const ArtistAvatar = memo(function ArtistAvatar({ name, size, className, offline, fontSize }: ArtistAvatarProps) {
  const { data } = useArtistMetadata(offline ? null : name);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [a, b] = seededGradient(name);
  const img = data?.image_url ?? null;

  const style: CSSProperties = { background: `linear-gradient(145deg, ${a}, ${b})` };
  if (size !== undefined) {
    style.width = size;
    style.height = size;
  }
  const fs = fontSize ?? (typeof size === 'number' ? Math.round(size * 0.36) : undefined);
  if (fs) style.fontSize = fs;

  return (
    <div className={`avatar ${loaded && loaded === img ? 'is-loaded' : ''} ${className ?? ''}`} style={style}>
      <span aria-hidden>{initials(name)}</span>
      {img && <img src={img} alt="" loading="lazy" decoding="async" draggable={false} onLoad={() => setLoaded(img)} />}
    </div>
  );
});
