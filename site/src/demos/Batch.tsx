import * as React from 'react';
import { FileDownIcon, FilesIcon, Trash2Icon } from 'lucide-react';
import { Badge } from 'tactui/badge';
import { Button } from 'tactui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from 'tactui/card';
import { Progress, ProgressLabel, ProgressValue } from 'tactui/progress';
import { buildPdf, type PdfPage } from './pdf';
import {
  Dropzone,
  Stage,
  Stat,
  Stats,
  StatusLine,
  type Status,
  downloadBlob,
  fetchBlob,
  milliseconds,
  useModelState,
  useScanner,
} from './shared';

type PageState = 'queued' | 'scanning' | 'done' | 'missed' | 'failed';

interface Page {
  id: number;
  name: string;
  state: PageState;
  /** A small picture of the flat page (or of the photo, when no page was found). */
  thumb?: string;
  confidence?: number;
  ms?: number;
}

const LABEL: Record<PageState, string> = {
  queued: 'Queued',
  scanning: 'Scanning',
  done: 'Done',
  missed: 'No document',
  failed: 'Failed',
};

function thumbnail(source: HTMLCanvasElement | ImageBitmap) {
  const scale = Math.min(1, 360 / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

function toJpeg(canvas: HTMLCanvasElement) {
  return new Promise<Uint8Array>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject)
          : reject(new Error('Could not encode the page')),
      'image/jpeg',
      0.9,
    ),
  );
}

export function Batch({ samples }: { samples: string[] }) {
  const getScanner = useScanner();
  const { model, onProgress, markReady } = useModelState();
  const [pages, setPages] = React.useState<Page[]>([]);
  const [status, setStatus] = React.useState<Status>({
    text: 'Drop several photos, or load the samples.',
  });
  const [elapsed, setElapsed] = React.useState(0);
  const queue = React.useRef<Array<{ id: number; blob: Blob }>>([]);
  const flats = React.useRef(new Map<number, HTMLCanvasElement>());
  const running = React.useRef(false);
  const nextId = React.useRef(1);

  const update = (id: number, patch: Partial<Page>) =>
    setPages((current) => current.map((page) => (page.id === id ? { ...page, ...patch } : page)));

  // One photo after another through the same instance.
  async function pump() {
    if (running.current) return;
    running.current = true;
    try {
      const scanner = await getScanner();
      for (let job = queue.current.shift(); job; job = queue.current.shift()) {
        update(job.id, { state: 'scanning' });
        setStatus({ text: 'Scanning…' });
        try {
          const started = performance.now();
          const result = await scanner.scan(job.blob, {
            mode: 'extract',
            maxOutputDimension: 1600,
            onProgress,
          });
          const ms = performance.now() - started;
          markReady();
          setElapsed((total) => total + ms);
          if (result.success && result.output) {
            const flat = result.output as HTMLCanvasElement;
            flats.current.set(job.id, flat);
            update(job.id, {
              state: 'done',
              thumb: thumbnail(flat),
              confidence: result.confidence ?? undefined,
              ms,
            });
          } else {
            const bitmap = await createImageBitmap(job.blob);
            update(job.id, { state: 'missed', thumb: thumbnail(bitmap), ms });
            bitmap.close();
          }
        } catch {
          update(job.id, { state: 'failed' });
        }
      }
      setStatus({ text: 'All pages scanned. Download them as one PDF.' });
    } catch (error) {
      setStatus({ text: `Error: ${(error as Error).message}`, tone: 'error' });
    } finally {
      running.current = false;
    }
  }

  function add(items: Array<{ name: string; blob: Blob }>) {
    const added = items.map((item) => ({ id: nextId.current++, ...item }));
    queue.current.push(...added.map(({ id, blob }) => ({ id, blob })));
    setPages((current) => [
      ...current,
      ...added.map(({ id, name }) => ({ id, name, state: 'queued' as const })),
    ]);
    void pump();
  }

  async function loadSamples() {
    setStatus({ text: 'Loading the samples…' });
    try {
      const blobs = await Promise.all(samples.map(fetchBlob));
      add(blobs.map((blob, index) => ({ name: samples[index]!.split('/').pop()!, blob })));
    } catch (error) {
      setStatus({ text: `Error: ${(error as Error).message}`, tone: 'error' });
    }
  }

  async function download() {
    const done = pages.filter((page) => page.state === 'done');
    const sheets: PdfPage[] = [];
    for (const page of done) {
      const flat = flats.current.get(page.id)!;
      sheets.push({ jpeg: await toJpeg(flat), width: flat.width, height: flat.height });
    }
    downloadBlob(buildPdf(sheets), 'quadscan.pdf');
  }

  function reset() {
    queue.current = [];
    flats.current.clear();
    setPages([]);
    setElapsed(0);
    setStatus({ text: 'Drop several photos, or load the samples.' });
  }

  const finished = pages.filter((page) => page.state !== 'queued' && page.state !== 'scanning').length;
  const done = pages.filter((page) => page.state === 'done').length;
  const downloading = model.phase === 'download' && model.total > 0;
  const progress = downloading
    ? (model.loaded / model.total) * 100
    : pages.length > 0
      ? (finished / pages.length) * 100
      : 0;

  return (
    <div className="grid gap-5">
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-stretch gap-3">
            <Dropzone
              multiple
              title="Drop photos here, or click to choose several"
              className="min-w-[260px] flex-1"
              onFiles={(files) => add(files.map((file) => ({ name: file.name, blob: file })))}
            />
            <Button variant="secondary" className="h-auto min-h-[92px] px-6" onClick={() => void loadSamples()}>
              <FilesIcon />
              Load {samples.length} samples
            </Button>
          </div>
          <Progress value={progress}>
            <ProgressLabel>{downloading ? 'Downloading the model' : 'Pages scanned'}</ProgressLabel>
            <ProgressValue>{() => (downloading ? '' : `${finished} of ${pages.length}`)}</ProgressValue>
          </Progress>
          <StatusLine status={status} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pages</CardTitle>
          <CardDescription>In the order they go into the PDF.</CardDescription>
          <CardAction className="flex gap-2">
            <Button variant="outline" size="sm" disabled={pages.length === 0} onClick={reset}>
              <Trash2Icon />
              Clear
            </Button>
            <Button size="sm" disabled={done === 0 || finished < pages.length} onClick={() => void download()}>
              <FileDownIcon />
              Download PDF
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="grid gap-5">
          {/* A tray of a fixed height: pages fill it and then it scrolls, so the
              rest of the page stays where it is however many pages arrive. */}
          <div className="tray">
            {pages.length === 0 && <p className="stage-empty">The pages you scan line up here.</p>}
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {pages.map((page, index) => (
                <li key={page.id} className="grid gap-1.5">
                  <Stage ratio="3 / 4" className="bg-[var(--card)]">
                    {page.thumb && (
                      <img src={page.thumb} alt={`Page ${index + 1}`} className={page.state === 'missed' ? 'opacity-40' : ''} />
                    )}
                    <Badge
                      variant={page.state === 'done' ? 'default' : page.state === 'missed' || page.state === 'failed' ? 'destructive' : 'secondary'}
                      className="absolute bottom-2 left-2"
                    >
                      {LABEL[page.state]}
                    </Badge>
                  </Stage>
                  <p className="muted truncate px-0.5 text-[12.5px]">
                    {index + 1}. {page.name}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <Stats>
            <Stat label="Pages in the PDF" value={done} />
            <Stat label="Total time" value={elapsed > 0 ? milliseconds(elapsed) : '-'} />
            <Stat label="Per page" value={finished > 0 ? milliseconds(elapsed / finished) : '-'} />
          </Stats>
        </CardContent>
      </Card>
    </div>
  );
}
