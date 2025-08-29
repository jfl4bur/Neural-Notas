import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:1722',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:1722',
        changeOrigin: true,
      }
    }
  }
})
