import * as React from 'react';
import { FileImageIcon, ImageUpIcon, RotateCcwIcon } from 'lucide-react';
import { Button } from 'tactui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'tactui/card';
import {
  ModelMeter,
  Stage,
  StatusLine,
  type CornerPoints,
  type Status,
  fetchBlob,
  paint,
  useModelState,
  useScanner,
} from './shared';

type CornerName = keyof CornerPoints;
const NAMES: CornerName[] = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'];
const SPOKEN: Record<CornerName, string> = {
  topLeft: 'Top left corner',
  topRight: 'Top right corner',
  bottomRight: 'Bottom right corner',
  bottomLeft: 'Bottom left corner',
};

/** When nothing is detected: a quad a little inside the edges of the photo. */
function inset(width: number, height: number): CornerPoints {
  const m = Math.min(width, height) * 0.08;
  return {
    topLeft: { x: m, y: m, confidence: 1 },
    topRight: { x: width - m, y: m, confidence: 1 },
    bottomRight: { x: width - m, y: height - m, confidence: 1 },
    bottomLeft: { x: m, y: height - m, confidence: 1 },
  };
}

export function ManualCorners({ sample }: { sample: string }) {
  const photo = React.useRef<HTMLCanvasElement>(null);
  const preview = React.useRef<HTMLCanvasElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const picker = React.useRef<HTMLInputElement>(null);
  const bitmap = React.useRef<ImageBitmap | null>(null);
  const detected = React.useRef<CornerPoints | null>(null);
  const latest = React.useRef<CornerPoints | null>(null);
  const warping = React.useRef(false);
  const getScanner = useScanner();
  const { model, onProgress, markReady } = useModelState();
  const [size, setSize] = React.useState<{ width: number; height: number } | null>(null);
  const [corners, setCorners] = React.useState<CornerPoints | null>(null);
  const [hasPreview, setHasPreview] = React.useState(false);
  const [status, setStatus] = React.useState<Status>({
    text: 'Upload a photo or load the sample, then drag the corners.',
  });

  // Warps with the newest corners. While one warp runs, moves only update
  // `latest`; the loop picks it up, so drags never queue behind each other.
  const warp = React.useCallback(async () => {
    if (warping.current) return;
    warping.current = true;
    try {
      const scanner = await getScanner();
      while (latest.current && bitmap.current) {
        const target = latest.current;
        latest.current = null;
        try {
          const result = await scanner.extract(bitmap.current, target);
          if (result.output) {
            paint(preview.current!, result.output as HTMLCanvasElement);
            setHasPreview(true);
          }
        } catch (error) {
          // A quad that crosses itself has no flat page: keep the last one.
          if ((error as Error).name !== 'DegenerateQuadError') throw error;
        }
      }
    } catch (error) {
      setStatus({ text: `Error: ${(error as Error).message}`, tone: 'error' });
    } finally {
      warping.current = false;
    }
  }, [getScanner]);

  function place(next: CornerPoints) {
    setCorners(next);
    latest.current = next;
    void warp();
  }

  async function load(blob: Blob) {
    setStatus({ text: 'Detecting the corners…' });
    try {
      const image = await createImageBitmap(blob);
      bitmap.current?.close();
      bitmap.current = image;
      setSize({ width: image.width, height: image.height });
      paint(photo.current!, image);
      const scanner = await getScanner();
      const result = await scanner.scan(image, { mode: 'detect', onProgress });
      markReady();
      const found = result.success && result.corners ? result.corners : inset(image.width, image.height);
      detected.current = found;
      setStatus({
        text: result.success
          ? `Detected with confidence ${(result.confidence ?? 0).toFixed(2)}. Drag a corner to correct it.`
          : 'No document detected: place the corners yourself.',
      });
      place(found);
    } catch (error) {
      setStatus({ text: `Error: ${(error as Error).message}`, tone: 'error' });
    }
  }

  function move(name: CornerName, x: number, y: number) {
    if (!corners || !size) return;
    place({
      ...corners,
      [name]: {
        ...corners[name],
        x: Math.max(0, Math.min(size.width, x)),
        y: Math.max(0, Math.min(size.height, y)),
      },
    });
  }

  function drag(name: CornerName, event: React.PointerEvent) {
    if (!size || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = box.current!.getBoundingClientRect();
    move(
      name,
      ((event.clientX - rect.left) / rect.width) * size.width,
      ((event.clientY - rect.top) / rect.height) * size.height,
    );
  }

  function nudge(name: CornerName, event: React.KeyboardEvent) {
    if (!corners || !size) return;
    const step = Math.max(size.width, size.height) * (event.shiftKey ? 0.02 : 0.004);
    const delta = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[event.key];
    if (!delta) return;
    event.preventDefault();
    move(name, corners[name].x + delta[0]!, corners[name].y + delta[1]!);
  }

  return (
    <div className="grid gap-5">
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={() => picker.current?.click()}>
              <ImageUpIcon />
              Upload photo
            </Button>
            <Button variant="secondary" onClick={() => void fetchBlob(sample).then(load)}>
              <FileImageIcon />
              Load sample
            </Button>
            <Button
              variant="outline"
              disabled={!corners}
              onClick={() => detected.current && place(structuredClone(detected.current))}
            >
              <RotateCcwIcon />
              Reset corners
            </Button>
            <input
              ref={picker}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void load(file);
              }}
            />
          </div>
          <ModelMeter model={model} />
          <StatusLine status={status} />
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Photo: drag the four corners</CardTitle>
          </CardHeader>
          <CardContent>
            <Stage empty={!size && 'The photo, with a handle on each corner.'}>
              <div
                ref={box}
                className="stage-fit"
                style={{ '--ratio': size ? size.width / size.height : 4 / 3 } as React.CSSProperties}
              >
                <canvas ref={photo} />
                {size && corners && (
                  <>
                    <svg
                      className="hero-quad"
                      viewBox={`0 0 ${size.width} ${size.height}`}
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <polygon
                        points={NAMES.map((name) => `${corners[name].x},${corners[name].y}`).join(' ')}
                        style={{ strokeWidth: Math.max(size.width, size.height) / 260 }}
                      />
                    </svg>
                    {NAMES.map((name) => (
                      <button
                        key={name}
                        type="button"
                        className="corner-handle"
                        aria-label={`${SPOKEN[name]}. Move with the arrow keys.`}
                        style={{
                          left: `${(corners[name].x / size.width) * 100}%`,
                          top: `${(corners[name].y / size.height) * 100}%`,
                        }}
                        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
                        onPointerMove={(event) => drag(name, event)}
                        onKeyDown={(event) => nudge(name, event)}
                      />
                    ))}
                  </>
                )}
              </div>
            </Stage>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Flat preview</CardTitle>
          </CardHeader>
          {/* Beside the photo, the preview is as tall as the photo's card. */}
          <CardContent className="lg:flex lg:flex-1">
            <Stage className="lg:aspect-auto" empty={!hasPreview && 'What extract() returns for these corners.'}>
              <canvas ref={preview} />
            </Stage>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
