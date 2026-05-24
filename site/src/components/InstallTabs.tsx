import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const VARIANTS = [
  { id: 'npm', label: 'npm', cmd: 'npm install quadscan' },
  { id: 'pnpm', label: 'pnpm', cmd: 'pnpm add quadscan' },
  { id: 'yarn', label: 'yarn', cmd: 'yarn add quadscan' },
  { id: 'bun', label: 'bun', cmd: 'bun add quadscan' },
  {
    id: 'cdn',
    label: '<script>',
    cmd: '<script src="https://cdn.jsdelivr.net/npm/quadscan/dist/quadscan.iife.js"></script>',
  },
] as const;

const HELLO = `import { Quadscan } from 'quadscan';

const r = await Quadscan.scan(file, { mode: 'extract' });
console.log(r);
// { success, corners: { topLeft, topRight, bottomRight, bottomLeft },
//   output: HTMLCanvasElement, confidence, timings, ... }`;

function CopyBtn({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      type="button"
      aria-label="Copy"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className={cn(
        'inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] transition-colors',
        className,
      )}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </button>
  );
}

export function InstallTabs() {
  return (
    <div className="w-full">
      <Tabs defaultValue="npm">
        <TabsList>
          {VARIANTS.map((v) => (
            <TabsTrigger key={v.id} value={v.id}>
              <span className="font-mono">{v.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {VARIANTS.map((v) => (
          <TabsContent key={v.id} value={v.id}>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border)]">
                <span className="font-mono text-xs text-[var(--muted-foreground)]">
                  {v.id === 'cdn' ? 'index.html' : 'terminal'}
                </span>
                <CopyBtn text={v.cmd} />
              </div>
              <pre className="px-4 py-3 overflow-x-auto text-sm font-mono">
                <code>
                  {v.id !== 'cdn' && (
                    <span className="text-[var(--muted-foreground)] select-none">$ </span>
                  )}
                  {v.cmd}
                </code>
              </pre>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--card)] overflow-hidden relative group">
        <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border)]">
          <span className="font-mono text-xs text-[var(--muted-foreground)]">
            scan.ts
          </span>
          <CopyBtn text={HELLO} />
        </div>
        <pre className="px-4 py-3 overflow-x-auto text-sm font-mono leading-relaxed">
          <code>{HELLO}</code>
        </pre>
      </div>
    </div>
  );
}
