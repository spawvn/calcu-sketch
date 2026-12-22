import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** The game is served from a sub-path of a shared GitHub Pages address (docs/PLAN.md §6.3). */
export const BASE = '/calcu-sketch/';

function version(): string {
  const date = new Date().toISOString().slice(0, 16).replace('T', ' ');
  try {
    const sha = (process.env.GITHUB_SHA ?? execSync('git rev-parse HEAD').toString()).trim().slice(0, 7);
    return `${date} UTC, ${sha}`;
  } catch {
    return date;
  }
}

export default defineConfig({
  base: BASE,
  define: { __APP_VERSION__: JSON.stringify(version()) },
  oxc: {
    jsx: { runtime: 'automatic', importSource: 'preact' },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  plugins: [
    VitePWA({
      // The new version is fetched in the background and applied on the next start,
      // never in the middle of a page (docs/PLAN.md §6.4, rule 8).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        id: BASE,
        name: 'Calcu-Sketch',
        short_name: 'Calcu-Sketch',
        description: 'Draw a hero, bring the colour back, and learn to multiply and divide on the way.',
        lang: 'nl',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        background_color: '#2f4b57',
        theme_color: '#2f4b57',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wav,json}'],
        cleanupOutdatedCaches: true,
        navigateFallback: `${BASE}index.html`,
      },
      devOptions: { enabled: false },
    }),
  ],
});
