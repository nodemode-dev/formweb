import { element, keyed } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { labelAttr } from '../../i18n';
import { showContextMenu, type MenuEntry } from '../../ui/context-menu';
import '../../styles/effect-layers.css';

type Kind = 'functions' | 'shadows' | 'transitions';
interface Spec { kind: Kind; add: readonly (readonly [string, string])[] }
interface Layer { name: string; value: string }

const FILTERS = [
  ['blur', '4px'], ['brightness', '1.2'], ['contrast', '1.2'], ['drop-shadow', '0 4px 8px rgba(0, 0, 0, 0.25)'], ['grayscale', '1'],
  ['hue-rotate', '90deg'], ['invert', '1'], ['opacity', '0.8'], ['saturate', '1.5'], ['sepia', '1']
] as const;
const TRANSITION = '200ms ease';

export const LAYERED: Readonly<Record<string, Spec>> = {
  filter: { kind: 'functions', add: FILTERS },
  'backdrop-filter': { kind: 'functions', add: FILTERS },
  transform: { kind: 'functions', add: [['translate', '0px, 0px'], ['scale', '1'], ['rotate', '0deg'], ['skew', '0deg, 0deg']] },
  'box-shadow': { kind: 'shadows', add: [['', '0 1px 2px rgba(0, 0, 0, 0.1)'], ['', '0 4px 12px rgba(0, 0, 0, 0.15)'], ['', '0 12px 32px rgba(0, 0, 0, 0.2)'], ['', 'inset 0 2px 4px rgba(0, 0, 0, 0.15)']] },
  'text-shadow': { kind: 'shadows', add: [['', '0 1px 2px rgba(0, 0, 0, 0.3)'], ['', '0 2px 8px rgba(0, 0, 0, 0.4)'], ['', '0 0 12px currentColor']] },
  transition: { kind: 'transitions', add: ['all', 'opacity', 'transform', 'color', 'background-color', 'border-color', 'box-shadow', 'filter'].map(name => [name, TRANSITION] as const) }
};

function commas(text: string): string[] {
  const out: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) { out.push(text.slice(start, i).trim()); start = i + 1; }
  }
  out.push(text.slice(start).trim());
  return out.filter(Boolean);
}

function functions(text: string): Layer[] | null {
  const out: Layer[] = [];
  let i = 0;
  while (i < text.length) {
    while (text[i] === ' ') i++;
    if (i >= text.length) break;
    const head = /^[a-zA-Z][a-zA-Z0-9-]*\(/.exec(text.slice(i));
    if (!head) return null;
    let depth = 1, j = i + head[0].length;
    while (j < text.length && depth) { if (text[j] === '(') depth++; else if (text[j] === ')') depth--; j++; }
    if (depth) return null;
    out.push({ name: head[0].slice(0, -1), value: text.slice(i + head[0].length, j - 1).trim() });
    i = j;
  }
  return out;
}

export function parseLayers(kind: Kind, raw: string): Layer[] | null {
  const text = raw.trim();
  if (!text || text === 'none') return [];
  if (/var\(/i.test(text)) return null;
  if (kind === 'functions') return functions(text);
  const parts = commas(text);
  if (kind === 'shadows') return parts.map(value => ({ name: '', value }));
  return parts.map(part => { const at = part.search(/\s/); return at < 0 ? { name: part, value: '' } : { name: part.slice(0, at), value: part.slice(at + 1).trim() }; });
}

export function joinLayers(kind: Kind, layers: readonly Layer[]): string {
  if (kind === 'functions') return layers.map(layer => `${layer.name}(${layer.value})`).join(' ');
  if (kind === 'shadows') return layers.map(layer => layer.value).filter(Boolean).join(', ');
  return layers.map(layer => [layer.name, layer.value].filter(Boolean).join(' ')).join(', ');
}

export interface EffectLayersHost {
  fields: ReadonlyMap<string, HTMLInputElement | HTMLSelectElement>;
  overlay: HTMLElement;
}

export function installEffectLayers(host: EffectLayersHost): { sync(): void } {
  const syncs: (() => void)[] = [];
  for (const [key, field] of host.fields) {
    const spec = LAYERED[key];
    if (!spec || !(field instanceof HTMLInputElement)) continue;
    const wrapper = field.closest<HTMLElement>('.field');
    const head = wrapper?.querySelector<HTMLElement>(':scope > .field-label');
    if (!wrapper || !head) continue;
    const list = element('div', 'fw-fx-list');
    list.hidden = true;
    wrapper.append(list);
    wrapper.classList.add('has-fx');
    let layers: Layer[] = [];

    const commit = (next: Layer[]): void => {
      const text = joinLayers(spec.kind, next);
      if (field.value !== text) field.value = text;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const append = (name: string, value: string): void => {
      const current = field.value.trim();
      const parsed = parseLayers(spec.kind, current);
      if (parsed) { commit([...parsed, { name, value }]); return; }
      const added = joinLayers(spec.kind, [{ name, value }]);
      field.value = spec.kind === 'functions' ? `${current} ${added}` : `${current}, ${added}`;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };

    const add = element('button', 'fw-fx-add');
    add.type = 'button';
    add.dataset.fxAdd = key;
    add.append(icon('plus'));
    labelAttr(add, 'title', 'Add');
    labelAttr(add, 'aria-label', 'Add');
    add.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const entries: MenuEntry[] = spec.add.map(([name, value]) => ({ id: `fx:${name}:${value}`, label: name || value, raw: true, title: joinLayers(spec.kind, [{ name, value }]), run: () => append(name, value) }));
      showContextMenu(entries, add, { host: host.overlay, className: 'fw-kw-menu', returnFocus: field });
    });
    head.append(add);

    const sync = (): void => {
      const parsed = parseLayers(spec.kind, field.value);
      layers = parsed ?? [];
      const hide = !layers.length;
      if (list.hidden !== hide) list.hidden = hide;
      keyed(list, layers.map((layer, index) => ({ ...layer, index })), item => String(item.index), item => {
        const row = element('div', 'fw-fx-row');
        const name = element('span', 'fw-fx-name');
        name.dataset.noI18n = '';
        const value = element('input', 'fw-fx-value');
        value.type = 'text';
        value.spellcheck = false;
        const remove = element('button', 'fw-fx-remove');
        remove.type = 'button';
        remove.append(icon('minus'));
        labelAttr(remove, 'title', 'Remove');
        labelAttr(remove, 'aria-label', 'Remove');
        const at = (): number => Number(row.dataset.index);
        value.addEventListener('change', () => {
          const next = value.value.trim();
          commit(next ? layers.map((layer, index) => index === at() ? { ...layer, value: next } : layer) : layers.filter((_, index) => index !== at()));
        });
        value.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); value.blur(); } });
        remove.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); commit(layers.filter((_, index) => index !== at())); });
        row.append(name, value, remove);
        return row;
      }, (row, item) => {
        const index = String(item.index);
        if (row.dataset.index !== index) row.dataset.index = index;
        const name = row.children[0] as HTMLElement;
        const label = item.name || (spec.kind === 'shadows' ? (/\binset\b/.test(item.value) ? 'inset' : `#${item.index + 1}`) : '');
        if (name.textContent !== label) name.textContent = label;
        const value = row.children[1] as HTMLInputElement;
        if (document.activeElement !== value && value.value !== item.value) value.value = item.value;
        labelAttr(value, 'aria-label', '{0}: {1}', [{ t: 'Value' }, label]);
      });
    };
    syncs.push(sync);
    field.addEventListener('change', sync);
  }
  return { sync: () => { for (const sync of syncs) sync(); } };
}
