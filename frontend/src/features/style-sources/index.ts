import { command } from '../../api';
import { label, labelAttr, t } from '../../i18n';
import { element, keyed, text } from '../../ui/dom';
import { icon } from '../../ui/icons';
import type { EditorState, Site, SiteNode } from '../../types';
import type { FieldRead } from '../inspector/design';
import { glyph } from '../inspector/design/glyphs';
import { closePop, openPop, place, type PopGroup, type PopRow } from './menu';
import { ALL_STATES, PSEUDOS, STATES, cascadeIds, effective, readSources, tokenStyles, usesOf, type StyleSet, type StyleState, type Styles } from './model';
import '../../styles/style-sources.css';

export interface SourcesHost {
  pane: HTMLElement;
  section(container: HTMLElement, title: string, hint?: string): HTMLElement;
  overlay: HTMLElement;
  state(): EditorState | undefined;
  node(): SiteNode;
  breakpoint(): string;
  run(action: () => unknown): Promise<void>;
  status(message: string, error?: boolean): void;
  nodePatch(patch: Record<string, unknown>): Promise<EditorState>;
  refresh(): void;
}

export interface SourcesKit {
  block: HTMLElement;
  sync(): void;
  read(key: string): FieldRead;
  own(key: string): string;
  ownMap(): Styles;
  inherited(key: string): string;
  write(styles: Record<string, string | null>): Promise<EditorState>;
  removeFromElement(keys: string[]): Promise<EditorState>;
  clearBreakpoint(): Promise<EditorState>;
  canClearBreakpoint(): boolean;
  scope(): string;
  parent(key: string): string;
}

interface Target { source: string; state: StyleState | '' }
interface Chip { id: string; name: string; locked: boolean; local: boolean }

const BASE = 'desktop';
const HINTS = {
  rename: 'Change the name of this token to better describe its purpose.',
  duplicate: 'Make a copy of this token and use the copy on this element instead.',
  copy: 'Copy this source\'s styles to paste elsewhere.',
  lock: 'Protect this token from changes, renaming and deletion.',
  unlock: 'Allow changes to this token again.',
  detach: 'Copy this token\'s styles into the element\'s own styles and stop using the token.',
  remove: 'Stop using this token on this element. The token stays in the site.',
  left: 'Move this token earlier. When two tokens set the same property, the later one wins.',
  right: 'Move this token later, so it wins over the tokens before it.',
  remove_site: 'Delete this token from the site and from every element that uses it.',
  convert: 'Move this element\'s own styles into a new token you can reuse.',
  clear: 'Remove every style set on this element itself, in all breakpoints and states.',
  state: 'Edit the styles this source has while the element is in this state.',
  pseudo: 'Edit a box drawn before or after the element\'s content. It needs a content value, such as "".'
};

export function installStyleSources(host: SourcesHost): SourcesKit {
  let target: Target = { source: '', state: '' };
  let targetNode = '';
  let renaming = '';
  const block = host.section(host.pane, 'Style sources');
  block.classList.add('fw-ss');
  const bar = element('div', 'fw-ss-bar');
  bar.setAttribute('role', 'group');
  labelAttr(bar, 'aria-label', 'Style sources');
  const chips = element('div', 'fw-ss-chips');
  const input = element('input', 'fw-ss-input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.maxLength = 64;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', 'fw-ss-suggest');
  labelAttr(input, 'placeholder', 'Add or create a token');
  labelAttr(input, 'aria-label', 'Add or create a token');
  bar.append(chips, input);
  const note = element('p', 'micro fw-ss-note');
  block.append(bar, note);

  const site = (): Site => host.state()!.site;
  const node = (): SiteNode => host.node();
  const scope = (): string => host.breakpoint();
  const data = () => readSources(site());
  const nameOf = (id: string): string => id ? data().sources[id]?.name ?? id : t('Local');
  const bpName = (id: string): string => site().breakpoints.find(b => b.id === id)?.name ?? id;
  const baseName = (): string => bpName(site().breakpoints.find(b => b.id === BASE || b.maxWidth === 100000)?.id ?? BASE);
  const at = (set: StyleSet | undefined, where: string): Styles | undefined => where === BASE ? set?.styles : set?.breakpoints?.[where];
  const baseSet = (source: string): StyleSet | undefined => {
    if (source) return data().sources[source];
    const current = node();
    return { styles: current.styles, breakpoints: current.breakpoints };
  };
  const setOf = (wanted: Target): StyleSet | undefined => {
    if (!wanted.state) return baseSet(wanted.source);
    return wanted.source ? data().sources[wanted.source]?.states?.[wanted.state] : data().localStates[node().id]?.[wanted.state];
  };
  const hasStyles = (set: StyleSet | undefined): boolean => !!set && (!!Object.keys(set.styles || {}).length || Object.values(set.breakpoints || {}).some(map => !!Object.keys(map).length));

  const elementSet = (): StyleSet | undefined => target.state ? data().localStates[node().id]?.[target.state] : baseSet('');
  const overOf = (key: string): string => target.source ? effective(elementSet(), site(), scope())[key] || '' : '';
  function read(key: string): FieldRead {
    const found = readTarget(key);
    const over = host.state() ? overOf(key) : '';
    return over ? { ...found, over } : found;
  }
  function removeFromElement(keys: string[]): Promise<EditorState> {
    const set = elementSet();
    const styles: Record<string, null> = {};
    const breakpoints: Record<string, Record<string, null>> = {};
    for (const key of keys) {
      if (set?.styles?.[key]) styles[key] = null;
      for (const id of cascadeIds(site(), scope())) if (set?.breakpoints?.[id]?.[key]) (breakpoints[id] ??= {})[key] = null;
    }
    const patch = { ...(Object.keys(styles).length ? { styles } : {}), ...(Object.keys(breakpoints).length ? { breakpoints } : {}) };
    if (target.state) return command('stylesource.local', { node: node().id, state: target.state, patch });
    return host.nodePatch(patch);
  }
  function readTarget(key: string): FieldRead {
    if (!host.state()) return { value: '', state: 'unset', shown: '', from: '' };
    const where = scope();
    const set = setOf(target);
    const own = at(set, where)?.[key];
    if (own) return { value: own, state: 'own', shown: own, from: '' };
    let found = '', from = '';
    if (where !== BASE) {
      if (set?.styles?.[key]) { found = set.styles[key]; from = baseName(); }
      for (const id of cascadeIds(site(), where)) {
        if (id === where) continue;
        const value = set?.breakpoints?.[id]?.[key];
        if (value) { found = value; from = bpName(id); }
      }
    }
    if (found) return { value: '', state: 'inherited', shown: found, from };
    if (target.state) {
      const base = effective(baseSet(target.source), site(), where)[key];
      if (base) return { value: '', state: 'inherited', shown: base, from: nameOf(target.source) };
    }
    if (!target.source && !target.state) {
      const sources = data().sources;
      let token = '', value = '';
      for (const id of usesOf(site(), node())) { const one = effective(sources[id], site(), where)[key]; if (one) { token = id; value = one; } }
      if (value) return { value: '', state: 'token', shown: value, from: nameOf(token) };
    }
    return { value: '', state: 'unset', shown: '', from: '' };
  }

  const patchFor = (styles: Record<string, string | null>): Record<string, unknown> => scope() === BASE ? { styles } : { breakpoints: { [scope()]: styles } };
  function write(styles: Record<string, string | null>): Promise<EditorState> {
    const patch = patchFor(styles);
    if (target.source) return command('stylesource.update', { id: target.source, ...(target.state ? { state: target.state } : {}), patch });
    if (target.state) return command('stylesource.local', { node: node().id, state: target.state, patch });
    return host.nodePatch(patch);
  }
  function clearBreakpoint(): Promise<EditorState> {
    const patch = { breakpoints: { [scope()]: null } };
    if (target.source) return command('stylesource.update', { id: target.source, ...(target.state ? { state: target.state } : {}), patch });
    if (target.state) return command('stylesource.local', { node: node().id, state: target.state, patch });
    return host.nodePatch(patch);
  }

  const pick = (next: Target): void => {
    target = next;
    closePop();
    host.refresh();
  };
  const nextId = (): string => { const taken = data().sources; for (let n = 1; ; n++) if (!taken[`token-${n}`]) return `token-${n}`; };
  const freeName = (base: string): string => {
    const names = new Set(Object.values(data().sources).map(source => source.name.toLowerCase()));
    const stem = (base.trim() || t('Token')).slice(0, 56).trim();
    if (!names.has(stem.toLowerCase())) return stem;
    for (let n = 2; ; n++) if (!names.has(`${stem} ${n}`.toLowerCase())) return `${stem} ${n}`;
  };

  function cssText(source: string): string {
    const lines = (map: Styles, indent: string): string => Object.entries(map).map(([key, value]) => `${indent}${key}: ${value};`).join('\n');
    let out = lines(effective(baseSet(source), site(), scope()), '');
    for (const state of ALL_STATES) {
      const set = source ? data().sources[source]?.states?.[state] : data().localStates[node().id]?.[state];
      const map = effective(set, site(), scope());
      if (Object.keys(map).length) out += `${out ? '\n' : ''}&${state} {\n${lines(map, '  ')}\n}`;
    }
    return out;
  }
  async function copy(source: string): Promise<void> {
    const css = cssText(source);
    if (!css) { host.status(t('This source has no styles at this breakpoint.')); return; }
    await navigator.clipboard.writeText(css);
    host.status(t('Copied the styles of {0} as CSS text.', [nameOf(source)]));
  }

  const stateRows = (source: string): PopGroup[] => {
    const holder = (state: StyleState): StyleSet | undefined => source ? data().sources[source]?.states?.[state] : data().localStates[node().id]?.[state];
    const rows = (list: readonly StyleState[], hint: string): PopRow[] => list.map(state => ({
      id: `state:${state}`, label: state, raw: true, hint, marked: hasStyles(holder(state)),
      checked: target.source === source && target.state === state,
      run: () => pick(target.source === source && target.state === state ? { source, state: '' } : { source, state })
    }));
    return [{ title: 'States', rows: rows(STATES, HINTS.state) }, { title: 'Add more', rows: rows(PSEUDOS, HINTS.pseudo) }];
  };

  function localMenu(anchor: HTMLElement): void {
    const current = node();
    const groups: PopGroup[] = [
      { title: 'Local', dot: !target.source, rows: [
        { id: 'copy', label: 'Copy', hint: HINTS.copy, run: () => host.run(() => copy('')) },
        { id: 'convert', label: 'Convert to token', hint: HINTS.convert, run: () => host.run(async () => {
          const id = nextId();
          await command('stylesource.convert', { node: current.id, name: freeName(current.name), id });
          target = { source: id, state: '' };
          renaming = id;
          host.refresh();
        }) },
        { id: 'clear', label: 'Clear styles', hint: HINTS.clear, danger: true, run: () => host.run(async () => { await command('stylesource.clear', { node: current.id }); target = { source: '', state: '' }; host.status(t('Cleared the styles of this element. Undo brings them back.')); host.refresh(); }) }
      ] },
      ...stateRows('')
    ];
    openPop(groups, anchor, { host: host.overlay, className: 'fw-ss-menu' });
  }

  function tokenMenu(anchor: HTMLElement, id: string): void {
    const source = data().sources[id];
    if (!source) return;
    const current = node();
    const list = usesOf(site(), current);
    const index = list.indexOf(id);
    const locked = !!source.locked;
    const move = (by: number) => () => host.run(() => { const next = [...list]; next.splice(index, 1); next.splice(index + by, 0, id); return command('stylesource.reorder', { node: current.id, ids: next }); });
    const groups: PopGroup[] = [
      { title: source.name, rawTitle: true, dot: target.source === id, rows: [
        { id: 'rename', label: 'Rename', hint: HINTS.rename, enabled: !locked, run: () => startRename(id) },
        { id: 'duplicate', label: 'Duplicate', hint: HINTS.duplicate, run: () => host.run(async () => { const fresh = nextId(); await command('stylesource.duplicate', { id, node: current.id }); if (target.source === id) target = { source: data().sources[fresh] ? fresh : '', state: '' }; host.refresh(); }) },
        { id: 'copy', label: 'Copy', hint: HINTS.copy, run: () => host.run(() => copy(id)) },
        { id: 'lock', label: locked ? 'Unlock' : 'Lock', hint: locked ? HINTS.unlock : HINTS.lock, run: () => host.run(() => command('stylesource.lock', { id, locked: !locked })) },
        { id: 'detach', label: 'Detach', hint: HINTS.detach, run: () => host.run(async () => { await command('stylesource.detach', { node: current.id, id }); if (target.source === id) target = { source: '', state: '' }; host.refresh(); }) },
        { id: 'remove', label: 'Remove from element', hint: HINTS.remove, run: () => removeToken(id) },
        { id: 'left', label: 'Move left', hint: HINTS.left, enabled: index > 0, run: move(-1) },
        { id: 'right', label: 'Move right', hint: HINTS.right, enabled: index >= 0 && index < list.length - 1, run: move(1) },
        { id: 'delete', label: 'Delete', hint: HINTS.remove_site, danger: true, enabled: !locked, run: () => host.run(async () => { await command('stylesource.delete', { id }); if (target.source === id) target = { source: '', state: '' }; host.status(t('Deleted the token {0}. Undo brings it back.', [source.name])); host.refresh(); }) }
      ] },
      ...stateRows(id)
    ];
    openPop(groups, anchor, { host: host.overlay, className: 'fw-ss-menu' });
  }

  function removeToken(id: string): Promise<void> {
    return host.run(async () => { await command('stylesource.remove', { node: node().id, id }); if (target.source === id) target = { source: '', state: '' }; host.refresh(); });
  }

  function startRename(id: string): void {
    renaming = id;
    const chip = chips.querySelector<HTMLElement>(`[data-key="${CSS.escape(id)}"]`);
    if (!chip) return;
    const field = chip.querySelector<HTMLInputElement>('.fw-ss-rename')!;
    paintChip(chip, chipOf(id));
    field.value = data().sources[id]?.name ?? '';
    field.focus();
    field.select();
  }
  const chipOf = (id: string): Chip => { const source = data().sources[id]; return { id, name: source?.name ?? id, locked: !!source?.locked, local: false }; };

  function paintChip(chip: HTMLElement, item: Chip): void {
    const selected = item.local ? !target.source : target.source === item.id;
    chip.classList.toggle('is-target', selected);
    chip.classList.toggle('is-locked', item.locked);
    const pickButton = chip.querySelector<HTMLButtonElement>('.fw-ss-pick')!;
    if (pickButton.getAttribute('aria-pressed') !== String(selected)) pickButton.setAttribute('aria-pressed', String(selected));
    const name = chip.querySelector<HTMLElement>('.fw-ss-name')!;
    if (!item.local) text(name, item.name);
    const state = chip.querySelector<HTMLElement>('.fw-ss-state')!;
    const suffix = selected ? target.state : '';
    text(state, suffix);
    if (state.hidden === !!suffix) state.hidden = !suffix;
    const lock = chip.querySelector<HTMLElement>('.fw-ss-lock');
    if (lock && lock.hidden === item.locked) lock.hidden = !item.locked;
    const editing = renaming === item.id && !item.local;
    const field = chip.querySelector<HTMLInputElement>('.fw-ss-rename');
    if (field && field.hidden === editing) field.hidden = !editing;
    if (pickButton.hidden === editing) pickButton.hidden = editing;
  }

  function makeChip(item: Chip): HTMLElement {
    const chip = element('span', 'fw-ss-chip');
    chip.dataset.kind = item.local ? 'local' : 'token';
    const pickButton = element('button', 'fw-ss-pick');
    pickButton.type = 'button';
    const name = element('span', 'fw-ss-name');
    if (item.local) label(name, 'Local'); else name.dataset.noI18n = '';
    const state = element('span', 'fw-ss-state');
    state.dataset.noI18n = '';
    state.hidden = true;
    pickButton.append(name, state);
    if (!item.local) { const lock = glyph('lock'); lock.classList.add('fw-ss-lock'); lock.hidden = true; pickButton.append(lock); }
    labelAttr(pickButton, 'title', item.local ? 'Edit this element\'s own styles' : 'Edit this token');
    pickButton.addEventListener('click', () => pick({ source: item.local ? '' : chip.dataset.key!, state: '' }));
    const more = element('button', 'fw-ss-more');
    more.type = 'button';
    more.setAttribute('aria-haspopup', 'menu');
    more.setAttribute('aria-expanded', 'false');
    labelAttr(more, 'aria-label', 'Source menu');
    labelAttr(more, 'title', 'Source menu');
    more.append(icon('caret'));
    more.addEventListener('click', () => item.local ? localMenu(more) : tokenMenu(more, chip.dataset.key!));
    chip.append(pickButton, more);
    if (!item.local) {
      const field = element('input', 'fw-ss-rename');
      field.type = 'text';
      field.maxLength = 64;
      field.hidden = true;
      labelAttr(field, 'aria-label', 'Token name');
      const finish = (save: boolean): void => {
        const id = chip.dataset.key!;
        if (renaming !== id) return;
        renaming = '';
        const next = field.value.trim();
        const before = data().sources[id]?.name ?? '';
        paintChip(chip, chipOf(id));
        if (save && next && next !== before) void host.run(() => command('stylesource.rename', { id, name: next }));
        pickButton.focus({ preventScroll: true });
      };
      field.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); finish(true); }
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(false); }
      });
      field.addEventListener('blur', () => finish(true));
      const remove = element('button', 'fw-ss-x');
      remove.type = 'button';
      labelAttr(remove, 'aria-label', 'Remove from element');
      labelAttr(remove, 'title', 'Remove from element');
      remove.append(icon('close'));
      remove.addEventListener('click', () => void removeToken(chip.dataset.key!));
      chip.insertBefore(field, more);
      chip.append(remove);
    }
    return chip;
  }

  const suggest = element('div', 'fw-pop fw-ss-suggest');
  suggest.id = 'fw-ss-suggest';
  suggest.setAttribute('role', 'listbox');
  labelAttr(suggest, 'aria-label', 'Tokens');
  suggest.hidden = true;
  suggest.dataset.ownKeys = '';
  const createTitle = element('div', 'fw-pop-title');
  label(createTitle, 'New token');
  const createRow = element('div', 'fw-pop-row fw-ss-option');
  createRow.id = 'fw-ss-create';
  createRow.setAttribute('role', 'option');
  const tokensTitle = element('div', 'fw-pop-title');
  label(tokensTitle, 'Tokens');
  const tokenRows = element('div', 'fw-ss-options');
  const emptyRow = element('div', 'fw-pop-empty');
  label(emptyRow, 'No other tokens yet. Type a name to create one.');
  suggest.append(createTitle, createRow, tokensTitle, tokenRows, emptyRow);
  host.overlay.append(suggest);
  let active = 0;
  const options = (): HTMLElement[] => [createRow, ...Array.from(tokenRows.children) as HTMLElement[]].filter(row => !row.hidden);
  const matches = (): string[] => {
    const query = input.value.trim().toLowerCase();
    const used = new Set(usesOf(site(), node()));
    return Object.entries(data().sources).filter(([id, source]) => !used.has(id) && (!query || source.name.toLowerCase().includes(query))).sort((a, b) => a[1].name.localeCompare(b[1].name)).slice(0, 40).map(([id]) => id);
  };
  function paintSuggest(): void {
    const typed = input.value.trim();
    const exists = Object.values(data().sources).some(source => source.name.toLowerCase() === typed.toLowerCase());
    const canCreate = !!typed && !exists;
    if (createRow.hidden === canCreate) createRow.hidden = !canCreate;
    if (createTitle.hidden === canCreate) createTitle.hidden = !canCreate;
    if (canCreate) {
      const shown = t('Create {0}', [typed]);
      if (createRow.textContent !== shown) createRow.textContent = shown;
    }
    const found = matches();
    keyed(tokenRows, found, id => id, () => {
      const row = element('div', 'fw-pop-row fw-ss-option');
      row.setAttribute('role', 'option');
      row.dataset.noI18n = '';
      row.addEventListener('pointerdown', event => event.preventDefault());
      row.addEventListener('click', () => choose(row));
      return row;
    }, (row, id) => { row.id = `fw-ss-opt-${id}`; text(row, data().sources[id]?.name ?? id); });
    if (tokensTitle.hidden === !!found.length) tokensTitle.hidden = !found.length;
    const none = !found.length && !canCreate;
    if (emptyRow.hidden === none) emptyRow.hidden = !none;
    const list = options();
    active = Math.min(active, Math.max(0, list.length - 1));
    list.forEach((row, index) => { const on = index === active; if (row.classList.contains('is-active') !== on) row.classList.toggle('is-active', on); row.setAttribute('aria-selected', String(on)); });
    if (list[active]) input.setAttribute('aria-activedescendant', list[active].id); else input.removeAttribute('aria-activedescendant');
  }
  function openSuggest(): void {
    if (!host.state()) return;
    paintSuggest();
    if (suggest.hidden) { suggest.hidden = false; input.setAttribute('aria-expanded', 'true'); }
    suggest.style.minWidth = `${bar.getBoundingClientRect().width}px`;
    place(suggest, bar);
  }
  function closeSuggest(): void {
    if (!suggest.hidden) { suggest.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  }
  function choose(row: HTMLElement | undefined): void {
    if (!row) return;
    const current = node();
    const name = input.value.trim();
    if (row === createRow) {
      const id = nextId();
      void host.run(async () => {
        await command('stylesource.create', { id, name, node: current.id });
        input.value = '';
        closeSuggest();
        target = { source: id, state: '' };
        host.status(t('Created the token {0}. Style changes now go to it.', [name]));
        host.refresh();
      });
      return;
    }
    const id = row.id.replace(/^fw-ss-opt-/, '');
    void host.run(async () => {
      await command('stylesource.apply', { node: current.id, id });
      input.value = '';
      closeSuggest();
      target = { source: id, state: '' };
      host.refresh();
    });
  }
  createRow.addEventListener('pointerdown', event => event.preventDefault());
  createRow.addEventListener('click', () => choose(createRow));
  input.addEventListener('focus', openSuggest);
  input.addEventListener('input', () => { active = 0; openSuggest(); });
  input.addEventListener('blur', closeSuggest);
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (suggest.hidden) openSuggest();
      const count = options().length;
      if (count) active = (active + (event.key === 'ArrowDown' ? 1 : -1) + count) % count;
      paintSuggest();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (!suggest.hidden) choose(options()[active]);
    } else if (event.key === 'Escape') {
      if (!suggest.hidden || input.value) { event.preventDefault(); event.stopPropagation(); input.value = ''; closeSuggest(); }
    }
  });

  function sync(): void {
    const state = host.state();
    if (!state) return;
    const current = node();
    const list = usesOf(state.site, current);
    if (current.id !== targetNode) {
      targetNode = current.id;
      renaming = '';
      if (target.source && !list.includes(target.source)) target = { source: '', state: '' };
      else target = { source: target.source, state: '' };
    }
    if (target.source && (!data().sources[target.source] || !list.includes(target.source))) target = { source: '', state: '' };
    const items: Chip[] = [{ id: '', name: '', locked: false, local: true }, ...list.map(chipOf)];
    keyed(chips, items, item => item.local ? '~local' : item.id, makeChip, paintChip);
    const where = bpName(scope());
    const what = target.source ? nameOf(target.source) : t('Local');
    const shown = target.state ? t('Editing {0} {1} at {2}', [what, target.state, where]) : t('Editing {0} at {1}', [what, where]);
    const locked = target.source && data().sources[target.source]?.locked ? ` ${t('This token is locked.')}` : '';
    text(note, shown + locked);
    const kind = target.source ? 'token' : target.state ? 'state' : 'local';
    if (host.pane.dataset.source !== kind) host.pane.dataset.source = kind;
    if (!suggest.hidden) paintSuggest();
    if (renaming) {
      const chip = chips.querySelector<HTMLElement>(`[data-key="${CSS.escape(renaming)}"]`);
      const field = chip?.querySelector<HTMLInputElement>('.fw-ss-rename');
      if (field && document.activeElement !== field) { field.value = data().sources[renaming]?.name ?? ''; field.focus(); field.select(); }
    }
  }

  return {
    block,
    sync,
    read,
    own: key => read(key).state === 'own' ? read(key).value : '',
    ownMap: () => ({ ...(host.state() ? at(setOf(target), scope()) || {} : {}) }),
    inherited: key => { const found = read(key); return found.state === 'own' ? '' : found.shown; },
    write,
    removeFromElement,
    clearBreakpoint,
    canClearBreakpoint: () => scope() !== BASE && !!host.state() && !!Object.keys(at(setOf(target), scope()) || {}).length,
    scope: () => `${host.state() ? node().id : ''}|${scope()}|${target.source}|${target.state}`,
    parent(key) {
      const state = host.state();
      if (!state) return '';
      const current = node();
      const parent = Object.values(state.site.nodes).find(item => item.children.includes(current.id));
      if (!parent) return '';
      return { ...tokenStyles(state.site, parent, scope()), ...effective({ styles: parent.styles, breakpoints: parent.breakpoints }, state.site, scope()) }[key] || '';
    }
  };
}
