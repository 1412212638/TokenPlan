import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [preact()],
  base: '/',
  server: {
    proxy: {
      '/api': {
        target: 'https://omnirouters.com',
        changeOrigin: true,
        secure: true,
      },
    },
  },
  build: {
    sourcemap: false,
    target: 'es2022',
  },
})
