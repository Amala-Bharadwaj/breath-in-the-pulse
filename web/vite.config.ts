import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const docs = resolve(__dirname, '../docs');

const docsData = (): Plugin => ({
  name: 'docs-data',
  configureServer(server) {
    server.middlewares.use('/data.json', (_req, res) => {
      res.setHeader('content-type', 'application/json');
      res.end(readFileSync(resolve(docs, 'data.json')));
    });
  },
  buildStart() {
    rmSync(resolve(docs, 'assets'), { recursive: true, force: true });
  },
});

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react(), tailwindcss(), docsData()],
  build: {
    outDir: docs,
    emptyOutDir: false,
    assetsDir: 'assets',
    rollupOptions: { input: { index: resolve(__dirname, 'index.html'), deck: resolve(__dirname, 'deck.html') } },
  },
});
