import { useMemo } from 'react';
import { ambientFromPalette, type ArtPalette } from '../../lib/color';
import type { ResolvedMode } from '../../lib/preferences';

/** Full-window color field derived from the current artwork. */
export function AmbientBackground({
  palette,
  mode,
  enabled,
}: {
  palette: ArtPalette | null;
  mode: ResolvedMode;
  enabled: boolean;
}) {
  const colors = useMemo(() => (palette ? ambientFromPalette(palette, mode) : null), [palette, mode]);

  const style = colors
    ? ({ '--art-1': colors[0], '--art-2': colors[1], '--art-3': colors[2] } as React.CSSProperties)
    : ({
        '--art-1': `color-mix(in srgb, var(--accent) ${mode === 'dark' ? 28 : 30}%, ${mode === 'dark' ? '#000' : '#fff'})`,
        '--art-2': mode === 'dark' ? '#1d2440' : '#dfe6f5',
        '--art-3': `color-mix(in srgb, var(--accent) ${mode === 'dark' ? 18 : 20}%, ${mode === 'dark' ? '#000' : '#fff'})`,
      } as React.CSSProperties);

  return (
    <div className={`ambient ${enabled ? '' : 'is-off'}`} style={style} aria-hidden>
      <div className="ambient-mesh" />
      <div className="ambient-grain" />
    </div>
  );
}
