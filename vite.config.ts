import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  root: path.resolve(import.meta.dirname, 'src/web'),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/web'),
    emptyOutDir: true,
  },
  server: {
    port: 5179,
    proxy: {
      '/api': 'http://127.0.0.1:4177',
      '/preview': 'http://127.0.0.1:4177',
      '/proxy': 'http://127.0.0.1:4177',
      '/media': 'http://127.0.0.1:4177',
      '/__vibestudio': 'http://127.0.0.1:4177',
      '/ws': {
        target: 'ws://127.0.0.1:4177',
        ws: true,
      },
    },
  },
});
