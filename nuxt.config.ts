import { execFileSync } from 'node:child_process'

function buildCommit(): string {
  if (process.env.COMMIT_REF) return process.env.COMMIT_REF
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

const CLIENT_RENDERED = { ssr: false }

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  ssr: true,

  devServer: { host: '127.0.0.1' },

  modules: ['@nuxt/ui', '@vueuse/nuxt', '@vite-pwa/nuxt'],

  css: ['~/assets/css/main.css'],

  ui: { fonts: false, experimental: { componentDetection: true } },

  icon: {
    clientBundle: { scan: { globInclude: ['app/**/*.{vue,ts}'] } },
    customCollections: [{ prefix: 'webring', dir: './app/assets/icons' }],
  },

  routeRules: {
    '/app-shell': { ...CLIENT_RENDERED, prerender: true },
  },

  runtimeConfig: {
    appviewIdentifier: '',
    appviewPassword: '',
    public: { appviewDid: '', commit: buildCommit() },
  },

  colorMode: {
    preference: 'system',
    fallback: 'dark',
    storageKey: 'webring-color-mode',
  },

  app: {
    head: {
      title: 'webring.space',
      htmlAttrs: { lang: 'en' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        {
          name: 'description',
          content: 'Create and join webrings with your atmosphere account.',
        },
        { name: 'theme-color', content: '#000000' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'webring.space' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'webring.space' },
        { property: 'og:title', content: 'webring.space' },
        {
          property: 'og:description',
          content: 'Create and join webrings with your atmosphere account.',
        },
        { property: 'og:image', content: 'https://webring.space/og.png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: 'webring.space: Webrings for everyone with an atmosphere account.' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:image', content: 'https://webring.space/og.png' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/webring.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },

  pwa: {
    registerType: 'prompt',
    client: { registerPlugin: true, installPrompt: 'webring-pwa-install-hidden', periodicSyncForUpdates: 0 },
    manifest: {
      id: '/',
      name: 'webring.space',
      short_name: 'webring.space',
      description: 'Create and join webrings with your atmosphere account.',
      theme_color: '#000000',
      background_color: '#000000',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      categories: ['social'],
      icons: [
        { src: '/webring.svg', sizes: 'any', type: 'image/svg+xml' },
        { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        { src: '/pwa-monochrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
      ],
    },
    workbox: {
      navigateFallback: '/app-shell',
      navigateFallbackDenylist: [/^\/api\//, /^\/go\//, /^\/\.netlify\//, /^\/oauth-client-metadata\.json$/],
      globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      runtimeCaching: [
        {
          urlPattern: /\/api\/_nuxt_icon\//,
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'webring-icons', expiration: { maxEntries: 100 } },
        },
      ],
      clientsClaim: true,
      sourcemap: false,
    },
    devOptions: {
      enabled: false,
      type: 'module',
    },
  },
})
