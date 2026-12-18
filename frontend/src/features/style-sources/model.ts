import type { Site, SiteNode } from '../../types';

export const STATES = [':hover', ':focus-visible', ':focus-within', ':active'] as const;
export const PSEUDOS = ['::before', '::after'] as const;
export type StyleState = typeof STATES[number] | typeof PSEUDOS[number];
export const ALL_STATES: readonly StyleState[] = [...STATES, ...PSEUDOS];

export type Styles = Record<string, string>;
export interface StyleSet { styles?: Styles; breakpoints?: Record<string, Styles> }
export interface StyleSource extends StyleSet { name: string; locked?: boolean; states?: Partial<Record<StyleState, StyleSet>> }
export interface SourcesData {
  sources: Record<string, StyleSource>;
  uses: Record<string, string[]>;
  localStates: Record<string, Partial<Record<StyleState, StyleSet>>>;
}

const EMPTY: SourcesData = { sources: {}, uses: {}, localStates: {} };

export function readSources(site: Site): SourcesData {
  const design = site.extensions?.design as Partial<SourcesData> | undefined;
  if (!design || (!design.sources && !design.uses && !design.localStates)) return EMPTY;
  return { sources: design.sources || {}, uses: design.uses || {}, localStates: design.localStates || {} };
}

// An element's tokens: its own list, or for a linked instance without one, the list of the element it copies (as the export does).
export function usesOf(site: Site, node: SiteNode | undefined): string[] {
  if (!node) return [];
  const data = readSources(site);
  const list = data.uses[node.id] ?? (node.componentSourceId ? data.uses[node.componentSourceId] : undefined) ?? [];
  return list.filter(id => !!data.sources[id]);
}

// The breakpoints whose values apply at `scope`, widest first: the full-width ones, then every one at least as wide as the picked one.
export function cascadeIds(site: Site, scope: string): string[] {
  const picked = site.breakpoints.find(breakpoint => breakpoint.id === scope);
  return [...site.breakpoints].filter(breakpoint => breakpoint.maxWidth === 100000 || (picked !== undefined && breakpoint.maxWidth >= picked.maxWidth)).sort((a, b) => b.maxWidth - a.maxWidth).map(breakpoint => breakpoint.id);
}

export function effective(set: StyleSet | undefined, site: Site, scope: string): Styles {
  const out: Styles = { ...(set?.styles || {}) };
  if (!set) return out;
  for (const id of cascadeIds(site, scope)) Object.assign(out, set.breakpoints?.[id]);
  return out;
}

export function tokenStyles(site: Site, node: SiteNode | undefined, scope: string): Styles {
  const data = readSources(site);
  const out: Styles = {};
  for (const id of usesOf(site, node)) Object.assign(out, effective(data.sources[id], site, scope));
  return out;
}

// The canvas draws an element's own styles inline, so state rules carry !important to sit above them the way the
// exported state selectors (higher specificity) sit above element rules. Tokens come first, the element's own last.
export function stateCss(site: Site, scope: string, safe: (name: string, content: string) => boolean): string {
  const data = readSources(site);
  if (!Object.keys(data.sources).length && !Object.keys(data.localStates).length) return '';
  let css = '';
  for (const node of Object.values(site.nodes)) {
    const list = usesOf(site, node);
    const own = data.localStates[node.id];
    if (!list.length && !own) continue;
    for (const state of ALL_STATES) {
      const merged: Styles = {};
      for (const id of list) Object.assign(merged, effective(data.sources[id]?.states?.[state], site, scope));
      Object.assign(merged, effective(own?.[state], site, scope));
      const body = Object.entries(merged).filter(([name, content]) => safe(name, content)).map(([name, content]) => `${name}:${content}!important;`).join('');
      if (body) css += `[data-fw-id="${node.id.replace(/["\\]/g, '')}"]${state}{${body}}\n`;
    }
  }
  return css;
}
