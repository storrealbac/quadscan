// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { buttonVariants } from './vendor/tactui/button.js';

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

/** @param {string[]} paths */
const icon = (...paths) => ({
  type: 'element',
  tagName: 'svg',
  properties: {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    ariaHidden: 'true',
  },
  children: paths.map((d) => ({ type: 'element', tagName: 'path', properties: { d }, children: [] })),
});

// Every fenced block gets its copy key in the HTML itself, so nothing is
// added to the page after it loads. The click is handled in Base.astro.
function rehypeCopyKey() {
  const className = buttonVariants({ variant: 'ghost', size: 'icon-xs', className: 'copy-key' });
  /** @param {any} node */
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'pre') {
      node.children.push({
        type: 'element',
        tagName: 'button',
        properties: { type: 'button', className, dataSlot: 'button', dataCopy: '', ariaLabel: 'Copy' },
        children: [
          icon(
            'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z',
            'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2',
          ),
          icon('M20 6 9 17l-5-5'),
        ],
      });
      return;
    }
    for (const child of node.children ?? []) walk(child);
  };
  return walk;
}

// The examples are rendered on the server (so the page arrives complete) and
// load the library in the browser, on first use. The ONNX runtime has no
// build for Node and refuses to resolve there, so on the server it resolves
// to an empty module: that code never runs outside the browser.
/** @returns {import('vite').Plugin} */
function browserOnlyRuntime() {
  const stub = '\0onnxruntime-web-server-stub';
  return {
    name: 'quadscan-site:browser-only-runtime',
    enforce: 'pre',
    resolveId(id, _importer, options) {
      if (options?.ssr && id === 'onnxruntime-web/wasm') return stub;
    },
    load(id) {
      if (id === stub) return 'export {};';
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site: 'https://storrealbac.github.io',
  base,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [react(), mdx()],
  // Downloaded at build time and served from the site, with fallback fonts
  // sized to match, so text does not move when the web font arrives.
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Inter',
      cssVariable: '--font-inter',
      weights: ['400 700'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['ui-sans-serif', 'system-ui', 'sans-serif'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'JetBrains Mono',
      cssVariable: '--font-jetbrains-mono',
      weights: ['400 600'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['ui-monospace', 'monospace'],
    },
  ],
  vite: {
    plugins: [tailwindcss(), browserOnlyRuntime()],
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
    rehypePlugins: [rehypeCopyKey],
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      wrap: false,
    },
  },
});
