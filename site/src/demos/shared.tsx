// What the live examples share. Every piece that shows a result has its size
// fixed before the result exists (see .stage, .stat and .status-line in
// globals.css), so nothing on the page moves when a scan finishes.
import * as React from 'react';
import { ImageUpIcon } from 'lucide-react';
import { Progress, ProgressLabel, ProgressValue } from 'tactui/progress';
import { cn } from 'tactui/utils';
import type { CornerPoints, ProgressEvent as ScanProgress, Quadscan } from '../../../src';

export type { CornerPoints, Quadscan, ScanOptions, ScanResult } from '../../../src';

/** The library loads on first use: the page does not need it to draw itself. */
export const loadQuadscan = () => import('../../../src');

/** One warm instance for the life of the example, created on first use. */
export function useScanner() {
  const instance = React.useRef<Promise<Quadscan> | null>(null);
  React.useEffect(
    () => () => {
      instance.current?.then((q) => q.dispose()).catch(() => {});
      instance.current = null;
    },
    [],
  );
  return React.useCallback(() => {
    instance.current ??= loadQuadscan().then((lib) => new lib.Quadscan());
    return instance.current;
  }, []);
}

export type ModelState =
  | { phase: 'idle' }
  | { phase: 'download'; loaded: number; total: number }
  | { phase: 'compile' }
  | { phase: 'ready' };

/** Follows the model from "not loaded" to "ready" through a scan's onProgress. */
export function useModelState() {
  const [model, setModel] = React.useState<ModelState>({ phase: 'idle' });
  const onProgress = React.useCallback((event: ScanProgress) => {
    if (event.phase === 'model-download') {
      setModel({ phase: 'download', loaded: event.loaded, total: event.total });
    } else if (event.phase === 'model-compile') {
      setModel({ phase: 'compile' });
    } else {
      setModel((current) => (current.phase === 'ready' ? current : { phase: 'ready' }));
    }
  }, []);
  const markReady = React.useCallback(
    () => setModel((current) => (current.phase === 'ready' ? current : { phase: 'ready' })),
    [],
  );
  return { model, onProgress, markReady };
}

const megabytes = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

/** The download of the model. Always drawn, so it never appears or leaves. */
export function ModelMeter({ model, className }: { model: ModelState; className?: string }) {
  const value =
    model.phase === 'idle'
      ? 0
      : model.phase === 'download'
        ? model.total > 0
          ? (model.loaded / model.total) * 100
          : 0
        : 100;
  const label = {
    idle: 'The model (4.5 MB) loads on the first scan',
    download: 'Downloading the model',
    compile: 'Starting the model',
    ready: 'Model ready',
  }[model.phase];
  const detail =
    model.phase === 'download' && model.total > 0
      ? `${megabytes(model.loaded)} / ${megabytes(model.total)} MB`
      : '';
  return (
    <Progress value={value} className={className}>
      <ProgressLabel>{label}</ProgressLabel>
      <ProgressValue>{() => detail}</ProgressValue>
    </Progress>
  );
}

/** Where photos are dropped or chosen. */
export function Dropzone({
  onFiles,
  multiple = false,
  title = 'Drop a photo here, or click to choose',
  className,
}: {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  title?: string;
  className?: string;
}) {
  const [over, setOver] = React.useState(false);
  return (
    <div
      className={cn('dropzone', className)}
      data-over={over || undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const files = [...event.dataTransfer.files].filter((file) => file.type.startsWith('image/'));
        if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1));
      }}
    >
      <span className="icon-well">
        <ImageUpIcon />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="muted text-[13px]">PNG, JPG or WebP. It stays in your browser.</p>
      </div>
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
        aria-label={title}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
    </div>
  );
}

/** A sunken well of a fixed shape. `empty` is what it says before it holds anything. */
export function Stage({
  empty,
  ratio,
  className,
  children,
}: {
  empty?: React.ReactNode;
  ratio?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn('stage', className)} style={ratio ? { aspectRatio: ratio } : undefined}>
      {children}
      {empty && <p className="stage-empty">{empty}</p>}
    </div>
  );
}

export function Stats({ children, className }: { children: React.ReactNode; className?: string }) {
  return <dl className={cn('grid grid-cols-3 gap-4', className)}>{children}</dl>;
}

export function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export interface Status {
  text: string;
  tone?: 'error';
}

export function StatusLine({ status, className }: { status: Status; className?: string }) {
  return (
    <p className={cn('status-line', className)} data-tone={status.tone} role="status">
      {status.text}
    </p>
  );
}

export const milliseconds = (value: number) => `${Math.round(value)} ms`;

/** Sizes a canvas to a picture and draws it. */
export function paint(canvas: HTMLCanvasElement, source: ImageBitmap | HTMLCanvasElement) {
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext('2d')!.drawImage(source, 0, 0);
}

export function clear(canvas: HTMLCanvasElement | null) {
  canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
}

/** The detected quad: blue with a white edge, so it reads on any photo. */
export function drawQuad(ctx: CanvasRenderingContext2D, corners: CornerPoints) {
  const points = [corners.topLeft, corners.topRight, corners.bottomRight, corners.bottomLeft];
  const unit = Math.min(ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((point, index) =>
    index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y),
  );
  ctx.closePath();
  ctx.fillStyle = 'rgba(40, 102, 244, 0.1)';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = unit / 110;
  ctx.stroke();
  ctx.strokeStyle = '#2866f4';
  ctx.lineWidth = unit / 200;
  ctx.stroke();
  for (const point of points) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, unit / 75, 0, Math.PI * 2);
    ctx.fillStyle = '#2866f4';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = unit / 260;
    ctx.stroke();
  }
  ctx.restore();
}

export function downloadCanvas(canvas: HTMLCanvasElement, name: string) {
  canvas.toBlob((blob) => blob && downloadBlob(blob, name), 'image/png');
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function fetchBlob(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.blob();
}
