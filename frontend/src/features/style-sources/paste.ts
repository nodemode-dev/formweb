import type { Site } from '../../types';
import { readSources } from './model';

export interface TokenClash { id: string; name: string }

function canon(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canon);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value as object).sort().map(key => [key, canon((value as Record<string, unknown>)[key])]));
  return value;
}

const look = (source: Record<string, unknown>): string => JSON.stringify(canon({ styles: source.styles ?? {}, breakpoints: source.breakpoints ?? {}, states: source.states ?? {} }));

// The tokens copied elements carry whose name this site already uses for a token with other values.
export function tokenClashes(site: Site, fragments: readonly Record<string, unknown>[]): TokenClash[] {
  const here = Object.values(readSources(site).sources);
  const out: TokenClash[] = [];
  const seen = new Set<string>();
  for (const fragment of fragments) {
    const carried = fragment.styleSources;
    if (!carried || typeof carried !== 'object') continue;
    for (const [id, raw] of Object.entries(carried as Record<string, Record<string, unknown>>)) {
      const name = typeof raw?.name === 'string' ? raw.name : '';
      const same = here.find(source => source.name.toLowerCase() === name.toLowerCase());
      if (!name || !same || seen.has(id) || look(same as unknown as Record<string, unknown>) === look(raw)) continue;
      seen.add(id);
      out.push({ id, name });
    }
  }
  return out;
}
