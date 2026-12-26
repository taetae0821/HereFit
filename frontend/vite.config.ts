import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // 환경변수는 저장소 루트의 .env 하나로 관리한다
  const envDir = fileURLToPath(new URL('..', import.meta.url))
  const env = loadEnv(mode, envDir, '')
  return {
    envDir,
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: Number(env.FRONTEND_PORT || 5173),
      proxy: { '/api': { target: env.BACKEND_URL || 'http://localhost:8080' } },
    },
    preview: {
      port: 4173,
      proxy: { '/api': { target: env.BACKEND_URL || 'http://localhost:8080' } },
    },
    worker: { format: 'es' },
    build: { chunkSizeWarningLimit: 1200 },
  }
})
