import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

const rootDir = import.meta.dirname;

function devCacheHeaders() {
  return {
    name: 'aeno-dev-cache-headers',
    configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: { setHeader: (k: string, v: unknown) => unknown }, next: () => void) => void) => void } }) {
      server.middlewares.use((req, res, next) => {
        const u = (req.url || '').split('?')[0];
        let desired = '';
        if (u.startsWith('/vendor/') || u.startsWith('/assets/')) {
          desired = 'public, max-age=604800, immutable';
        } else if (u.startsWith('/js/') || u === '/style.css' || u === '/planets.json') {
          desired = 'public, max-age=15';
        }
        if (desired) {
          const orig = res.setHeader.bind(res);
          res.setHeader = (k: string, v: unknown) => {
            if (k.toLowerCase() === 'cache-control') return orig(k, desired);
            return orig(k, v);
          };
          orig('Cache-Control', desired);
        }
        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), devCacheHeaders()],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
