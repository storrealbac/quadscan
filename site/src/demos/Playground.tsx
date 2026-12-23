import * as React from 'react';
import { ImageUpIcon, PlayIcon } from 'lucide-react';
import { Button } from 'tactui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'tactui/card';
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from 'tactui/code-block';
import { Label } from 'tactui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from 'tactui/select';
import { Slider } from 'tactui/slider';
import { Switch } from 'tactui/switch';
import { ToggleGroup, ToggleGroupItem } from 'tactui/toggle-group';
import { useHighlightedCode } from 'tactui/use-highlighted-code';
import {
  ModelMeter,
  Stage,
  Stat,
  Stats,
  StatusLine,
  type ScanResult,
  type Status,
  clear,
  drawQuad,
  fetchBlob,
  milliseconds,
  paint,
  useModelState,
  useScanner,
} from './shared';

type Mode = 'detect' | 'extract';
type Output = 'canvas' | 'imagedata' | 'dataurl';

interface Options {
  mode: Mode;
  output: Output;
  maxOutputDimension: number;
  minDetectionConfidence: number;
  debug: boolean;
}

const DEFAULTS: Options = {
  mode: 'extract',
  output: 'canvas',
  maxOutputDimension: 2048,
  minDetectionConfidence: 0.1,
  debug: false,
};

const OUTPUTS = [
  { label: 'canvas', value: 'canvas' },
  { label: 'imagedata', value: 'imagedata' },
  { label: 'dataurl', value: 'dataurl' },
];

/** The call the controls describe. Always the same number of lines. */
function snippet(options: Options) {
  return `const result = await quadscan.scan(photo, {
  mode: '${options.mode}',
  output: '${options.output}',
  maxOutputDimension: ${options.maxOutputDimension},
  minDetectionConfidence: ${options.minDetectionConfidence.toFixed(2)},
  debug: ${options.debug},
});`;
}

/** The model's answer before decoding: 4 maps of 128 x 128, one per corner. */
function drawHeatmap(ctx: CanvasRenderingContext2D, heatmap: Float32Array) {
  const size = 128;
  const image = new ImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    let peak = 0;
    for (let channel = 0; channel < 4; channel++) {
      peak = Math.max(peak, heatmap[channel * size * size + i] ?? 0);
    }
    image.data[i * 4] = 255;
    image.data[i * 4 + 1] = 120;
    image.data[i * 4 + 2] = 20;
    image.data[i * 4 + 3] = Math.min(1, Math.max(0, peak)) * 235;
  }
  const small = document.createElement('canvas');
  small.width = size;
  small.height = size;
  small.getContext('2d')!.putImageData(image, 0, 0);
  ctx.drawImage(small, 0, 0, ctx.canvas.width, ctx.canvas.height);
}

async function paintOutput(canvas: HTMLCanvasElement, output: ScanResult['output']) {
  if (output instanceof HTMLCanvasElement) {
    paint(canvas, output);
    return `${output.width} × ${output.height}`;
  }
  if (output instanceof ImageData) {
    canvas.width = output.width;
    canvas.height = output.height;
    canvas.getContext('2d')!.putImageData(output, 0, 0);
    return `${output.width} × ${output.height}`;
  }
  if (typeof output === 'string') {
    const image = new Image();
    image.src = output;
    await image.decode();
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d')!.drawImage(image, 0, 0);
    return `${image.naturalWidth} × ${image.naturalHeight}`;
  }
  return '-';
}

function Row({
  name,
  hint,
  value,
  children,
}: {
  name: string;
  hint: string;
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <Label className="mono">{name}</Label>
        {value !== undefined && (
          <span className="mono w-16 text-right text-[13px] tabular-nums">{value}</span>
        )}
      </div>
      {children}
      <p className="muted text-[12.5px] leading-snug">{hint}</p>
    </div>
  );
}

export function Playground({ sample }: { sample: string }) {
  const photo = React.useRef<HTMLCanvasElement>(null);
  const flat = React.useRef<HTMLCanvasElement>(null);
  const picker = React.useRef<HTMLInputElement>(null);
  const source = React.useRef<Blob | null>(null);
  const turn = React.useRef(0);
  const getScanner = useScanner();
  const { model, onProgress, markReady } = useModelState();
  const [options, setOptions] = React.useState(DEFAULTS);
  const [status, setStatus] = React.useState<Status>({
    text: 'Press Run. After the first scan, every change runs again by itself.',
  });
  const [shown, setShown] = React.useState({ photo: false, flat: false });
  const [numbers, setNumbers] = React.useState({ confidence: '-', inference: '-', total: '-', size: '-' });
  const lines = useHighlightedCode(snippet(options), 'ts');

  const run = React.useCallback(
    async (current: Options) => {
      const mine = ++turn.current;
      try {
        source.current ??= await fetchBlob(sample);
        const blob = source.current;
        const scanner = await getScanner();
        const started = performance.now();
        const result = await scanner.scan(blob, { ...current, onProgress });
        const total = performance.now() - started;
        markReady();
        // A newer change is already running: its result is the one to show.
        if (mine !== turn.current) return;

        const bitmap = await createImageBitmap(blob);
        paint(photo.current!, bitmap);
        bitmap.close();
        const ctx = photo.current!.getContext('2d')!;
        if (result.debug?.heatmap) drawHeatmap(ctx, result.debug.heatmap);
        if (result.corners) drawQuad(ctx, result.corners);

        let size = '-';
        if (result.success && result.output) {
          size = await paintOutput(flat.current!, result.output);
        } else {
          clear(flat.current);
        }
        const inference = result.timings.find((timing) => timing.step === 'inference');
        setShown({ photo: true, flat: result.success && result.output !== null });
        setNumbers({
          confidence: result.confidence === null ? '-' : result.confidence.toFixed(3),
          inference: inference ? milliseconds(inference.ms) : '-',
          total: milliseconds(total),
          size,
        });
        setStatus(
          result.success
            ? { text: current.mode === 'detect' ? 'Corners detected.' : 'Corners detected and page extracted.' }
            : { text: result.message || 'No document found.', tone: 'error' },
        );
      } catch (error) {
        if (mine === turn.current) setStatus({ text: `Error: ${(error as Error).message}`, tone: 'error' });
      }
    },
    [getScanner, markReady, onProgress, sample],
  );

  // Once the model is in memory a scan is quick: follow the controls.
  const live = model.phase === 'ready';
  function change(patch: Partial<Options>) {
    const next = { ...options, ...patch };
    setOptions(next);
    if (live) void run(next);
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Options</CardTitle>
          <CardDescription>The second argument of scan().</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <Row name="mode" hint="detect returns the corners. extract also returns the flat page.">
            <ToggleGroup
              aria-label="mode"
              value={[options.mode]}
              onValueChange={(value) => value[0] && change({ mode: value[0] as Mode })}
            >
              <ToggleGroupItem value="detect">detect</ToggleGroupItem>
              <ToggleGroupItem value="extract">extract</ToggleGroupItem>
            </ToggleGroup>
          </Row>

          <Row name="output" hint="The type of result.output. Only read in extract mode.">
            <Select
              items={OUTPUTS}
              value={options.output}
              onValueChange={(value) => change({ output: value as Output })}
              disabled={options.mode === 'detect'}
            >
              <SelectTrigger aria-label="output" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OUTPUTS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>

          <Row
            name="maxOutputDimension"
            value={`${options.maxOutputDimension}`}
            hint="The longer side of the flat page is capped at this many pixels."
          >
            <Slider
              aria-label="maxOutputDimension"
              min={256}
              max={4096}
              step={64}
              value={options.maxOutputDimension}
              onValueChange={(value) => change({ maxOutputDimension: value as number })}
            />
          </Row>

          <Row
            name="minDetectionConfidence"
            value={options.minDetectionConfidence.toFixed(2)}
            hint="Below this, the scan answers success: false. Raise it past the confidence to see that."
          >
            <Slider
              aria-label="minDetectionConfidence"
              min={0}
              max={1}
              step={0.01}
              value={options.minDetectionConfidence}
              onValueChange={(value) => change({ minDetectionConfidence: value as number })}
            />
          </Row>

          <div className="flex items-center justify-between gap-4">
            <div className="grid gap-1">
              <Label htmlFor="playground-debug" className="mono">
                debug
              </Label>
              <p className="muted text-[12.5px] leading-snug">Draws result.debug.heatmap over the photo.</p>
            </div>
            <Switch
              id="playground-debug"
              checked={options.debug}
              onCheckedChange={(checked) => change({ debug: checked })}
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <Button className="flex-1" onClick={() => void run(options)}>
              <PlayIcon />
              Run
            </Button>
            <Button variant="outline" onClick={() => picker.current?.click()}>
              <ImageUpIcon />
              Your photo
            </Button>
            <input
              ref={picker}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                source.current = file;
                void run(options);
              }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-5">
        <Card>
          <CardContent className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Stage empty={!shown.photo && 'The photo, with what the model found.'}>
                <canvas ref={photo} />
              </Stage>
              <Stage
                empty={
                  !shown.flat &&
                  (options.mode === 'detect' && shown.photo
                    ? "mode: 'detect' returns no page."
                    : 'The flat page.')
                }
              >
                <canvas ref={flat} />
              </Stage>
            </div>
            <Stats className="grid-cols-2 sm:grid-cols-4">
              <Stat label="Confidence" value={numbers.confidence} />
              <Stat label="Inference" value={numbers.inference} />
              <Stat label="Total" value={numbers.total} />
              <Stat label="Output px" value={numbers.size} />
            </Stats>
            <ModelMeter model={model} />
            <StatusLine status={status} />
          </CardContent>
        </Card>

        <CodeBlock>
          <CodeBlockHeader>
            <CodeBlockTitle>The call these options make</CodeBlockTitle>
            <CodeBlockActions>
              <CodeBlockCopyButton value={snippet(options)} />
            </CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent className="mono">
            {lines.map((line, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a line is its position
              <CodeBlockLine key={index}>{line}</CodeBlockLine>
            ))}
          </CodeBlockContent>
        </CodeBlock>
      </div>
    </div>
  );
}
