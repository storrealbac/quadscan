import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** shadcn's class-name helper: merges tailwind utility classes correctly. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Prepend the configured base path to an internal URL.
 *
 * Astro injects `BASE_URL` at build time (e.g. `/quadscan/`). For internal
 * links we need `/quadscan/docs/getting-started` not `/docs/getting-started`.
 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}
