/** The live examples, in the order they are listed everywhere on the site. */
export const demos = [
  {
    slug: 'basic',
    title: 'Drop & scan',
    description:
      'Drop a photo of a document. quadscan finds its four corners and returns it flat.',
    api: 'Quadscan.scan()',
  },
  {
    slug: 'playground',
    title: 'Options playground',
    description:
      'Turn every scan option and watch the result, the timings and the code change with it.',
    api: 'ScanOptions',
  },
  {
    slug: 'batch',
    title: 'Batch to PDF',
    description:
      'Scan a stack of photos with one warm instance and download the pages as a single PDF.',
    api: 'new Quadscan()',
  },
  {
    slug: 'manual-corners',
    title: 'Manual corners',
    description:
      'Detect once, then drag the four handles. The flat preview follows without running the model.',
    api: 'quadscan.extract()',
  },
  {
    slug: 'webcam',
    title: 'Real-time webcam',
    description:
      'Corner detection on a live camera feed, with one tap to capture the flat page.',
    api: "mode: 'detect'",
  },
] as const;

export type DemoSlug = (typeof demos)[number]['slug'];
