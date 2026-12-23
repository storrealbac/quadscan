import * as React from 'react';
import { MenuIcon, MoonIcon, SearchIcon, SunIcon } from 'lucide-react';
import { Button, buttonVariants } from 'tactui/button';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from 'tactui/command';
import { Kbd } from 'tactui/kbd';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from 'tactui/sheet';
import { ToggleGroup, ToggleGroupItem } from 'tactui/toggle-group';

export interface LinkItem {
  label: string;
  hint?: string;
  href: string;
}

export interface LinkGroup {
  heading: string;
  items: LinkItem[];
}

interface Props {
  /** What the search finds: pages, their sections, and the examples. */
  search: LinkGroup[];
  /** What the phone menu lists. */
  menu: LinkGroup[];
  /** The path of this page, to mark it in the menu. */
  current: string;
  github: string;
}

type Theme = 'light' | 'dark';

// The theme lives in a class on <html>, set before paint by Base.astro.
const themeListeners = new Set<() => void>();
function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  return () => themeListeners.delete(listener);
}
function readTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}
function writeTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // Private mode, or storage is full: the choice lasts for this page.
  }
  for (const listener of themeListeners) listener();
}

const never = () => () => {};
const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** A result matches when its title or its page contains every word typed. */
function matches(_value: string, search: string, keywords?: string[]) {
  const text = (keywords ?? []).join(' ').toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word))
    ? 1
    : 0;
}

function ThemeToggle() {
  const theme = React.useSyncExternalStore(subscribeTheme, readTheme, () => 'dark' as Theme);
  return (
    <ToggleGroup
      size="sm"
      aria-label="Theme"
      value={[theme]}
      onValueChange={(value) => {
        const next = value[0] as Theme | undefined;
        if (next) writeTheme(next);
      }}
    >
      <ToggleGroupItem value="light" aria-label="Light mode">
        <SunIcon />
      </ToggleGroupItem>
      <ToggleGroupItem value="dark" aria-label="Dark mode">
        <MoonIcon />
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

function GitHubMark() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

/** The right side of the header: search, GitHub, theme, and the phone menu. */
export function HeaderTools({ search, menu, current, github }: Props) {
  const [searching, setSearching] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const apple = React.useSyncExternalStore(never, isApple, () => false);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setSearching((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        className="search-trigger max-lg:hidden"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setSearching(true)}
      >
        <SearchIcon />
        <span>Search docs…</span>
        <Kbd>{apple ? '⌘ K' : 'Ctrl K'}</Kbd>
      </button>
      <Button
        variant="ghost"
        size="icon-sm"
        className="lg:hidden"
        aria-label="Search"
        onClick={() => setSearching(true)}
      >
        <SearchIcon />
      </Button>

      <a
        href={github}
        target="_blank"
        rel="noreferrer"
        aria-label="GitHub repository"
        data-slot="button"
        className={buttonVariants({ variant: 'ghost', size: 'icon-sm', className: 'max-sm:hidden' })}
      >
        <GitHubMark />
      </a>

      <div className="max-md:hidden">
        <ThemeToggle />
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetTrigger
          render={
            <Button variant="outline" size="icon-sm" className="md:hidden" aria-label="Menu">
              <MenuIcon />
            </Button>
          }
        />
        <SheetContent side="right" className="w-[min(320px,88vw)]">
          <SheetHeader>
            <SheetTitle>quadscan</SheetTitle>
            <SheetDescription>Docs, examples and source.</SheetDescription>
          </SheetHeader>
          <nav aria-label="Site" className="grid gap-5 overflow-y-auto px-4 pb-4">
            {menu.map((group) => (
              <section key={group.heading}>
                <h2 className="side-heading">{group.heading}</h2>
                <ul className="grid gap-0.5">
                  {group.items.map((item) => {
                    const active = item.href === current;
                    return (
                      <li key={item.href}>
                        <a
                          href={item.href}
                          data-slot="button"
                          aria-current={active ? 'page' : undefined}
                          className={buttonVariants({
                            variant: active ? 'outline' : 'ghost',
                            size: 'sm',
                            className: 'side-item',
                          })}
                        >
                          {item.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            <div className="flex items-center justify-between gap-3 px-3">
              <span className="muted text-[13px] font-medium">Theme</span>
              <ThemeToggle />
            </div>
          </nav>
        </SheetContent>
      </Sheet>

      <CommandDialog
        open={searching}
        onOpenChange={setSearching}
        title="Search"
        description="Search the docs and the examples."
      >
        <Command filter={matches}>
          <CommandInput placeholder="Search docs and examples…" />
          <CommandList>
            <CommandEmpty>Nothing found.</CommandEmpty>
            {search.map((group) => (
              <CommandGroup key={group.heading} heading={group.heading}>
                {group.items.map((item) => (
                  <CommandItem
                    key={item.href}
                    value={item.href}
                    keywords={[item.label, item.hint ?? '']}
                    onSelect={() => {
                      setSearching(false);
                      window.location.href = item.href;
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.hint && (
                      <span className="muted shrink-0 pl-3 text-xs">{item.hint}</span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
