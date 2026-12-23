import * as React from 'react';
import { CameraIcon, DownloadIcon, ScanLineIcon, SquareIcon } from 'lucide-react';
import { Badge } from 'tactui/badge';
import { Button } from 'tactui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from 'tactui/card';
import {
  Stage,
  Stat,
  Stats,
  StatusLine,
  type Status,
  clear,
  downloadCanvas,
  drawQuad,
  milliseconds,
  paint,
  useScanner,
} from './shared';

type Camera = 'off' | 'starting' | 'on';

/** How often a frame is sent to the model, in milliseconds. */
const INTERVAL = 400;

export function Webcam() {
  const video = React.useRef<HTMLVideoElement>(null);
  const overlay = React.useRef<HTMLCanvasElement>(null);
  const shot = React.useRef<HTMLCanvasElement>(null);
  const stream = React.useRef<MediaStream | null>(null);
  const timer = React.useRef<number | null>(null);
  const busy = React.useRef(false);
  const frames = React.useRef<number[]>([]);
  const getScanner = useScanner();
  const [camera, setCamera] = React.useState<Camera>('off');
  const [status, setStatus] = React.useState<Status>({ text: 'The camera is off.' });
  const [numbers, setNumbers] = React.useState({ frame: '-', confidence: '-', inference: '-' });
  const [captured, setCaptured] = React.useState(false);

  const stop = React.useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    for (const track of stream.current?.getTracks() ?? []) track.stop();
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    clear(overlay.current);
    frames.current = [];
    setCamera('off');
    setNumbers({ frame: '-', confidence: '-', inference: '-' });
    setStatus({ text: 'The camera is off.' });
  }, []);

  React.useEffect(() => stop, [stop]);

  async function tick() {
    const view = video.current;
    if (busy.current || !view || view.readyState < 2) return;
    busy.current = true;
    try {
      const scanner = await getScanner();
      const started = performance.now();
      const result = await scanner.scan(view, { mode: 'detect', minDetectionConfidence: 0.3 });
      frames.current = [...frames.current.slice(-7), performance.now() - started];
      const mean = frames.current.reduce((a, b) => a + b, 0) / frames.current.length;
      const inference = result.timings.find((timing) => timing.step === 'inference');

      const ctx = overlay.current!.getContext('2d')!;
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      if (result.success && result.corners) drawQuad(ctx, result.corners);
      setNumbers({
        frame: milliseconds(mean),
        confidence: result.success ? (result.confidence ?? 0).toFixed(2) : '-',
        inference: inference ? milliseconds(inference.ms) : '-',
      });
    } catch (error) {
      console.error(error);
    } finally {
      busy.current = false;
    }
  }

  async function start() {
    setCamera('starting');
    setStatus({ text: 'Asking for the camera…' });
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser gives no camera access here.');
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      const view = video.current!;
      view.srcObject = stream.current;
      await view.play();
      overlay.current!.width = view.videoWidth;
      overlay.current!.height = view.videoHeight;

      setStatus({ text: 'Loading the model (4.5 MB, once)…' });
      await (await getScanner()).initialize();
      setCamera('on');
      setStatus({ text: 'Detecting. Hold a document in front of the camera.' });
      timer.current = window.setInterval(() => void tick(), INTERVAL);
    } catch (error) {
      stop();
      setStatus({ text: `Error: ${(error as Error).message}`, tone: 'error' });
    }
  }

  async function capture() {
    try {
      const result = await (await getScanner()).scan(video.current!, { mode: 'extract' });
      if (!result.success || !result.output) {
        setStatus({ text: 'No document in view: nothing to capture.', tone: 'error' });
        return;
      }
      paint(shot.current!, result.output as HTMLCanvasElement);
      setCaptured(true);
      setStatus({ text: 'Captured. The camera keeps detecting.' });
    } catch (error) {
      setStatus({ text: `Error: ${(error as Error).message}`, tone: 'error' });
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card>
        <CardHeader className="min-h-9 content-center">
          <CardTitle className="flex items-center gap-2.5">
            Camera
            <Badge variant={camera === 'on' ? 'default' : 'secondary'} className="w-[74px]">
              {camera === 'on' ? 'Live' : camera === 'starting' ? 'Starting' : 'Off'}
            </Badge>
          </CardTitle>
          <CardAction className="flex gap-2">
            <Button size="sm" disabled={camera !== 'off'} onClick={() => void start()}>
              <CameraIcon />
              Start
            </Button>
            <Button size="sm" variant="outline" disabled={camera === 'off'} onClick={stop}>
              <SquareIcon />
              Stop
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Stage className="!bg-black" empty={camera === 'off' && 'Press Start. No frame leaves this page.'}>
            <video ref={video} autoPlay playsInline muted />
            <canvas ref={overlay} />
          </Stage>
          <Stats>
            <Stat label="Per frame" value={numbers.frame} />
            <Stat label="Confidence" value={numbers.confidence} />
            <Stat label="Inference" value={numbers.inference} />
          </Stats>
          <StatusLine status={status} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="min-h-9 content-center">
          <CardTitle>Captured page</CardTitle>
          <CardAction className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={camera !== 'on'} onClick={() => void capture()}>
              <ScanLineIcon />
              Capture
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Download PNG"
              disabled={!captured}
              onClick={() => downloadCanvas(shot.current!, 'quadscan.png')}
            >
              <DownloadIcon />
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="lg:flex lg:flex-1">
          <Stage className="lg:aspect-auto" empty={!captured && 'Capture flattens the document the camera sees.'}>
            <canvas ref={shot} />
          </Stage>
        </CardContent>
      </Card>
    </div>
  );
}
