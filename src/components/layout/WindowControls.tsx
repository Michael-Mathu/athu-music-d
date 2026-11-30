import { useEffect, useState } from 'react';
import { Icon } from '../Icon';
import { appWindow } from '../../lib/window';
import { platform } from '../../lib/platform';

/** Caption buttons for frameless windows on Windows (Fluent) and Linux (GNOME-style).
 *  macOS uses the native traffic lights via an overlay title bar. */
export function WindowControls() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (platform === 'mac') return;
    let unlisten: (() => void) | null = null;
    let alive = true;
    void appWindow.isMaximized().then((m) => alive && setMaximized(m));
    void appWindow
      .onResized(() => {
        void appWindow.isMaximized().then((m) => alive && setMaximized(m));
      })
      .then((fn) => {
        if (alive) unlisten = fn;
        else fn();
      });
    return () => {
      alive = false;
      unlisten?.();
    };
  }, []);

  if (platform === 'mac') return null;

  const gnome = platform === 'linux';
  return (
    <div className={`caption ${gnome ? 'is-gnome' : ''}`} role="group" aria-label="Window controls">
      <button type="button" aria-label="Minimize" onClick={() => void appWindow.minimize()}>
        <Icon name="minimize" size={gnome ? 14 : 16} strokeWidth={gnome ? 2 : 1.3} />
      </button>
      <button type="button" aria-label={maximized ? 'Restore' : 'Maximize'} onClick={() => void appWindow.toggleMaximize()}>
        {maximized ? (
          <svg width={gnome ? 12 : 14} height={gnome ? 12 : 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={gnome ? 2.2 : 1.6} aria-hidden>
            <rect x="4" y="8" width="12" height="12" rx="1.6" />
            <path d="M8 8V5.6A1.6 1.6 0 0 1 9.6 4h8.8A1.6 1.6 0 0 1 20 5.6v8.8a1.6 1.6 0 0 1-1.6 1.6H16" />
          </svg>
        ) : (
          <Icon name="maximize" size={gnome ? 12 : 14} strokeWidth={gnome ? 2.2 : 1.4} />
        )}
      </button>
      <button type="button" className="is-close" aria-label="Close" onClick={() => void appWindow.close()}>
        <Icon name="closeThin" size={gnome ? 14 : 16} strokeWidth={gnome ? 2.2 : 1.3} />
      </button>
    </div>
  );
}
