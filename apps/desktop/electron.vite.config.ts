import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

export default defineConfig({
  // The packaged application carries no node_modules: main and the indexer hold what they import.
  main: { build: { externalizeDeps: false } },
  // A sandboxed preload must be CommonJS.
  preload: {
    build: { rolldownOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } } },
  },
  renderer: {
    plugins: [react()],
    // Cornerstone's decoder runs in a module worker, and VTK's XML builder extends EventEmitter.
    resolve: { alias: { events: 'events/' } },
    worker: { format: 'es' },
    // `pnpm dev` only. Pre-bundling would move the loader away from its worker, so it is left
    // out, and its CommonJS dependencies, which then need converting, are named.
    optimizeDeps: {
      exclude: ['@cornerstonejs/dicom-image-loader'],
      include: [
        'dicom-parser',
        ...['charls', 'libjpeg-turbo-8bit', 'libjxl', 'openjpeg'].map(
          (codec) => `@cornerstonejs/dicom-image-loader > @cornerstonejs/codec-${codec}/decodewasmjs`,
        ),
        '@cornerstonejs/dicom-image-loader > @cornerstonejs/codec-openjph/wasmjs',
      ],
    },
  },
})
