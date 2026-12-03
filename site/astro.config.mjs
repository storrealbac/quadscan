// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const base = '/quadscan';

// Markdown links written as `/docs/...` or `/examples/...` get the site base,
// so they work no matter which page (or trailing slash) they're read from.
function remarkBaseLinks() {
  const walk = (node) => {
    if (node.type === 'link' && node.url.startsWith('/') && !node.url.startsWith('//')) {
      node.url = base + node.url;
    }
    for (const child of node.children ?? []) walk(child);
  };
  return walk;
}

// https://astro.build/config
export default defineConfig({
  site: 'https://storrealbac.github.io',
  base,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [react(), mdx()],
  vite: {
    plugins: [tailwindcss()],
    // Same define as the library build, so the demos load the model of the
    // version this site documents instead of `quadscan@latest`.
    define: { __QUADSCAN_VERSION__: JSON.stringify(version) },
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
    remarkPlugins: [remarkBaseLinks],
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      wrap: false,
    },
  },
});
