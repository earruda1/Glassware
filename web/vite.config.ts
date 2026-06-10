import { defineConfig } from 'vite';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `--mode standalone` inlines everything (JS, CSS, and the in-browser mock
// backend) into one self-contained HTML file that runs from file:// with no
// server at all.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'standalone' ? [viteSingleFile()] : [])],
  resolve: {
    alias: {
      '#api-impl': path.resolve(
        __dirname,
        mode === 'standalone' ? 'src/localBackend.ts' : 'src/httpClient.ts'
      ),
    },
  },
  build: mode === 'standalone' ? { outDir: 'dist-standalone' } : undefined,
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
}));
