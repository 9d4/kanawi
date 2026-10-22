import { defineConfig, type Plugin } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { version } from './package.json';

/** Font families other than the default are cached when first used, not at install (they are most of the build's size). */
const LAZY_FONT_CHUNKS = [
  'gaegu',
  'gothic-a1',
  'hi-melody',
  'klee-one',
  'nanum-pen-script',
  'noto-serif-jp',
  'noto-serif-kr',
  'yomogi',
  'zen-maru-gothic',
];

const utf8 = new TextEncoder();

/** Writes offline-fonts.json: every font file in the build, so settings can save them all for offline use. */
function offlineFontList(): Plugin {
  return {
    name: 'kanawi-offline-fonts',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => /^assets\/.+\.(woff2|css)$/.test(f) && !/^assets\/index-/.test(f));
      const bytes = files.reduce((sum, f) => {
        const out = bundle[f];
        if (out?.type === 'asset') return sum + (typeof out.source === 'string' ? utf8.encode(out.source).length : out.source.byteLength);
        return sum + (out?.type === 'chunk' ? utf8.encode(out.code).length : 0);
      }, 0);
      this.emitFile({ type: 'asset', fileName: 'offline-fonts.json', source: JSON.stringify({ files, bytes }) });
    },
  };
}

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: 'es2022', sourcemap: false },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  plugins: [
    offlineFontList(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: './',
        name: 'kanawi',
        short_name: 'kanawi',
        description: 'Typing trainer for reading hiragana, katakana and hangul',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#1c1f2a',
        theme_color: '#1c1f2a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The app, every sentence set and the default (Noto Sans) font work offline from the first visit.
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}', 'assets/noto-sans-*.woff2'],
        globIgnores: ['og.png', `assets/{${LAZY_FONT_CHUNKS.join(',')}}-*.css`],
        navigateFallbackDenylist: [/\.(?:txt|xml|json|png)$/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/assets\/.+\.(?:woff2|css)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'kanawi-fonts' },
          },
        ],
      },
    }),
  ],
});
