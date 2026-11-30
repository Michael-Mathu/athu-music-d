export type Platform = 'mac' | 'windows' | 'linux';

/** True when running inside the Tauri webview (vs. a plain browser preview). */
export const isTauri: boolean =
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in (window as unknown as Record<string, unknown>);

function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'windows';
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const ua = `${nav.userAgentData?.platform ?? ''} ${nav.platform ?? ''} ${nav.userAgent ?? ''}`.toLowerCase();
  if (ua.includes('mac')) return 'mac';
  if (ua.includes('win')) return 'windows';
  return 'linux';
}

export const platform: Platform = detectPlatform();

/** Modifier key label for shortcut hints. */
export const modKey = platform === 'mac' ? '⌘' : 'Ctrl';
export const altKey = platform === 'mac' ? '⌥' : 'Alt';
export const shiftKey = platform === 'mac' ? '⇧' : 'Shift';

export const appVersion: string = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.0.0';
