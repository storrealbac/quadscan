// Measures what moves on the site: while each page loads, and when its
// controls are used (tabs, search, theme, the phone menu, every example from
// its first click to its result).
//
//   npm run dev                       # or: npm run build && npm run preview
//   npm run audit:layout              # http://127.0.0.1:4321/quadscan
//   npm run audit:layout -- http://127.0.0.1:4399/quadscan
//
// It needs Chromium once: npx playwright install chromium
//
// The browser reports a "layout shift" whenever something already on screen
// changes position. Core Web Vitals ignores the shifts that follow a click or
// a key; here they count too, because a control that makes the page jump is
// what this script exists to catch. Anything it prints is something a reader
// would see move. It exits with 1 if anything moved.

import { chromium } from 'playwright';

const base = (process.argv[2] ?? 'http://127.0.0.1:4321/quadscan').replace(/\/$/, '');
const LIMIT = 0.0005;

/** Runs in the page, before its scripts: records every shift and what moved. */
function record() {
  window.__shifts = [];
  const name = (node) => {
    if (!node || node.nodeType !== 1) return String(node?.nodeName ?? 'text').toLowerCase();
    const id = node.id ? `#${node.id}` : '';
    const slot = node.dataset?.slot ? `[data-slot=${node.dataset.slot}]` : '';
    const cls =
      typeof node.className === 'string' && node.className
        ? `.${node.className.trim().split(/\s+/).slice(0, 2).join('.')}`
        : '';
    return `${node.nodeName.toLowerCase()}${id}${slot}${cls}`;
  };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      // The results of the search reorder as the query changes: that is the
      // list doing its job, inside a box that keeps its size.
      const sources = entry.sources.filter(
        (source) => !source.node?.parentElement?.closest('[data-slot="command-list"]'),
      );
      if (sources.length === 0) continue;
      window.__shifts.push({
        value: entry.value,
        nodes: sources.map(
          (source) =>
            `${name(source.node)} (${Math.round(source.previousRect.x)},${Math.round(source.previousRect.y)} -> ${Math.round(source.currentRect.x)},${Math.round(source.currentRect.y)})`,
        ),
      });
    }
  }).observe({ type: 'layout-shift', buffered: true });
}

const settle = (page, ms = 450) => page.waitForTimeout(ms);
const text = (page, pattern) => page.getByText(pattern).first().waitFor({ timeout: 90_000 });

/** What to do on a page, after it has loaded. Each step is measured alone. */
const everywhere = [
  ['open the search', (page) => page.keyboard.press('Control+k')],
  ['type in the search', (page) => page.keyboard.type('scan', { delay: 40 })],
  ['type something with no match', (page) => page.keyboard.type('zzzz', { delay: 40 })],
  ['close the search', (page) => page.keyboard.press('Escape')],
  ['switch to the light theme', (page) => page.getByRole('button', { name: 'Light mode' }).first().click()],
  ['switch to the dark theme', (page) => page.getByRole('button', { name: 'Dark mode' }).first().click()],
];

const routes = [
  {
    path: '/',
    steps: [
      ...['pnpm', 'yarn', 'bun', '<script>', 'npm'].map((tab) => [
        `install tab: ${tab}`,
        (page) => page.getByRole('tab', { name: tab, exact: true }).click(),
      ]),
      ['copy the install command', (page) => page.getByRole('button', { name: 'Copy' }).first().click()],
    ],
  },
  {
    path: '/docs/getting-started',
    steps: [
      ['copy a code block', (page) => page.locator('[data-copy]').first().click({ force: true })],
      ['hover a code block', (page) => page.locator('pre.astro-code').nth(1).hover()],
    ],
  },
  { path: '/docs/api', steps: [] },
  { path: '/examples', steps: [] },
  {
    path: '/examples/basic',
    steps: [
      [
        'load the sample and scan it',
        async (page) => {
          await page.getByRole('button', { name: 'Load sample' }).click();
          await text(page, /^Done:/);
        },
      ],
      ['scan it again', async (page) => {
        await page.getByRole('button', { name: 'Load sample' }).click();
        await settle(page, 1200);
      }],
    ],
  },
  {
    path: '/examples/playground',
    steps: [
      [
        'run the first scan',
        async (page) => {
          await page.getByRole('button', { name: 'Run' }).click();
          await text(page, /Corners detected/);
        },
      ],
      ['mode: detect', (page) => page.getByRole('button', { name: 'detect', exact: true }).click()],
      ['mode: extract', (page) => page.getByRole('button', { name: 'extract', exact: true }).click()],
      [
        'move maxOutputDimension',
        async (page) => {
          await page.getByRole('slider').nth(0).focus();
          for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowLeft');
        },
      ],
      [
        'raise minDetectionConfidence past the confidence',
        async (page) => {
          await page.getByRole('slider').nth(1).focus();
          await page.keyboard.press('End');
        },
      ],
      [
        'lower it again',
        async (page) => {
          await page.getByRole('slider').nth(1).focus();
          await page.keyboard.press('Home');
        },
      ],
      ['debug on', (page) => page.getByRole('switch').click()],
      [
        'output: dataurl',
        async (page) => {
          await page.getByRole('combobox', { name: 'output' }).click();
          await page.getByRole('option', { name: 'dataurl' }).click();
        },
      ],
    ],
  },
  {
    path: '/examples/batch',
    steps: [
      [
        'load the samples and scan them',
        async (page) => {
          await page.getByRole('button', { name: /Load \d+ samples/ }).click();
          await text(page, /All pages scanned/);
        },
      ],
      [
        'load them again (the tray scrolls)',
        async (page) => {
          await page.getByRole('button', { name: /Load \d+ samples/ }).click();
          await settle(page, 2500);
        },
      ],
      ['clear', (page) => page.getByRole('button', { name: 'Clear' }).click()],
    ],
  },
  {
    path: '/examples/manual-corners',
    steps: [
      [
        'load the sample',
        async (page) => {
          await page.getByRole('button', { name: 'Load sample' }).click();
          await text(page, /Detected with confidence/);
        },
      ],
      [
        'drag a corner',
        async (page) => {
          const box = await page.locator('.corner-handle').first().boundingBox();
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.down();
          await page.mouse.move(box.x - 60, box.y + 50, { steps: 12 });
          await page.mouse.up();
        },
      ],
      [
        'move a corner with the keyboard',
        async (page) => {
          await page.locator('.corner-handle').nth(2).focus();
          for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
        },
      ],
      ['reset the corners', (page) => page.getByRole('button', { name: 'Reset corners' }).click()],
    ],
  },
  {
    path: '/examples/webcam',
    steps: [
      [
        'start the camera',
        async (page) => {
          await page.getByRole('button', { name: 'Start' }).click();
          await text(page, /^Detecting/);
          await settle(page, 1500);
        },
      ],
      ['capture', async (page) => {
        await page.getByRole('button', { name: 'Capture' }).click();
        await settle(page, 1200);
      }],
      ['stop the camera', (page) => page.getByRole('button', { name: 'Stop' }).click()],
    ],
  },
];

const phone = [
  ['open the menu', (page) => page.getByRole('button', { name: 'Menu' }).click()],
  ['close the menu', (page) => page.keyboard.press('Escape')],
];

const browser = await chromium.launch({
  // A generated picture stands in for the camera of the webcam example.
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});

let moved = 0;
let checked = 0;

async function measure(page, label, action) {
  await page.evaluate(() => {
    window.__shifts = [];
  });
  try {
    await action(page);
  } catch (error) {
    moved++;
    console.log(`  FAILED  ${label}: ${String(error.message).split('\n')[0]}`);
    return;
  }
  await settle(page);
  report(label, await page.evaluate(() => window.__shifts));
}

function report(label, shifts) {
  checked++;
  const total = shifts.reduce((sum, shift) => sum + shift.value, 0);
  if (total <= LIMIT) {
    console.log(`  ok      ${label}`);
    return;
  }
  moved++;
  console.log(`  MOVED   ${label}: ${total.toFixed(4)}`);
  for (const node of [...new Set(shifts.flatMap((shift) => shift.nodes))].slice(0, 6)) {
    console.log(`            ${node}`);
  }
}

async function visit(viewport, route, steps) {
  const context = await browser.newContext({ viewport, permissions: ['camera', 'clipboard-write'] });
  await context.addInitScript(record);
  const page = await context.newPage();
  // A control that is not there fails its step quickly instead of stalling the run.
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(60_000);
  // A script error is a failure too: a broken control moves nothing.
  page.on('pageerror', (error) => {
    moved++;
    console.log(`  ERROR   ${String(error.message).split('\n')[0]}`);
  });
  console.log(`\n${route.path}  (${viewport.width}px)`);
  await page.goto(base + route.path, { waitUntil: 'networkidle' });
  // Controls answer once their island has hydrated (slower on a dev server).
  await page.waitForFunction(() =>
    [...document.querySelectorAll('astro-island')].every((island) => !island.hasAttribute('ssr')),
  );
  await settle(page, 900);
  report('load', await page.evaluate(() => window.__shifts));
  for (const [label, action] of steps) await measure(page, label, action);
  await context.close();
}

for (const route of routes) {
  await visit({ width: 1440, height: 900 }, route, [...route.steps, ...everywhere]);
}
// A phone: every page loads, and the menu opens, without anything moving.
for (const route of routes) {
  await visit({ width: 390, height: 800 }, route, phone);
}

await browser.close();
console.log(`\n${checked} checks, ${moved} with movement.`);
process.exit(moved > 0 ? 1 : 0);
