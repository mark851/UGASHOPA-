import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import type {IncomingMessage, ServerResponse} from 'http';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const ANDROID_FILES: Record<string, {src: string; contentType: string; filename: string}> = {
  '/downloads/ugashopa.apk': {
    src: 'src/ugashopa.apk',
    contentType: 'application/vnd.android.package-archive',
    filename: 'ugashopa.apk',
  },
  '/downloads/ugashopa.aab': {
    src: 'src/ugashopa.aab',
    contentType: 'application/octet-stream',
    filename: 'ugashopa.aab',
  },
};

function createAndroidDownloadMiddleware() {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const urlPath = req.url?.split('?')[0] || '';
    const entry = ANDROID_FILES[urlPath];
    if (!entry) {
      next();
      return;
    }
    const filePath = path.resolve(__dirname, entry.src);
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, {'Content-Type': 'text/plain'});
      res.end('File not found');
      return;
    }
    const stat = fs.statSync(filePath);
    res.writeHead(200, {
      'Content-Type': entry.contentType,
      'Content-Length': String(stat.size),
      'Content-Disposition': `attachment; filename="${entry.filename}"`,
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  };
}

const DEV_SW_CLEANUP_SCRIPT = `self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    await Promise.allSettled(
      clients.map(async (client) => {
        if ('navigate' in client) {
          try {
            await client.navigate(client.url);
          } catch {
            // Ignore navigation errors inside restricted preview frames
          }
        }
      }),
    );
  })());
});
`;

export default defineConfig(() => {
  const disableDevPwa = process.env.DISABLE_HMR === 'true';
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Neutralizes stale browser-cached dev SWs and vite-plugin-pwa's unconditional dev virtual module
      // when HMR is disabled so import.meta.hot.send() cannot throw on a missing WebSocket.
      ...(disableDevPwa
        ? [
            {
              name: 'dev-pwa-cleanup',
              apply: 'serve' as const,
              configureServer(server: {
                middlewares: {
                  use: (
                    fn: (
                      req: IncomingMessage,
                      res: ServerResponse,
                      next: () => void,
                    ) => void,
                  ) => void;
                };
              }) {
                server.middlewares.use((req, res, next) => {
                  const urlPath = req.url?.split('?')[0] || '';
                  if (urlPath === '/@vite-plugin-pwa/pwa-entry-point-loaded') {
                    res.writeHead(200, {
                      'Content-Type': 'text/javascript; charset=utf-8',
                      'Cache-Control': 'no-store',
                    });
                    res.end('export default function registerDevSW() {}\n');
                    return;
                  }
                  if (urlPath === '/dev-sw.js' || urlPath === '/sw.js') {
                    res.writeHead(200, {
                      'Content-Type': 'application/javascript; charset=utf-8',
                      'Cache-Control': 'no-store',
                    });
                    res.end(DEV_SW_CLEANUP_SCRIPT);
                    return;
                  }
                  if (urlPath === '/registerSW.js') {
                    res.writeHead(200, {
                      'Content-Type': 'application/javascript; charset=utf-8',
                      'Cache-Control': 'no-store',
                    });
                    res.end('// Service worker registration disabled in dev mode\n');
                    return;
                  }
                  next();
                });
              },
            },
          ]
        : []),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.png',
          'apple-touch-icon.png',
          'app-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'UGASHOPA',
          short_name: 'UGASHOPA',
          description:
            'Shop clothes, phones, watches, shoes, earrings, necklaces, handmade bags, and bag beads with Boda & Taxi delivery across Uganda.',
          theme_color: '#DC2626',
          background_color: '#6B0000',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          categories: ['shopping', 'lifestyle'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/**', 'admin/**', 'downloads/**'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/admin/, /^\/downloads\//, /^\/api/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: process.env.DISABLE_HMR !== 'true',
          type: 'module',
        },
      }),
      // Serves real signed Android APK & AAB binaries with proper Content-Length & Content-Disposition
      {
        name: 'android-downloads-routes',
        configureServer(server) {
          server.middlewares.use(createAndroidDownloadMiddleware());
        },
        configurePreviewServer(server) {
          server.middlewares.use(createAndroidDownloadMiddleware());
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const downloadsDir = path.resolve(__dirname, 'dist/downloads');
          fs.mkdirSync(downloadsDir, {recursive: true});
          Object.values(ANDROID_FILES).forEach((entry) => {
            const srcPath = path.resolve(__dirname, entry.src);
            if (fs.existsSync(srcPath)) {
              fs.copyFileSync(srcPath, path.join(downloadsDir, entry.filename));
            }
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Serves the standalone Admin folder (/admin/index.html) at /admin/ and redirects /admin -> /admin/.
      {
        name: 'admin-mpa-routes',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = req.url?.split('?')[0];
            if (urlPath === '/admin' || urlPath === '/admin.html') {
              res.writeHead(302, { Location: '/admin/' });
              res.end();
              return;
            }
            if (urlPath === '/admin/') {
              req.url = '/admin/index.html';
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = req.url?.split('?')[0];
            if (urlPath === '/admin' || urlPath === '/admin.html') {
              res.writeHead(302, { Location: '/admin/' });
              res.end();
              return;
            }
            if (urlPath === '/admin/') {
              req.url = '/admin/index.html';
            }
            next();
          });
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          admin: path.resolve(__dirname, 'admin/index.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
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
