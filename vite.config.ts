import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { licences } from './tools/licences.ts';

/**
 * The finished app may only load what is inside it. Should a text from a backup or a plant ever end up
 * as code, it could still not run or send anything. Not while developing: Vite needs its own scripts there.
 * The plant model needs WebAssembly, which 'wasm-unsafe-eval' allows. That allows no script from a text.
 */
const own = "'self' capacitor:"; // on an iPhone the app's own address starts with capacitor:
const policy = `default-src ${own}; script-src ${own} 'wasm-unsafe-eval'; style-src ${own} 'unsafe-inline'; img-src ${own} data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'`;
const contentPolicy: Plugin = {
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }],
};

/** The engine that runs the plant model. It looks for its second file by name, so both keep theirs. */
const engine: Plugin = {
  name: 'plant-engine',
  configureServer: (server) => {
    server.middlewares.use('/recognise', (request, answer, next) => {
      const name = ENGINE.find((one) => request.url === `/${one}`);
      if (!name) return next();
      answer.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : 'application/wasm');
      answer.end(engineFile(name));
    });
  },
  generateBundle() {
    for (const name of ENGINE) this.emitFile({ type: 'asset', fileName: `recognise/${name}`, source: engineFile(name) });
  },
};
const ENGINE = ['litert_wasm_compat_internal.js', 'litert_wasm_compat_internal.wasm'];
const engineFile = (name: string) => readFileSync(new URL(`node_modules/@litertjs/core/wasm/${name}`, import.meta.url));

/** A file with the licence texts, for the page Photos and sources. */
const legal: Plugin = {
  name: 'licences',
  configureServer: (server) => {
    server.middlewares.use('/licences.txt', (_, answer) => {
      answer.setHeader('Content-Type', 'text/plain; charset=utf-8');
      answer.end(licences());
    });
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'licences.txt', source: licences() });
  },
};

export default defineConfig({
  plugins: [react(), contentPolicy, engine, legal],
  server: { port: 5190, strictPort: true },
  // Everything is on the phone already, so one big file loads as fast as many small ones.
  build: {
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      // The app loads this only when someone recognises a plant. The tests load it by this name.
      input: { index: 'index.html', recognise: 'src/native/recognise.ts' },
      preserveEntrySignatures: 'exports-only',
      output: { entryFileNames: (file) => (file.name === 'recognise' ? 'recognise/eye.js' : 'assets/[name]-[hash].js') },
    },
  },
  test: { include: ['src/**/*.test.ts'] },
});
