import { label, labelAttr, t, type Value } from '../../../i18n';
import { element } from '../../../ui/dom';
import { icon } from '../../../ui/icons';
import { SCALES, format, parse, rest, type Amount } from '../controls/number';
import { openPop, type PopRow } from '../../style-sources/menu';
import { glyph, type Glyph } from './glyphs';

export type FieldState = 'own' | 'inherited' | 'token' | 'unset';
export interface FieldRead { value: string; state: FieldState; shown: string; from: string; over?: string }
export type Styles = Record<string, string | null>;
export interface Mods { alt: boolean; shift: boolean }

export interface DesignHost {
  overlay: HTMLElement;
  read(key: string): FieldRead;
  write(styles: Styles): Promise<unknown>;
  live(key: string, value: string | null): void;
  settled(key: string): void;
  removeFromElement(keys: string[]): Promise<unknown>;
  run(action: () => unknown): Promise<void>;
}

export interface Synced { sync(): void }
export interface NumberField extends Synced { wrapper: HTMLElement; input: HTMLInputElement }

export interface FieldOptions {
  keywords?: readonly string[];
  integer?: boolean;
  plain?: boolean;
  placeholder?: string;
  icon?: Glyph;
  className?: string;
  read?(): FieldRead;
  write?(value: string | null, mods: Mods): Promise<unknown>;
  preview?(value: string | null, mods: Mods): string[];
  resetKeys?(): string[];
}

const DRAG = 3;
const PX_PER_STEP = 2;
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

export function scaleKey(key: string): string | null {
  if (SCALES[key]) return key;
  if (key === 'min-width') return 'width';
  if (key === 'min-height' || key === 'max-height') return 'height';
  if (key === 'column-gap' || key === 'row-gap') return 'gap';
  if (key === 'right') return 'left';
  if (key === 'bottom') return 'top';
  if (key.startsWith('padding-')) return 'padding';
  if (key.startsWith('margin-')) return 'margin';
  return null;
}

export function amountOf(key: string, text: string, integer = false): Amount | null {
  const trimmed = text.trim();
  if (integer) return /^[+-]?\d+$/.test(trimmed) ? { n: Number(trimmed), unit: '' } : null;
  const scale = scaleKey(key);
  return scale ? parse(scale, trimmed) : null;
}

export function describe(read: FieldRead): string {
  if (read.over) return `${t('The element\'s own value {0} wins over this token.', [read.over])} ${read.state === 'own' ? t('This token sets {0}.', [read.value]) : ''}`.trim();
  if (read.state === 'own') return t('Set here. Click the label to reset it.');
  if (read.state === 'inherited') return t('Inherited from {0}: {1}', [read.from, read.shown]);
  if (read.state === 'token') return t('From the token {0}: {1}', [read.from, read.shown]);
  return t('Not set');
}

function setState(node: HTMLElement, state: FieldState): void {
  if (node.dataset.state !== state) node.dataset.state = state;
}

export function overRow(host: DesignHost, now: FieldRead, keys: () => string[]): PopRow[] {
  return now.over ? [{ id: 'unset-element', label: 'Remove from element', hint: describe(now), run: () => host.run(() => host.removeFromElement(keys())) }] : [];
}

// A field the element itself sets while a token is edited: the label and value are marked and one button removes the element's value.
function overMark(host: DesignHost, wrapper: HTMLElement, keys: () => string[]): (now: FieldRead) => void {
  const button = element('button', 'fw-cf-over');
  button.type = 'button';
  button.hidden = true;
  button.append(icon('close'));
  labelAttr(button, 'title', 'Remove from element');
  labelAttr(button, 'aria-label', 'Remove from element');
  button.addEventListener('click', () => void host.run(() => host.removeFromElement(keys())));
  wrapper.append(button);
  return now => {
    const over = !!now.over;
    if (wrapper.hasAttribute('data-over') !== over) wrapper.toggleAttribute('data-over', over);
    if (button.hidden === over) button.hidden = !over;
  };
}

function setTitle(node: HTMLElement, text: string): void {
  if (node.title !== text) node.title = text;
}

// Opens the label's menu: what the value is and where it comes from, and Reset when it is set here.
function labelMenu(host: DesignHost, anchor: HTMLElement, english: string, read: () => FieldRead, keys: () => string[]): void {
  const now = read();
  const rows: PopRow[] = [{ id: 'reset', label: 'Reset', enabled: now.state === 'own', hint: describe(now), raw: false, run: () => host.run(() => host.write(Object.fromEntries(keys().map(key => [key, null])))) }, ...overRow(host, now, keys)];
  openPop([{ title: english, rows }], anchor, { host: host.overlay, className: 'fw-cf-pop' });
}

export interface Scrub {
  start(): Amount | null;
  key: string;
  integer?: boolean;
  show(text: string, mods: Mods): void;
  commit(text: string, mods: Mods): void;
  cancel(): void;
}

// Drag left or right (or up and down) on a label or a number to change it; a press without movement is a click.
export function scrubbable(node: HTMLElement, scrub: () => Scrub | null, click: (event: PointerEvent) => void): void {
  node.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    const work = scrub();
    const x = event.clientX, y = event.clientY, id = event.pointerId;
    let moving = false, last = '', base: Amount | null = null;
    const mods = (e: PointerEvent | KeyboardEvent): Mods => ({ alt: e.altKey, shift: e.shiftKey });
    const move = (e: PointerEvent): void => {
      if (e.pointerId !== id || !work) return;
      const distance = (e.clientX - x) - (e.clientY - y);
      if (!moving) {
        if (Math.abs(e.clientX - x) < DRAG && Math.abs(e.clientY - y) < DRAG) return;
        base = work.start();
        if (!base) return;
        moving = true;
        node.setPointerCapture(id);
        node.classList.add('is-scrubbing');
      }
      const steps = Math.round(distance / PX_PER_STEP);
      const scale = scaleKey(work.key);
      const span = scale ? SCALES[scale].units[base!.unit] : null;
      const size = work.integer ? 1 : span?.step ?? 1;
      const floor = work.integer ? -Infinity : scale ? SCALES[scale].floor : -Infinity;
      const ceiling = work.integer ? Infinity : scale ? SCALES[scale].ceiling : Infinity;
      const n = Math.min(ceiling, Math.max(floor, base!.n + steps * size));
      const digits = String(size).includes('.') ? String(size).split('.')[1].length : 0;
      const text = format(n, base!.unit, Math.max(digits, 0));
      if (text === last) return;
      last = text;
      work.show(text, mods(e));
    };
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      window.removeEventListener('keydown', key, true);
      if (moving) node.classList.remove('is-scrubbing');
      if (node.hasPointerCapture(id)) node.releasePointerCapture(id);
      if (e.type === 'pointercancel') { if (moving) work?.cancel(); return; }
      if (moving && last) work?.commit(last, mods(e));
      else if (!moving) click(e);
    };
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || !moving) return;
      e.preventDefault();
      e.stopPropagation();
      moving = false;
      last = '';
      work?.cancel();
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    window.addEventListener('keydown', key, true);
    if (work && !(event.target instanceof HTMLInputElement && document.activeElement === event.target)) event.preventDefault();
  });
}

export function makeLabel(english: string, icon?: Glyph): HTMLElement {
  const head = element('span', 'field-label fw-cf-label');
  head.tabIndex = 0;
  head.setAttribute('role', 'button');
  head.setAttribute('aria-haspopup', 'menu');
  if (icon) {
    const name = element('span', 'fw-cf-sr');
    label(name, english);
    head.append(glyph(icon), name);
  } else label(head, english);
  return head;
}

export function numberField(host: DesignHost, container: HTMLElement, english: string, key: string, options: FieldOptions = {}): NumberField {
  const wrapper = element('div', `field fw-cf${options.className ? ' ' + options.className : ''}`);
  wrapper.dataset.key = key;
  const head = makeLabel(english, options.icon);
  const boxed = element('span', 'fw-cf-box');
  const input = element('input', 'fw-cf-input');
  input.type = 'text';
  input.spellcheck = false;
  input.autocomplete = 'off';
  input.dataset.compact = key;
  labelAttr(input, 'aria-label', english);
  const unit = element('button', 'fw-cf-unit');
  unit.type = 'button';
  unit.tabIndex = -1;
  unit.setAttribute('aria-haspopup', 'menu');
  labelAttr(unit, 'title', 'Unit or keyword for {0}', [{ t: english }]);
  labelAttr(unit, 'aria-label', 'Unit or keyword for {0}', [{ t: english }]);
  boxed.append(input);
  if (!options.plain) boxed.append(unit);
  wrapper.append(head, boxed);
  container.append(wrapper);

  const read = (): FieldRead => options.read ? options.read() : host.read(key);
  const keys = (): string[] => options.resetKeys ? options.resetKeys() : [key];
  const markOver = overMark(host, wrapper, keys);
  const noMods: Mods = { alt: false, shift: false };
  const write = (value: string | null, mods: Mods = noMods): Promise<unknown> => options.write ? options.write(value, mods) : host.write({ [key]: value });
  const preview = (value: string | null, mods: Mods): string[] => {
    if (options.preview) return options.preview(value, mods);
    host.live(key, value);
    return [key];
  };
  let previewing: string[] = [];
  let typing = false;
  let stepping: string | null = null;

  const scale = scaleKey(key);
  const defaultUnit = scale ? SCALES[scale].unit : '';
  const amount = (text: string): Amount | null => amountOf(key, text, options.integer);
  const shownText = (text: string): string => {
    const found = amount(text);
    return found && found.unit !== '' && !options.integer ? String(found.n) : text;
  };
  const unitText = (text: string): string => {
    const found = amount(text);
    return found && found.unit ? found.unit.toUpperCase() : '\u2013';
  };
  const currentUnit = (): string => amount(read().value)?.unit ?? amount(read().shown)?.unit ?? defaultUnit;
  const settle = (keysShown: string[], work: Promise<unknown>): void => {
    void host.run(async () => { try { await work; } finally { for (const one of keysShown) host.settled(one); sync(); } });
  };
  const commit = (text: string | null, mods: Mods = noMods): void => {
    const shown = previewing;
    previewing = [];
    settle(shown, write(text, mods));
  };
  const typed = (): void => {
    typing = false;
    const raw = input.value.trim();
    const now = read();
    if (!raw) { if (now.state === 'own') commit(null); else sync(); return; }
    const text = NUMBER.test(raw) && scale && !options.integer && currentUnit() !== '' ? `${raw}${currentUnit()}` : raw;
    if (now.state === 'own' && text === now.value) { sync(); return; }
    commit(text);
  };
  input.addEventListener('input', () => { typing = true; });
  input.addEventListener('change', typed);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); typed(); input.select(); return; }
    if (event.key === 'Escape' && (typing || stepping !== null)) {
      event.preventDefault();
      event.stopPropagation();
      typing = false;
      stepping = null;
      for (const one of previewing) host.live(one, null);
      previewing = [];
      sync(true);
      return;
    }
    if ((event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || event.altKey || event.ctrlKey || event.metaKey) return;
    const now = read();
    const start = amount(stepping ?? (typing ? input.value : now.value || now.shown)) ?? (scale ? { n: rest(scale, currentUnit() || defaultUnit), unit: currentUnit() } : options.integer ? { n: 0, unit: '' } : null);
    if (!start) return;
    event.preventDefault();
    const size = options.integer ? 1 : scale ? SCALES[scale].units[start.unit]?.step ?? 1 : 1;
    const next = format(start.n + (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1) * size, start.unit, String(size).split('.')[1]?.length ?? 0);
    stepping = next;
    typing = false;
    input.value = shownText(next);
    previewing = preview(next, noMods);
  });
  input.addEventListener('keyup', event => {
    if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && stepping !== null) { const next = stepping; stepping = null; commit(next); }
  });
  input.addEventListener('blur', () => { if (stepping !== null) { const next = stepping; stepping = null; commit(next); } });

  const scrub = (): Scrub | null => {
    if (!scale && !options.integer) return null;
    return {
      key, integer: options.integer,
      start: () => { const now = read(); return amount(now.value) ?? amount(now.shown) ?? (scale ? { n: rest(scale, defaultUnit), unit: defaultUnit } : { n: 0, unit: '' }); },
      show: (text, mods) => { input.value = shownText(text); if (unit.textContent !== unitText(text)) unit.textContent = unitText(text); previewing = preview(text, mods); },
      commit: (text, mods) => commit(text, mods),
      cancel: () => { for (const one of previewing) host.live(one, null); previewing = []; sync(true); }
    };
  };
  scrubbable(head, scrub, () => labelMenu(host, head, english, read, keys));
  scrubbable(input, () => document.activeElement === input ? null : scrub(), () => { if (document.activeElement !== input) { input.focus(); input.select(); } });
  head.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); labelMenu(host, head, english, read, keys); } });

  unit.addEventListener('pointerdown', event => event.preventDefault());
  unit.addEventListener('click', () => {
    const rows: PopRow[] = [];
    const units = scale ? Object.keys(SCALES[scale].units).filter(Boolean) : [];
    const now = read();
    const base = amount(now.value) ?? amount(now.shown) ?? (scale ? { n: rest(scale, defaultUnit), unit: defaultUnit } : null);
    for (const choice of units) rows.push({ id: `u:${choice}`, label: choice.toUpperCase(), raw: true, checked: amount(now.value)?.unit === choice, run: () => base && commit(format(base.n, choice, 4)) });
    const words = (options.keywords || []).map(word => ({ id: `k:${word}`, label: word, raw: true, checked: now.value === word, run: () => commit(word) }));
    openPop([{ title: 'Units', rows }, { title: 'Keywords', rows: words }], unit, { host: host.overlay, className: 'fw-cf-pop', returnFocus: input });
  });

  function sync(force = false): void {
    const now = read();
    setState(wrapper, now.state);
    markOver(now);
    setTitle(head, describe(now));
    if (force || (document.activeElement !== input && !previewing.length && stepping === null)) {
      const next = now.state === 'own' ? shownText(now.value) : '';
      if (input.value !== next) input.value = next;
      typing = false;
    }
    const hold = now.state === 'own' ? '' : shownText(now.shown) || options.placeholder || '';
    if (input.placeholder !== hold) input.placeholder = hold;
    if (!previewing.length) {
      const text = unitText(now.state === 'own' ? now.value : now.shown);
      if (unit.textContent !== text) unit.textContent = text;
    }
  }
  return { wrapper, input, sync: () => sync() };
}

export interface Choice { value: string; label: string; values?: Value[]; glyph?: Glyph }

export function selectField(host: DesignHost, container: HTMLElement, english: string, key: string, choices: readonly Choice[], options: { read?(): FieldRead; write?(value: string | null): Promise<unknown>; className?: string } = {}): Synced & { wrapper: HTMLElement; select: HTMLSelectElement } {
  const wrapper = element('div', `field fw-cf fw-cf-select${options.className ? ' ' + options.className : ''}`);
  wrapper.dataset.key = key;
  const head = makeLabel(english);
  const select = element('select', 'fw-cf-input');
  select.dataset.compact = key;
  labelAttr(select, 'aria-label', english);
  const empty = element('option');
  empty.value = '';
  empty.dataset.noI18n = '';
  select.append(empty);
  for (const choice of choices) {
    const option = element('option');
    option.value = choice.value;
    if (choice.label === choice.value) { option.textContent = choice.value; option.dataset.noI18n = ''; } else label(option, choice.label, choice.values);
    select.append(option);
  }
  wrapper.append(head, select);
  container.append(wrapper);
  const read = (): FieldRead => options.read ? options.read() : host.read(key);
  const write = (value: string | null): Promise<unknown> => options.write ? options.write(value) : host.write({ [key]: value });
  select.addEventListener('change', () => void host.run(() => write(select.value || null)));
  scrubbable(head, () => null, () => labelMenu(host, head, english, read, () => [key]));
  head.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); labelMenu(host, head, english, read, () => [key]); } });
  const nameOf = (value: string): string => { const found = choices.find(choice => choice.value === value); return found && found.label !== found.value ? t(found.label, found.values) : value; };
  const markOver = overMark(host, wrapper, () => [key]);
  function sync(): void {
    const now = read();
    setState(wrapper, now.state);
    markOver(now);
    setTitle(head, describe(now));
    const own = now.state === 'own' ? now.value : '';
    if (own && !choices.some(choice => choice.value === own) && !select.querySelector(`option[data-extra]`)) {
      const extra = element('option');
      extra.dataset.extra = '';
      extra.dataset.noI18n = '';
      select.append(extra);
    }
    const extra = select.querySelector<HTMLOptionElement>('option[data-extra]');
    if (extra) {
      const keep = !!own && !choices.some(choice => choice.value === own);
      if (keep) { if (extra.value !== own) extra.value = own; if (extra.textContent !== own) extra.textContent = own; }
      if (extra.hidden === keep) extra.hidden = !keep;
    }
    const placeholder = now.state === 'own' ? '' : now.shown ? nameOf(now.shown) : '';
    if (empty.textContent !== placeholder) empty.textContent = placeholder;
    if (document.activeElement !== select && select.value !== own) select.value = own;
  }
  return { wrapper, select, sync };
}

export function toggleField(host: DesignHost, container: HTMLElement, english: string | null, key: string, choices: readonly Choice[], options: { read?(): FieldRead; write?(value: string | null): Promise<unknown>; className?: string } = {}): Synced & { wrapper: HTMLElement } {
  const wrapper = element('div', `field fw-cf fw-cf-toggles${options.className ? ' ' + options.className : ''}`);
  wrapper.dataset.key = key;
  const group = element('div', 'fw-cf-group');
  group.setAttribute('role', 'group');
  if (english) labelAttr(group, 'aria-label', english);
  const read = (): FieldRead => options.read ? options.read() : host.read(key);
  const write = (value: string | null): Promise<unknown> => options.write ? options.write(value) : host.write({ [key]: value });
  let head: HTMLElement | null = null;
  if (english) {
    head = makeLabel(english);
    const own = head;
    scrubbable(own, () => null, () => labelMenu(host, own, english, read, () => [key]));
    own.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); labelMenu(host, own, english, read, () => [key]); } });
    wrapper.append(own);
  }
  const buttons = choices.map(choice => {
    const node = element('button', 'fw-cf-toggle');
    node.type = 'button';
    node.dataset.value = choice.value;
    node.setAttribute('aria-pressed', 'false');
    labelAttr(node, 'title', choice.label);
    labelAttr(node, 'aria-label', choice.label);
    if (choice.glyph) node.append(glyph(choice.glyph));
    node.addEventListener('click', () => void host.run(() => write(node.classList.contains('is-on') ? null : choice.value || null)));
    group.append(node);
    return node;
  });
  wrapper.append(group);
  container.append(wrapper);
  const markOver = head ? overMark(host, wrapper, () => [key]) : (now: FieldRead): void => { if (wrapper.hasAttribute('data-over') !== !!now.over) wrapper.toggleAttribute('data-over', !!now.over); };
  function sync(): void {
    const now = read();
    setState(wrapper, now.state);
    markOver(now);
    if (head) setTitle(head, describe(now)); else setTitle(group, now.over ? describe(now) : '');
    const own = now.state === 'own' ? now.value : '';
    for (const node of buttons) {
      const value = node.dataset.value || '';
      const on = value ? own === value : false;
      const ghost = !own && !!value && now.shown === value;
      if (node.classList.contains('is-on') !== on) node.classList.toggle('is-on', on);
      if (node.classList.contains('is-inherited') !== ghost) node.classList.toggle('is-inherited', ghost);
      const pressed = String(on);
      if (node.getAttribute('aria-pressed') !== pressed) node.setAttribute('aria-pressed', pressed);
    }
  }
  return { wrapper, sync };
}
