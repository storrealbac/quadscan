import { FileCodeIcon, TerminalIcon } from 'lucide-react';
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from 'tactui/code-block';
import { Tabs, TabsContent, TabsList, TabsTrigger } from 'tactui/tabs';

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

/** The install command, one tab per package manager. Every panel is one line
 *  of code, so changing tab never changes the height of the block. */
export function InstallTabs() {
  return (
    <Tabs defaultValue="npm">
      <TabsList>
        {VARIANTS.map((v) => (
          <TabsTrigger key={v.id} value={v.id}>
            <span className="mono">{v.label}</span>
          </TabsTrigger>
        ))}
      </TabsList>

      {VARIANTS.map((v) => (
        <TabsContent key={v.id} value={v.id}>
          <CodeBlock>
            <CodeBlockHeader>
              <CodeBlockTitle>
                {v.id === 'cdn' ? <FileCodeIcon /> : <TerminalIcon />}
                {v.id === 'cdn' ? 'index.html' : 'terminal'}
              </CodeBlockTitle>
              <CodeBlockActions>
                <CodeBlockCopyButton value={v.cmd} />
              </CodeBlockActions>
            </CodeBlockHeader>
            <CodeBlockContent className="mono">
              <CodeBlockLine>
                {v.id !== 'cdn' && <span className="muted select-none">$ </span>}
                {v.cmd}
              </CodeBlockLine>
            </CodeBlockContent>
          </CodeBlock>
        </TabsContent>
      ))}
    </Tabs>
  );
}
