import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

function devAiApiPlugin(): Plugin {
  return {
    name: 'dev-api-ai',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const [key, value] of Object.entries(env)) {
        if (!(key in process.env)) {
          process.env[key] = value
        }
      }

      server.middlewares.use('/api/ai', (req, res, next) => {
        void server
          .ssrLoadModule('/api/ai.ts')
          .then((mod) => {
            const handler = mod.default as (
              r: typeof req,
              s: typeof res,
            ) => Promise<void> | void
            return handler(req, res)
          })
          .catch((error) => {
            next(error)
          })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    devAiApiPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      devOptions: {
        enabled: false,
      },
      includeAssets: [
        'favicon.svg',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-512-maskable.png',
      ],
      manifest: {
        name: 'Daily Jam',
        short_name: 'Daily Jam',
        description: 'Daily Jam — one calm workspace for learning, money and projects.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#f6f6f2',
        background_color: '#f6f6f2',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        share_target: {
          action: '/share',
          method: 'GET',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
          },
        },
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/__/, /^\/api\//],
      },
    }),
  ],
  server: {
    host: true,
    port: 3000,
    strictPort: true,
  },
})
