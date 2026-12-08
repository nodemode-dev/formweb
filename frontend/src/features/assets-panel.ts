import type { EditorState } from '../types';
import { element, keyed, text } from '../ui/dom';
import { label, labelAttr, t } from '../i18n';
import { readCollections } from './variable-modes';
import '../styles/inspect.css';

/**
 * Assets (issue #52): the site's reusable things in one list beside the layers. Colors are the color tokens (with their
 * collection when they are variables): a click fills the selected element with var(--name), Shift+click sets its text
 * color. Text styles apply the preset, components insert an instance, variables open the Variables window, and images
 * are the uploaded pictures, inserted at their size. The panel reads the site and the asset list; every change goes
 * through the editor's own actions.
 */
type Asset = { id: string; url: string; mime: string; name: string };
type Item = { id: string; name: string; meta: string; swatch?: string; thumb?: string; run: (event: MouseEvent) => void; title: string };
type Hooks = {
  state: () => EditorState;
  fill: (value: string, text: boolean) => Promise<unknown>;
  textStyle: (name: string) => Promise<unknown>;
  component: (id: string) => Promise<unknown>;
  image: (url: string, name: string) => Promise<unknown>;
  variables: () => void;
  assets: () => Promise<{ assets: Asset[] }>;
  assetUrl: (url: string) => string;
  status: (message: string, error?: boolean) => void;
};

const COLOR = /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|oklch\(|oklab\(|color\(|transparent$)/i;

export class AssetsPanel {
  readonly element = element('div', 'fw-assets');
  private search = element('input');
  private groups = new Map<string, { block: HTMLElement; list: HTMLElement }>();
  private images: Asset[] = [];

  constructor(private hooks: Hooks) {
    this.element.hidden = true;
    this.search.type = 'search';
    labelAttr(this.search, 'placeholder', 'Search assets');
    labelAttr(this.search, 'aria-label', 'Search assets');
    this.search.addEventListener('input', () => this.update(this.hooks.state()));
    this.element.append(this.search);
    for (const [id, english] of [['colors', 'Colors'], ['text', 'Text styles'], ['components', 'Components'], ['variables', 'Variables'], ['images', 'Images']] as const) {
      const block = element('div', 'fw-assets-group');
      const title = element('div', 'fw-inspect-title');
      label(title, english);
      const list = element('div', 'fw-assets-group');
      block.append(title, list);
      this.groups.set(id, { block, list });
      this.element.append(block);
    }
  }

  setVisible(on: boolean): void {
    if (this.element.hidden === !on) return;
    this.element.hidden = !on;
    if (on) {
      try { this.update(this.hooks.state()); } catch { return; }
      void this.hooks.assets().then(result => { this.images = result.assets.filter(asset => asset.mime.startsWith('image/')); this.update(this.hooks.state()); }, () => undefined);
    }
  }

  private act(work: () => Promise<unknown>, done: string): void {
    void work().then(() => this.hooks.status(done), error => this.hooks.status(error instanceof Error ? error.message : String(error), true));
  }

  update(next: EditorState): void {
    if (this.element.hidden) return;
    const site = next.site;
    const query = this.search.value.trim().toLowerCase();
    const keep = (item: Item): boolean => !query || item.name.toLowerCase().includes(query);
    const collections = readCollections(site);
    const owner = (name: string): string => Object.values(collections).find(c => c.tokens.some(tok => tok.replace(/^--/, '') === name))?.name ?? '';
    const colors: Item[] = Object.entries(site.tokens).map(([raw, value]) => ({ name: raw.replace(/^--/, ''), value })).filter(entry => COLOR.test(entry.value.trim()))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(entry => ({ id: entry.name, name: entry.name, meta: owner(entry.name) || entry.value, swatch: entry.value, title: t('Click to fill the selected element, Shift+click for its text color'), run: event => this.act(() => this.hooks.fill(`var(--${entry.name})`, event.shiftKey), t('{0} applied.', [entry.name])) }));
    const presets = Object.keys(((site.extensions?.design as { textPresets?: Record<string, unknown> } | undefined)?.textPresets) || {}).sort();
    const styles: Item[] = presets.map(name => ({ id: name, name, meta: '', title: t('Apply to the selected element'), run: () => this.act(() => this.hooks.textStyle(name), t('{0} applied.', [name])) }));
    const components: Item[] = Object.values(site.components).sort((a, b) => a.name.localeCompare(b.name)).map(component => ({ id: component.id, name: component.name, meta: '', title: t('Insert into the selected element'), run: () => this.act(() => this.hooks.component(component.id), t('{0} inserted.', [component.name])) }));
    const variables: Item[] = Object.entries(collections).map(([id, collection]) => ({ id, name: collection.name, meta: t('{0} variables, {1} modes', [collection.tokens.length, collection.modes.length]), title: t('Open the Variables window'), run: () => this.hooks.variables() }));
    const images: Item[] = this.images.map(asset => ({ id: asset.id, name: asset.name, meta: '', thumb: this.hooks.assetUrl(asset.url), title: t('Insert into the selected element'), run: () => this.act(() => this.hooks.image(asset.url, asset.name), t('{0} inserted.', [asset.name])) }));
    const all: Record<string, Item[]> = { colors, text: styles, components, variables, images };
    for (const [id, items] of Object.entries(all)) {
      const group = this.groups.get(id)!;
      const shown = items.filter(keep);
      group.block.hidden = !shown.length;
      keyed(group.list, shown, item => item.id, () => {
        const row = element('button', 'fw-assets-row');
        row.type = 'button';
        row.append(element('span', 'fw-assets-swatch'), element('span', 'fw-assets-name'), element('span', 'fw-assets-meta'));
        row.addEventListener('click', event => { const item = (row as HTMLElement & { item?: Item }).item; item?.run(event); });
        return row;
      }, (row, item) => {
        (row as HTMLElement & { item?: Item }).item = item;
        const mark = row.children[0] as HTMLElement;
        if (item.thumb) {
          if (!(mark instanceof HTMLImageElement)) { const thumb = element('img', 'fw-assets-thumb'); thumb.alt = ''; thumb.loading = 'lazy'; thumb.decoding = 'async'; mark.replaceWith(thumb); }
          const thumb = row.children[0] as HTMLImageElement;
          if (thumb.getAttribute('src') !== item.thumb) thumb.src = item.thumb;
        } else {
          mark.classList.toggle('fw-assets-swatch', !!item.swatch);
          const background = item.swatch && CSS.supports('color', item.swatch) ? item.swatch : '';
          if (mark.style.background !== background) mark.style.background = background;
        }
        text(row.children[1] as HTMLElement, item.name);
        text(row.children[2] as HTMLElement, item.meta);
        if (row.title !== item.title) row.title = item.title;
      });
    }
  }
}
