// Compiles the tactui components this site uses into vendor/tactui.
//
// tactui is not open source: this repo carries only the compiled output
// (minified JS, compiled CSS, type declarations), never its sources. Run this
// with a local checkout of tactui whenever the site needs a newer build or
// another component:
//
//   npm run vendor:tactui                      # checkout at ../../tactui
//   TACTUI_DIR=/path/to/tactui npm run vendor:tactui
//
// It needs tactui's own dependencies installed (pnpm install in its checkout).

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';
import { build } from 'vite';

/** The components, hooks and helpers the site imports, by file name. */
const UI = [
  'alert',
  'badge',
  'button',
  'card',
  'code-block',
  'collapsible',
  'command',
  'dialog',
  'empty',
  'field',
  'input',
  'input-group',
  'kbd',
  'label',
  'progress',
  'select',
  'separator',
  'sheet',
  'skeleton',
  'slider',
  'spinner',
  'switch',
  'table',
  'tabs',
  'toggle',
  'toggle-group',
  'tooltip',
];
const HOOKS = ['use-highlighted-code'];
const LIB = ['utils'];

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tactui = resolve(process.env.TACTUI_DIR ?? join(site, '../../tactui'));
const registry = join(tactui, 'registry/tactui');
const out = join(site, 'vendor/tactui');

if (!existsSync(join(registry, 'ui/button.tsx'))) {
  console.error(`No tactui checkout at ${tactui}. Set TACTUI_DIR.`);
  process.exit(1);
}

const entry = {
  ...Object.fromEntries(UI.map((name) => [name, join(registry, `ui/${name}.tsx`)])),
  ...Object.fromEntries(HOOKS.map((name) => [name, join(registry, `hooks/${name}.ts`)])),
  ...Object.fromEntries(LIB.map((name) => [name, join(registry, `lib/${name}.ts`)])),
};

// 1. JavaScript and CSS. Every package import stays an import: the site
//    installs React, Base UI and the rest itself.
await build({
  configFile: false,
  root: tactui,
  // Nothing of tactui's public folder (its registry, with the sources) is copied.
  publicDir: false,
  logLevel: 'error',
  resolve: { alias: { '@': tactui } },
  esbuild: { jsx: 'automatic', legalComments: 'none' },
  css: {
    modules: {
      // Stable and unreadable: the same class gets the same name on every build.
      generateScopedName: (name, file) =>
        `tu-${createHash('sha1').update(`${relative(registry, file)}:${name}`).digest('hex').slice(0, 7)}`,
    },
  },
  build: {
    outDir: out,
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    cssMinify: true,
    lib: { entry, formats: ['es'], cssFileName: 'tactui', fileName: (_format, name) => `${name}.js` },
    rollupOptions: {
      external: (id) => !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('@/'),
      output: { chunkFileNames: 'chunks/[hash].js' },
      onwarn(warning, warn) {
        // "use client" means nothing outside React Server Components.
        if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning);
      },
    },
  },
});

// Library builds keep their whitespace: minify each file.
const scripts = [
  ...readdirSync(out).filter((file) => file.endsWith('.js')),
  ...(existsSync(join(out, 'chunks')) ? readdirSync(join(out, 'chunks')).map((f) => `chunks/${f}`) : []),
];
for (const file of scripts) {
  const path = join(out, file);
  const { code } = await transform(readFileSync(path, 'utf8'), {
    format: 'esm',
    minify: true,
    legalComments: 'none',
  });
  writeFileSync(path, code);
}

// The theme (the design tokens) goes first in the stylesheet.
const theme = await transform(readFileSync(join(registry, 'styles/theme.css'), 'utf8'), {
  loader: 'css',
  minify: true,
  legalComments: 'none',
});
const css = join(out, 'tactui.css');
writeFileSync(css, theme.code + readFileSync(css, 'utf8'));

// 2. Type declarations, with tactui's own TypeScript.
const tmp = mkdtempSync(join(tmpdir(), 'tactui-types-'));
try {
  writeFileSync(
    join(tmp, 'css.d.ts'),
    "declare module '*.module.css' { const classes: Record<string, string>; export default classes; }\n",
  );
  writeFileSync(
    join(tmp, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        declaration: true,
        emitDeclarationOnly: true,
        removeComments: true,
        outDir: join(out, 'types'),
        rootDir: registry,
        jsx: 'react-jsx',
        target: 'es2022',
        module: 'esnext',
        moduleResolution: 'bundler',
        strict: true,
        skipLibCheck: true,
        baseUrl: tactui,
        paths: { '@/*': ['./*'] },
        types: [],
      },
      files: [...Object.values(entry), join(tmp, 'css.d.ts')],
    }),
  );
  try {
    execFileSync(join(tactui, 'node_modules/.bin/tsc'), ['-p', join(tmp, 'tsconfig.json')], {
      stdio: 'pipe',
    });
  } catch (error) {
    // The declarations are written even when tsc reports something; only a
    // missing output is fatal.
    if (!existsSync(join(out, 'types/ui/button.d.ts'))) {
      console.error(String(error.stdout ?? error));
      process.exit(1);
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// Declarations refer to each other through tactui's "@/registry/tactui"
// alias, which means nothing here: make those paths relative.
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((item) =>
    item.isDirectory() ? walk(join(dir, item.name)) : [join(dir, item.name)],
  );
for (const file of walk(join(out, 'types'))) {
  const text = readFileSync(file, 'utf8').replace(/(["'])@\/registry\/tactui\/([^"']+)\1/g, (_, quote, target) => {
    const path = relative(dirname(file), join(out, 'types', target));
    return `${quote}${path.startsWith('.') ? path : `./${path}`}${quote}`;
  });
  writeFileSync(file, text);
}
const folders = { ...Object.fromEntries(UI.map((n) => [n, 'ui'])), ...Object.fromEntries(HOOKS.map((n) => [n, 'hooks'])), ...Object.fromEntries(LIB.map((n) => [n, 'lib'])) };
for (const [name, folder] of Object.entries(folders)) {
  writeFileSync(join(out, `${name}.d.ts`), `export * from './types/${folder}/${name}';\n`);
}

const version = JSON.parse(readFileSync(join(tactui, 'package.json'), 'utf8')).version;
let commit = 'unknown';
try {
  commit = execFileSync('git', ['-C', tactui, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
} catch {}
writeFileSync(
  join(out, 'README.md'),
  `# tactui (compiled)

A compiled build of the tactui components this site uses: minified
JavaScript, one stylesheet and type declarations. tactui's source is not in
this repository.

Do not edit these files. Regenerate them with \`npm run vendor:tactui\` (see
\`scripts/vendor-tactui.mjs\`).

Built from tactui ${version} (${commit}).
`,
);

console.log(`tactui ${version} (${commit}) -> ${relative(site, out)}: ${Object.keys(entry).length} modules`);
