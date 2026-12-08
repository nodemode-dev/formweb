import type { Command, Site } from '../types';

/**
 * Variable collections with modes (issue #52). A collection names some of the site's tokens and gives them modes;
 * the first mode's values are the tokens themselves, the others live in `values`. An element can pick a mode per
 * collection, kept in design.modes, and the canvas and the export both turn a pick into a data-fw-mode-[collection]
 * attribute and one rule per mode. The engine validates and prunes; this module only reads and builds commands.
 */
export interface VariableMode { id: string; name: string }
export interface VariableCollection { name: string; modes: VariableMode[]; tokens: string[]; values?: Record<string, Record<string, string>>; system?: { light: string; dark: string } }
export type Collections = Record<string, VariableCollection>;
export type ModeChoices = Record<string, Record<string, string>>;

const ID = /^[A-Za-z0-9_-]{1,96}$/;
const bare = (name: string): string => name.replace(/^--/, '');

interface DesignShape { collections?: Collections; modes?: ModeChoices }
const design = (site: Site): DesignShape => ((site.extensions?.design || {}) as DesignShape);

export function readCollections(site: Site): Collections {
  const stored = design(site).collections || {};
  const out: Collections = {};
  for (const [id, collection] of Object.entries(stored)) {
    out[id] = { name: collection.name, modes: collection.modes.map(mode => ({ ...mode })), tokens: [...collection.tokens], values: Object.fromEntries(Object.entries(collection.values || {}).map(([mode, map]) => [mode, { ...map }])) };
    if (collection.system) out[id].system = { ...collection.system };
  }
  return out;
}

export function readModes(site: Site): ModeChoices {
  return Object.fromEntries(Object.entries(design(site).modes || {}).map(([id, choice]) => [id, { ...choice }]));
}

export function tokenValue(site: Site, name: string): string {
  return site.tokens[name] ?? site.tokens['--' + bare(name)] ?? site.tokens[bare(name)] ?? '';
}

/** The value a variable shows in a mode: the token itself in the first mode, else the mode's own value or the token. */
export function modeValue(site: Site, collection: VariableCollection, mode: string, name: string): string {
  if (collection.modes[0]?.id === mode) return tokenValue(site, name);
  const own = collection.values?.[mode]?.[name] ?? collection.values?.[mode]?.[bare(name)] ?? collection.values?.[mode]?.['--' + bare(name)];
  return own ?? tokenValue(site, name);
}

/** The collection a token belongs to, if any. */
export function owner(collections: Collections, name: string): string {
  return Object.keys(collections).find(id => collections[id].tokens.some(token => bare(token) === bare(name))) ?? '';
}

/** One rule per mode of every collection, as the exporter writes them. `root` is `:root` in a page and `body` on the canvas, whose tokens sit on the html element's own style. `safe` checks each declaration. */
export function modeCss(site: Site, root: string, safe: (name: string, value: string) => boolean): string {
  let css = '';
  for (const [id, collection] of Object.entries(readCollections(site))) {
    if (!ID.test(id) || !collection.modes.length) continue;
    const names = collection.tokens.filter(name => tokenValue(site, name) !== '');
    if (!names.length) continue;
    const block = (mode: string): string => names.map(name => [bare(name), modeValue(site, collection, mode, name)]).filter(([name, value]) => safe(name, value)).map(([name, value]) => `--${name}:${value};`).join('');
    for (const mode of collection.modes) if (ID.test(mode.id)) css += `[data-fw-mode-${id}="${mode.id}"]{${block(mode.id)}}\n`;
    const system = collection.system;
    if (system && ID.test(system.dark) && system.light === collection.modes[0].id) css += `@media (prefers-color-scheme:dark){${root}{${block(system.dark)}}}\n`;
  }
  return css;
}

/** The data-fw-mode attributes of one element. */
export function modeAttributes(site: Site, id: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [collection, mode] of Object.entries(design(site).modes?.[id] || {})) if (ID.test(collection) && ID.test(mode)) out['data-fw-mode-' + collection] = mode;
  return out;
}

export const collectionsCommand = (collections: Collections): Command => ({ command: 'design.set', params: { key: 'collections', value: Object.keys(collections).length ? collections : null } });
export const modesCommand = (modes: ModeChoices): Command => ({ command: 'design.set', params: { key: 'modes', value: Object.keys(modes).length ? modes : null } });

/** A free id from a name: lower case letters, digits and dashes, numbered when taken. */
export function freeId(name: string, taken: Iterable<string>, fallback: string): string {
  const used = new Set(taken);
  const base = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || fallback;
  let id = base, n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  return id;
}
