import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Względne ścieżki: aplikacja działa z dowolnego folderu na serwerze.
  base: './',
  plugins: [react()],
  server: { host: true },
});
