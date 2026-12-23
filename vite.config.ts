import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** The game is served from a sub-path of a shared GitHub Pages address (docs/PLAN.md §6.3). */
export const BASE = '/calcu-sketch/';

const BUILT = new Date().toISOString();

function commit(): string {
  try {
    return (process.env.GITHUB_SHA ?? execSync('git rev-parse HEAD').toString()).trim();
  } catch {
    return '';
  }
}

const COMMIT = commit();
const VERSION = `${BUILT.slice(0, 16).replace('T', ' ')} UTC${COMMIT ? `, ${COMMIT.slice(0, 7)}` : ''}`;

/**
 * Writes version.json beside the game: which commit is live, and when it was built. It is fetched fresh,
 * never from the offline copy, because its whole point is to say what the server has right now.
 */
function versionFile(): Plugin {
  return {
    name: 'calcu-sketch-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: `${JSON.stringify({ version: VERSION, commit: COMMIT, built: BUILT })}\n`,
      });
    },
  };
}

export default defineConfig({
  base: BASE,
  define: { __APP_VERSION__: JSON.stringify(VERSION) },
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
    versionFile(),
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
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,wav,json}'],
        // the launch pictures are fetched by the iPad when the game is put on the Home Screen, never by the game
        globIgnores: ['version.json', 'launch/**'],
        cleanupOutdatedCaches: true,
        navigateFallback: `${BASE}index.html`,
      },
      devOptions: { enabled: false },
    }),
  ],
});
