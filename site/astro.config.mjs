// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const base = '/quadscan';

function remarkBaseLinks() {
  const walk = (node) => {
    if (node.type === 'link' && node.url.startsWith('/') && !node.url.startsWith('//')) {
      node.url = base + node.url;
    }
    for (const child of node.children ?? []) walk(child);
  };
  return walk;
}

export default defineConfig({
  site: 'https://storrealbac.github.io',
  base,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [react(), mdx()],
  vite: {
    plugins: [tailwindcss()],
    define: { __QUADSCAN_VERSION__: JSON.stringify(version) },
    server: {
      fs: {
        allow: ['..'],
      },
    },
    ssr: {
      noExternal: ['onnxruntime-web'],
    },
    optimizeDeps: {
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
