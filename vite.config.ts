import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  // Względne ścieżki: aplikacja działa z dowolnego folderu na serwerze.
  base: './',
  plugins: [react()],
  // Numer wersji i data zbudowania – widać je w „Moim panelu” (O aplikacji).
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
  },
  // Lokalnie API w PHP działa na :8000 (npm run api), a Vite przekazuje do niego /api.
  server: { host: true, proxy: { '/api': 'http://localhost:8000' } },
  preview: { proxy: { '/api': 'http://localhost:8000' } },
});
