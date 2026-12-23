import {
  CameraIcon,
  FilesIcon,
  MoveIcon,
  ScanLineIcon,
  SlidersHorizontalIcon,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from 'tactui/badge';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from 'tactui/card';
import { demos, type DemoSlug } from '@/demos/registry';

const icons: Record<DemoSlug, LucideIcon> = {
  basic: ScanLineIcon,
  playground: SlidersHorizontalIcon,
  batch: FilesIcon,
  'manual-corners': MoveIcon,
  webcam: CameraIcon,
};

/** One card per live example. Rendered on the server: it is only links. */
export function DemoGallery({ base, columns = 3 }: { base: string; columns?: 3 | 5 }) {
  return (
    <ul
      className={
        columns === 5
          ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'
          : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
      }
    >
      {demos.map((demo) => {
        const Icon = icons[demo.slug];
        return (
          <li key={demo.slug} className="flex">
            <a
              href={`${base}/examples/${demo.slug}`}
              className="group flex w-full rounded-[21px] outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
            >
              <Card className="w-full transition-[filter] duration-150 group-hover:brightness-[1.04]">
                <CardHeader>
                  <span className="icon-well mb-3">
                    <Icon />
                  </span>
                  <CardTitle>{demo.title}</CardTitle>
                  <CardDescription>{demo.description}</CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <Badge variant="secondary" className="mono">
                    {demo.api}
                  </Badge>
                </CardFooter>
              </Card>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
