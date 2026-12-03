import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const isIife = process.env.QUADSCAN_BUILD === 'iife';

export default defineConfig({
  define: {
    __QUADSCAN_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'latest'),
  },
  build: {
    target: 'es2022',
    minify: 'esbuild',
    lib: {
      entry: resolve(__dirname, isIife ? 'src/iife.ts' : 'src/index.ts'),
      name: 'Quadscan',
      formats: isIife ? ['iife'] : ['es'],
      fileName: () => (isIife ? 'quadscan.iife.js' : 'quadscan.js'),
    },
    rollupOptions: {
      // ESM keeps onnxruntime-web external (consumer's bundler handles it).
      // IIFE inlines everything via inlineDynamicImports for a self-contained
      // CDN drop-in (`<script src="quadscan.iife.js">`).
      external: isIife ? [] : [/^onnxruntime-web(\/.*)?$/],
      output: isIife
        ? {
            inlineDynamicImports: true,
            exports: 'default',
            globals: {},
          }
        : {},
    },
    sourcemap: true,
    // First pass empties dist; second pass appends.
    emptyOutDir: !isIife,
  },
});
