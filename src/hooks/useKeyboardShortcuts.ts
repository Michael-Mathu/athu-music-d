import { useEffect, useRef } from 'react';
import { platform } from '../lib/platform';
import type { NavView } from '../types/library';

export interface ShortcutHandlers {
  playPause: () => void;
  next: () => void;
  previous: () => void;
  seekBy: (deltaMs: number) => void;
  volumeBy: (delta: number) => void;
  search: () => void;
  toggleLyrics: () => void;
  toggleQueue: () => void;
  fullscreenPlayer: () => void;
  lyricsEditor: () => void;
  navigate: (view: NavView) => void;
  back: () => void;
  forward: () => void;
}

const NAV_ORDER: NavView[] = ['home', 'songs', 'albums', 'artists', 'playlists', 'settings'];

function isTyping(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable;
}

/** Global keyboard shortcuts. Handlers are read from a ref, so callers can pass inline closures. */
export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const h = ref.current;
      const active = document.activeElement;
      const typing = isTyping(active);
      const mod = platform === 'mac' ? e.metaKey : e.ctrlKey;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      if (mod && !e.altKey) {
        if (key === 'k' || (key === 'f' && !e.shiftKey)) {
          e.preventDefault();
          h.search();
          return;
        }
        if (typing) return;
        if (key === 'l' && e.shiftKey) return void (e.preventDefault(), h.lyricsEditor());
        if (key === 'l') return void (e.preventDefault(), h.toggleLyrics());
        if (key === 'u') return void (e.preventDefault(), h.toggleQueue());
        if (key === 'f' && e.shiftKey) return void (e.preventDefault(), h.fullscreenPlayer());
        if (key === ',') return void (e.preventDefault(), h.navigate('settings'));
        if (key === 'ArrowRight') return void (e.preventDefault(), h.next());
        if (key === 'ArrowLeft') return void (e.preventDefault(), h.previous());
        if (key === 'ArrowUp') return void (e.preventDefault(), h.volumeBy(0.08));
        if (key === 'ArrowDown') return void (e.preventDefault(), h.volumeBy(-0.08));
        if (key === '[') return void (e.preventDefault(), h.back());
        if (key === ']') return void (e.preventDefault(), h.forward());
        const n = parseInt(key, 10);
        if (n >= 1 && n <= NAV_ORDER.length) {
          e.preventDefault();
          h.navigate(NAV_ORDER[n - 1]);
        }
        return;
      }

      if (e.altKey && !mod) {
        if (key === 'ArrowLeft') return void (e.preventDefault(), h.back());
        if (key === 'ArrowRight') return void (e.preventDefault(), h.forward());
        return;
      }

      if (typing) return;

      if (key === ' ') {
        // Let focused buttons, sliders and menus handle Space themselves
        const role = active?.getAttribute('role');
        if (active && (active.tagName === 'BUTTON' || role === 'slider' || role === 'radio' || role === 'switch' || role === 'menuitem')) return;
        e.preventDefault();
        h.playPause();
      } else if (key === 'ArrowRight' && !e.shiftKey) {
        if (active?.getAttribute('role') === 'slider' || active?.closest('[role="radiogroup"]')) return;
        e.preventDefault();
        h.seekBy(5000);
      } else if (key === 'ArrowLeft' && !e.shiftKey) {
        if (active?.getAttribute('role') === 'slider' || active?.closest('[role="radiogroup"]')) return;
        e.preventDefault();
        h.seekBy(-5000);
      } else if (key === 'n') {
        h.next();
      } else if (key === 'p') {
        h.previous();
      }
    };

    // Mouse back/forward buttons
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 3) {
        e.preventDefault();
        ref.current.back();
      } else if (e.button === 4) {
        e.preventDefault();
        ref.current.forward();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);
}
