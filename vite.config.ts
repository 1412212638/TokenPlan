import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

const TOKENPLAN_ORIGIN = 'https://tokenplan.omnirouters.com'

export default defineConfig({
  plugins: [preact()],
  base: '/',
  server: {
    proxy: {
      '/api': {
        target: 'https://omnirouters.com',
        changeOrigin: true,
        secure: true,
        headers: {
          Origin: TOKENPLAN_ORIGIN,
          Referer: `${TOKENPLAN_ORIGIN}/`,
        },
        configure(proxy) {
          proxy.on('proxyReq', (proxyReq) => {
            // OmniRouters only accepts browser requests from the deployed site.
            proxyReq.setHeader('Origin', TOKENPLAN_ORIGIN)
            proxyReq.setHeader('Referer', `${TOKENPLAN_ORIGIN}/`)
          })
        },
      },
    },
  },
  build: {
    sourcemap: false,
    target: 'es2022',
  },
})
