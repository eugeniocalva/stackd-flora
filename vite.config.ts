import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * The finished app may only load what is inside it. Should a text from a backup or a plant ever end up
 * as code, it could still not run or send anything. Not while developing: Vite needs its own scripts there.
 */
const own = "'self' capacitor:"; // on an iPhone the app's own address starts with capacitor:
const policy = `default-src ${own}; script-src ${own}; style-src ${own} 'unsafe-inline'; img-src ${own} data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'`;
const contentPolicy: Plugin = {
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }],
};

export default defineConfig({
  plugins: [react(), contentPolicy],
  server: { port: 5190, strictPort: true },
  // Everything is on the phone already, so one big file loads as fast as many small ones.
  build: { chunkSizeWarningLimit: 1500 },
  test: { include: ['src/**/*.test.ts'] },
});
