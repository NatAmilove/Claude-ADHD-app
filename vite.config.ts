import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Względne ścieżki: aplikacja działa z dowolnego folderu na serwerze.
  base: './',
  plugins: [react()],
  // Lokalnie API w PHP działa na :8000 (npm run api), a Vite przekazuje do niego /api.
  server: { host: true, proxy: { '/api': 'http://localhost:8000' } },
  preview: { proxy: { '/api': 'http://localhost:8000' } },
});
