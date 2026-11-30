import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { platform } from './platform';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedMode = 'light' | 'dark';

export interface AccentPreset {
  id: string;
  label: string;
  hex: string;
}

/** Fallback accents (used when Adaptive Color is off or the artwork is gray). */
export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'green', label: 'Athu Green', hex: '#30D158' },
  { id: 'mint', label: 'Mint', hex: '#00C7BE' },
  { id: 'blue', label: 'Blue', hex: '#0A84FF' },
  { id: 'indigo', label: 'Indigo', hex: '#5E5CE6' },
  { id: 'purple', label: 'Purple', hex: '#BF5AF2' },
  { id: 'pink', label: 'Pink', hex: '#FF375F' },
  { id: 'red', label: 'Red', hex: '#FF453A' },
  { id: 'orange', label: 'Orange', hex: '#FF9F0A' },
  { id: 'graphite', label: 'Graphite', hex: '#8E8E93' },
];

export interface Preferences {
  theme: ThemePreference;
  accent: string;
  adaptiveAccent: boolean;
  ambient: boolean;
  reduceTransparency: boolean;
  musicFolder: string | null;
  /** Look up lyrics online (LRCLIB) when none are found locally. */
  lyricsOnline: boolean;
  /** Also write lyrics found online next to the song as .lrc files. */
  lyricsSaveFiles: boolean;
  lyricsSize: LyricsSize;
  sidebarCollapsed: boolean;
}

export type LyricsSize = 'small' | 'medium' | 'large';

const DEFAULTS: Preferences = {
  theme: 'dark',
  accent: ACCENT_PRESETS[0].hex,
  adaptiveAccent: true,
  ambient: true,
  reduceTransparency: false,
  musicFolder: null,
  lyricsOnline: true,
  lyricsSaveFiles: false,
  lyricsSize: 'medium',
  sidebarCollapsed: false,
};

const STORAGE_KEY = 'athu-prefs-v2';

function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Preferences>) };
    // Migrate from the 1.x keys
    const legacyTheme = localStorage.getItem('adw-theme') as ThemePreference | null;
    const legacyAccent = localStorage.getItem('adw-accent');
    return {
      ...DEFAULTS,
      ...(legacyTheme && ['light', 'dark', 'system'].includes(legacyTheme) ? { theme: legacyTheme } : {}),
      ...(legacyAccent ? { accent: legacyAccent } : {}),
    };
  } catch {
    return DEFAULTS;
  }
}

interface PreferencesContextValue {
  prefs: Preferences;
  setPref: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  resolvedMode: ResolvedMode;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const systemDark = () => {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return true;
  }
};

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(loadPreferences);
  const [osDark, setOsDark] = useState<boolean>(systemDark);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setOsDark(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedMode: ResolvedMode = prefs.theme === 'system' ? (osDark ? 'dark' : 'light') : prefs.theme;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* no-op */
    }
  }, [prefs]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedMode);
    root.setAttribute('data-platform', platform);
    root.setAttribute('data-transparency', prefs.reduceTransparency ? 'reduced' : 'full');
  }, [resolvedMode, prefs.reduceTransparency]);

  const setPref = useCallback(<K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    setPrefs((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
  }, []);

  const value = useMemo(() => ({ prefs, setPref, resolvedMode }), [prefs, setPref, resolvedMode]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider');
  return ctx;
}
