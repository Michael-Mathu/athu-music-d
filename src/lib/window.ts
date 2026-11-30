import { isTauri } from './platform';

/* Thin, failure-tolerant wrappers around the Tauri window API. Every call is a
   no-op in the browser preview so components never need to guard themselves. */

async function current() {
  if (!isTauri) return null;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

export const appWindow = {
  async minimize() {
    try {
      await (await current())?.minimize();
    } catch (e) {
      console.warn('minimize failed', e);
    }
  },
  async toggleMaximize() {
    try {
      await (await current())?.toggleMaximize();
    } catch (e) {
      console.warn('toggleMaximize failed', e);
    }
  },
  async close() {
    try {
      await (await current())?.close();
    } catch (e) {
      console.warn('close failed', e);
    }
  },
  async setTitle(title: string) {
    document.title = title;
    try {
      await (await current())?.setTitle(title);
    } catch {
      /* permission or platform not available */
    }
  },
  async isMaximized(): Promise<boolean> {
    try {
      return (await (await current())?.isMaximized()) ?? false;
    } catch {
      return false;
    }
  },
  async setFullscreen(value: boolean) {
    try {
      const w = await current();
      if (w) await w.setFullscreen(value);
      else if (value) await document.documentElement.requestFullscreen?.();
      else if (document.fullscreenElement) await document.exitFullscreen?.();
    } catch (e) {
      console.warn('setFullscreen failed', e);
    }
  },
  async isFullscreen(): Promise<boolean> {
    try {
      const w = await current();
      if (w) return await w.isFullscreen();
      return !!document.fullscreenElement;
    } catch {
      return false;
    }
  },
  async onResized(cb: () => void): Promise<() => void> {
    try {
      const w = await current();
      if (!w) return () => {};
      return await w.onResized(cb);
    } catch {
      return () => {};
    }
  },
};
