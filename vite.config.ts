import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {rolldown} from 'rolldown';
import {defineConfig, type Plugin} from 'vite';

const rootDir = import.meta.dirname;
const VIRTUAL_ENTRY = '\0aeno-preview-entry';
const BUNDLE_PATH = '/__preview_bundle.js';

function devCacheHeaders(): Plugin {
  return {
    name: 'aeno-dev-cache-headers',
    configureServer(server) {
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
          res.setHeader = ((k: string, v: number | string | readonly string[]) => {
            if (k.toLowerCase() === 'cache-control') return orig(k, desired);
            return orig(k, v);
          }) as typeof res.setHeader;
          orig('Cache-Control', desired);
        }
        next();
      });
    },
  };
}

function getPreviewSig(): string {
  let maxMtime = 0;
  let count = 0;
  const walk = (dir: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, {withFileTypes: true});
    } catch {
      return;
    }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full);
      } else if (ent.isFile() && ent.name.endsWith('.js')) {
        try {
          const st = fs.statSync(full);
          if (st.mtimeMs > maxMtime) maxMtime = st.mtimeMs;
          count++;
        } catch {
          // ignore transient file errors
        }
      }
    }
  };
  walk(path.join(rootDir, 'js'));
  try {
    const vrmSt = fs.statSync(path.join(rootDir, 'vendor/three-vrm.module.min.js'));
    if (vrmSt.mtimeMs > maxMtime) maxMtime = vrmSt.mtimeMs;
  } catch {
    // ignore if missing
  }
  return `${Math.floor(maxMtime).toString(36)}-${count}`;
}

interface CachedBundle {
  sig: string;
  raw: Buffer;
  gz: Buffer;
  etag: string;
}

function previewBundlePlugin(): Plugin {
  let cache: CachedBundle | null = null;
  let inflight: Promise<CachedBundle> | null = null;
  let inflightSig = '';

  const buildBundle = async (sig: string): Promise<CachedBundle> => {
    const threeFile = path.resolve(rootDir, 'vendor/three.module.min.js');
    const vrmFile = path.resolve(rootDir, 'vendor/three-vrm.module.min.js');
    const addonsDir = path.resolve(rootDir, 'vendor/addons');
    const entryCode = [
      "import './js/main.js';",
      "import './js/core34.js';",
      "import './js/defense/live94.js';",
    ].join('\n');

    const bundle = await rolldown({
      input: VIRTUAL_ENTRY,
      onwarn: () => {},
      plugins: [
        {
          name: 'aeno-preview-resolve',
          resolveId(id, importer) {
            if (id === VIRTUAL_ENTRY) return VIRTUAL_ENTRY;
            if (/^https?:\/\//i.test(id)) return {id, external: true};
            const clean = id.split('?')[0];
            if (clean === 'three') return threeFile;
            if (clean.startsWith('three/addons/')) {
              return path.resolve(addonsDir, clean.slice('three/addons/'.length));
            }
            if (clean === '@pixiv/three-vrm') return vrmFile;
            if (importer === VIRTUAL_ENTRY && clean.startsWith('./')) {
              return path.resolve(rootDir, clean.slice(2));
            }
            return null;
          },
          load(id) {
            if (id === VIRTUAL_ENTRY) return entryCode;
            const norm = id.replace(/\\/g, '/');
            if (norm.endsWith('/js/player3d.js')) {
              const src = fs.readFileSync(id, 'utf8');
              const patched = src.replace(
                /async function importVrmLib\(\)\s*\{[\s\S]*?\n\}/,
                'async function importVrmLib() { return await import("@pixiv/three-vrm"); }',
              );
              if (patched !== src) return patched;
            }
            return null;
          },
        },
      ],
    });

    try {
      const {output} = await bundle.generate({
        format: 'es',
        codeSplitting: false,
      });
      const raw = Buffer.from(output[0].code, 'utf8');
      const gz = zlib.gzipSync(raw, {level: 6});
      const hash = crypto.createHash('sha1').update(raw).digest('hex').slice(0, 12);
      const next: CachedBundle = {sig, raw, gz, etag: `"${hash}"`};
      cache = next;
      return next;
    } finally {
      await bundle.close();
    }
  };

  const ensureBundle = async (): Promise<CachedBundle> => {
    const sig = getPreviewSig();
    if (cache && cache.sig === sig) return cache;
    if (inflight && inflightSig === sig) return inflight;
    inflightSig = sig;
    inflight = buildBundle(sig).finally(() => {
      if (inflightSig === sig) inflight = null;
    });
    return inflight;
  };

  return {
    name: 'aeno-preview-bundle',
    configureServer(server) {
      // Pre-warm cache on dev server boot so the first mobile preview hit is instant.
      void ensureBundle().catch((err) => {
        console.error('[aeno-preview-bundle] pre-warm failed:', err);
      });

      server.middlewares.use((req, res, next) => {
        const u = (req.url || '').split('?')[0];
        if (u !== BUNDLE_PATH || (req.method !== 'GET' && req.method !== 'HEAD')) {
          next();
          return;
        }
        ensureBundle()
          .then((b) => {
            res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
            res.setHeader('Cache-Control', 'public, max-age=300');
            res.setHeader('Vary', 'Accept-Encoding');
            res.setHeader('ETag', b.etag);
            if (req.headers['if-none-match'] === b.etag) {
              res.statusCode = 304;
              res.end();
              return;
            }
            const ae = String(req.headers['accept-encoding'] || '');
            const useGz = /\bgzip\b/i.test(ae);
            const body = useGz ? b.gz : b.raw;
            if (useGz) res.setHeader('Content-Encoding', 'gzip');
            res.setHeader('Content-Length', String(body.length));
            res.statusCode = 200;
            res.end(req.method === 'HEAD' ? undefined : body);
          })
          .catch((err) => {
            console.error('[aeno-preview-bundle] serve failed:', err);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('preview bundle build failed');
          });
      });
    },
    transformIndexHtml(html, ctx) {
      // Dev preview only: never alter production vite build (GitHub Pages stays static).
      if (!ctx.server) return html;
      const sig = getPreviewSig();
      const pattern =
        /<script type="module" src="\.\/js\/main\.js(?:\?[^"]*)?"><\/script>\s*<script type="module" src="\.\/js\/core34\.js(?:\?[^"]*)?"><\/script>\s*<script type="module" src="\.\/js\/defense\/live94\.js(?:\?[^"]*)?"><\/script>/;
      if (!pattern.test(html)) return html;
      return html.replace(
        pattern,
        `<script type="module" src="${BUNDLE_PATH}?v=${sig}"></script>`,
      );
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), devCacheHeaders(), previewBundlePlugin()],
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
