/** Offline support: registers the service worker, offers updates, and saves every font for offline use. */
import { registerSW } from 'virtual:pwa-register';
import { h } from './ui/dom';

/** Whether this build can work offline: the service worker only exists in production builds. */
export const offlineSupported: boolean = import.meta.env.PROD && 'serviceWorker' in navigator;

/** Resolves once the app is cached and works without a connection. */
export const offlineReady: Promise<boolean> = new Promise((resolve) => {
  if (!offlineSupported) return resolve(false);
  void navigator.serviceWorker.ready.then(
    () => resolve(true),
    () => resolve(false),
  );
});

/** Registers the service worker. A new version waits behind a toast, so a reload never cuts a test short. */
export function registerOffline(): void {
  if (!offlineSupported) return;
  const update = registerSW({
    onNeedRefresh() {
      const toast = h(
        'div',
        { class: 'toast', role: 'status' },
        h('span', {}, 'A new version is ready.'),
        h('button', { type: 'button', class: 'btn primary', onClick: () => void update(true) }, 'reload'),
        h('button', { type: 'button', class: 'btn', onClick: () => toast.remove() }, 'later'),
      );
      document.body.append(toast);
    },
  });
}

export interface FontDownload {
  total: number;
  /** Size of the files that are not saved yet, in bytes. */
  bytes: number;
  run(onProgress: (done: number) => void): Promise<{ failed: number }>;
}

const CONCURRENCY = 6;

/** Lists the font files in this build; the service worker caches each one as it is fetched. */
export async function planFontDownload(): Promise<FontDownload> {
  const base = new URL(import.meta.env.BASE_URL, location.href);
  const res = await fetch(new URL('offline-fonts.json', base), { cache: 'no-cache' });
  if (!res.ok) throw new Error('font list unavailable');
  const { files, bytes } = (await res.json()) as { files: string[]; bytes: number };
  const missing: string[] = [];
  for (const f of files) if (!(await caches.match(new URL(f, base)))) missing.push(f);
  const share = files.length ? missing.length / files.length : 0;

  return {
    total: missing.length,
    bytes: Math.round(bytes * share),
    async run(onProgress) {
      void navigator.storage?.persist?.();
      let next = 0;
      let done = 0;
      let failed = 0;
      const worker = async (): Promise<void> => {
        while (next < missing.length) {
          const url = new URL(missing[next++] as string, base);
          try {
            if (!(await fetch(url)).ok) failed++;
          } catch {
            failed++;
          }
          onProgress(++done);
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker));
      return { failed };
    },
  };
}
