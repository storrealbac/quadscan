// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://storrealbac.github.io',
  base: '/quadscan',
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [react(), mdx()],
  vite: {
    plugins: [tailwindcss()],
    server: {
      fs: {
        // Allow imports from the parent repo (the library `src/`).
        allow: ['..'],
      },
    },
    ssr: {
      // The site is an app, not a library; do not externalize onnxruntime-web.
      noExternal: ['onnxruntime-web'],
    },
    optimizeDeps: {
      // Keep ORT out of pre-bundling; it's only loaded in client islands.
      exclude: ['onnxruntime-web'],
    },
  },
  markdown: {
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      wrap: false,
    },
  },
});
