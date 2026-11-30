import { memo, useEffect, useState, type CSSProperties } from 'react';
import { Icon, type IconName } from './Icon';
import { seededGradient } from '../lib/color';

interface ArtworkProps {
  src?: string | null;
  /** Used to seed a pleasant gradient when there is no artwork. */
  seed?: string;
  size?: number | string;
  radius?: number;
  className?: string;
  shadow?: 'sm' | 'lg' | false;
  icon?: IconName;
  alt?: string;
  style?: CSSProperties;
}

export const Artwork = memo(function Artwork({
  src,
  seed,
  size,
  radius,
  className,
  shadow = false,
  icon = 'note',
  alt = '',
  style,
}: ArtworkProps) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImage = !!src && !failed;
  const isLoaded = showImage && loadedSrc === src;
  const gradient = !showImage && seed ? seededGradient(seed) : null;

  const s: CSSProperties = { ...style };
  if (size !== undefined) {
    s.width = size;
    s.height = size;
  }
  if (radius !== undefined) (s as Record<string, unknown>)['--art-r'] = `${radius}px`;
  if (gradient) s.background = `linear-gradient(145deg, ${gradient[0]}, ${gradient[1]})`;

  const glyphSize = typeof size === 'number' ? Math.max(14, Math.round(size * 0.36)) : 40;

  return (
    <div
      className={[
        'art',
        isLoaded ? 'is-loaded' : '',
        shadow === 'lg' ? 'has-shadow' : shadow === 'sm' ? 'has-shadow-sm' : '',
        className ?? '',
      ].join(' ')}
      style={s}
    >
      {!isLoaded && (
        <div className="art-placeholder" style={gradient ? { color: 'rgba(255,255,255,0.7)' } : undefined}>
          <Icon name={icon} size={glyphSize} strokeWidth={1.5} />
        </div>
      )}
      {showImage && (
        <img
          src={src}
          alt={alt}
          decoding="async"
          loading="lazy"
          draggable={false}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
});
