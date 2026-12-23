import * as React from 'react';
import { DownloadIcon, FileImageIcon } from 'lucide-react';
import { Button } from 'tactui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from 'tactui/card';
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from 'tactui/code-block';
import {
  Dropzone,
  ModelMeter,
  Stage,
  Stat,
  Stats,
  StatusLine,
  type Status,
  clear,
  downloadCanvas,
  drawQuad,
  fetchBlob,
  milliseconds,
  paint,
  useModelState,
  useScanner,
} from './shared';

interface Summary {
  confidence: string;
  total: string;
  inference: string;
  json: string;
}

const PLACEHOLDER = '// The result of the scan appears here.';

export function DropScan({ sample }: { sample: string }) {
  const photo = React.useRef<HTMLCanvasElement>(null);
  const flat = React.useRef<HTMLCanvasElement>(null);
  const getScanner = useScanner();
  const { model, onProgress, markReady } = useModelState();
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState<Status>({
    text: 'Drop a photo or load the sample to start.',
  });
  const [shown, setShown] = React.useState({ photo: false, flat: false });
  const [summary, setSummary] = React.useState<Summary | null>(null);

  async function run(blob: Blob) {
    setBusy(true);
    setStatus({ text: 'Scanning…' });
    try {
      const scanner = await getScanner();
      const started = performance.now();
      const result = await scanner.scan(blob, { mode: 'extract', onProgress });
      const total = performance.now() - started;
      markReady();

      const bitmap = await createImageBitmap(blob);
      paint(photo.current!, bitmap);
      bitmap.close();

      if (!result.success || !result.corners) {
        clear(flat.current);
        setShown({ photo: true, flat: false });
        setSummary(null);
        setStatus({ text: result.message || 'No document found in this photo.', tone: 'error' });
        return;
      }

      drawQuad(photo.current!.getContext('2d')!, result.corners);
      const output = result.output as HTMLCanvasElement;
      paint(flat.current!, output);
      const inference = result.timings.find((timing) => timing.step === 'inference');
      setShown({ photo: true, flat: true });
      setSummary({
        confidence: (result.confidence ?? 0).toFixed(3),
        total: milliseconds(total),
        inference: inference ? milliseconds(inference.ms) : '-',
        json: JSON.stringify(
          { confidence: result.confidence, corners: result.corners, timings: result.timings },
          null,
          2,
        ),
      });
      setStatus({ text: `Done: a flat page of ${output.width} × ${output.height} px.` });
    } catch (error) {
      setStatus({ text: `Error: ${(error as Error).message}`, tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-stretch gap-3">
            <Dropzone className="min-w-[260px] flex-1" onFiles={(files) => void run(files[0]!)} />
            <Button
              variant="secondary"
              className="h-auto min-h-[92px] px-6"
              disabled={busy}
              onClick={() => void fetchBlob(sample).then(run)}
            >
              <FileImageIcon />
              Load sample
            </Button>
          </div>
          <ModelMeter model={model} />
          <StatusLine status={status} />
        </CardContent>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader className="min-h-9 content-center">
            <CardTitle>Photo, corners detected</CardTitle>
          </CardHeader>
          <CardContent>
            <Stage empty={!shown.photo && 'Your photo, with the quad quadscan found.'}>
              <canvas ref={photo} />
            </Stage>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="min-h-9 content-center">
            <CardTitle>Flat output</CardTitle>
            <CardAction>
              <Button
                variant="outline"
                size="sm"
                disabled={!shown.flat}
                onClick={() => downloadCanvas(flat.current!, 'quadscan.png')}
              >
                <DownloadIcon />
                PNG
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <Stage empty={!shown.flat && 'The document, flat and cropped.'}>
              <canvas ref={flat} />
            </Stage>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Numbers</CardTitle>
          </CardHeader>
          <CardContent>
            <Stats className="max-sm:grid-cols-1 lg:grid-cols-1 lg:gap-5">
              <Stat label="Confidence" value={summary?.confidence ?? '-'} />
              <Stat label="Total time" value={summary?.total ?? '-'} />
              <Stat label="Inference" value={summary?.inference ?? '-'} />
            </Stats>
          </CardContent>
        </Card>
        <CodeBlock>
          <CodeBlockHeader>
            <CodeBlockTitle>result</CodeBlockTitle>
            <CodeBlockActions>
              <CodeBlockCopyButton value={summary?.json ?? ''} disabled={!summary} />
            </CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent className="mono h-[236px]">{summary?.json ?? PLACEHOLDER}</CodeBlockContent>
        </CodeBlock>
      </div>
    </div>
  );
}
