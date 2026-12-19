import { defineConfig } from 'vite'

// Manifest content scripts are classic scripts, so bundle the reader independently.
export default defineConfig({
  publicDir: false,
  build: {
    target: 'chrome116',
    emptyOutDir: false,
    lib: {
      entry: 'src/capture.ts',
      formats: ['iife'],
      name: 'TLEscopeCapture',
      fileName: () => 'capture.js',
    },
  },
})
