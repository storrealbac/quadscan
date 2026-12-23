import { getCollection } from 'astro:content';

const GROUP_ORDER = ['Introduction', 'Recipes', 'Reference'];

export interface DocLink {
  title: string;
  description?: string;
  href: string;
  id: string;
}

export interface DocGroup {
  heading: string;
  items: DocLink[];
}

/** The docs pages, grouped and ordered the way the sidebar lists them. */
export async function getDocGroups(base: string): Promise<DocGroup[]> {
  const entries = await getCollection('docs');
  const names = [...new Set(entries.map((entry) => entry.data.group))];
  const ordered = [
    ...GROUP_ORDER.filter((name) => names.includes(name)),
    ...names.filter((name) => !GROUP_ORDER.includes(name)),
  ];
  return ordered.map((heading) => ({
    heading,
    items: entries
      .filter((entry) => entry.data.group === heading)
      .sort((a, b) => a.data.order - b.data.order)
      .map((entry) => ({
        title: entry.data.title,
        description: entry.data.description,
        href: `${base}/docs/${entry.id}`,
        id: entry.id,
      })),
  }));
}
