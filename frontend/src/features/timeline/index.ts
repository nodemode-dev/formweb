import { command, commands, state, subscribe } from '../../api';
import { element, keyed } from '../../ui/dom';
import { icon, type Icon } from '../../ui/icons';
import { showContextMenu } from '../../ui/context-menu';
import { runCommand, type CommandDef } from '../../ui/shell';
import { label, labelAttr, t } from '../../i18n';
import type { Command, Site } from '../../types';
import type { LayerFrame } from '../try/types';
import { plugin, pluginCard } from './plugin';
import {
  EASES, EASE_ARGS, PROPS, PROP_LABELS, childrenOf, currentValue, easeArgs, easeName, fpsOf, framesOf, mainOf, pathTo,
  readTimelines, sample, valueAt, type Timeline, type TimelineKey, type Timelines
} from './model';
import '../../styles/timeline.css';

export interface TimelineHost {
  panel: HTMLElement;
  overlay: HTMLElement;
  canvas: { setLayer(name: 'timeline', frame: LayerFrame | null): void };
  page: () => string;
  selected: () => string;
  select: (id: string) => void;
  ready: () => boolean;
  run: (action: () => unknown) => Promise<void>;
  status: (message: string, error?: boolean) => void;
  notify: (message: string, action: { label: string; run: () => unknown }) => void;
}

type Row = { kind: 'node'; node: string } | { kind: 'prop'; node: string; prop: string } | { kind: 'clip'; id: string };
interface KeyRef { node: string; prop: string; frame: number }
interface Clip { node: string; prop: string; offset: number; value: string; ease?: string }

const OPEN_KEY = 'formweb.timeline.open';
const HEIGHT_KEY = 'formweb.timeline.h';
const NAME_W = 184;
const ROW_H = 22;
const TRIGGERS: [string, string][] = [['load', 'On load'], ['scroll', 'On scroll'], ['view', 'In view'], ['click', 'On click'], ['hover', 'On hover']];
const SEP = '\u0001';
const keyId = (k: KeyRef): string => `${k.node}${SEP}${k.prop}${SEP}${k.frame}`;
const parseKey = (id: string): KeyRef => { const [node, prop, frame] = id.split(SEP); return { node, prop, frame: Number(frame) }; };
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function remembered(key: string, fallback: string): string {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
function remember(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { }
}

function tool(symbol: Icon, title: string, className = ''): HTMLButtonElement {
  const node = element('button', 'fw-tl-tool' + (className ? ' ' + className : ''));
  node.type = 'button';
  node.append(icon(symbol));
  labelAttr(node, 'title', title);
  labelAttr(node, 'aria-label', title);
  return node;
}
function number(min: number, max: number, title: string): HTMLInputElement {
  const node = element('input', 'fw-tl-num');
  node.type = 'number';
  node.min = String(min);
  node.max = String(max);
  node.step = '1';
  labelAttr(node, 'title', title);
  labelAttr(node, 'aria-label', title);
  return node;
}
function tag(text: string): HTMLElement { return element('span', 'fw-tl-tag', text); }

export function installTimeline(host: TimelineHost): { commands: CommandDef[]; pluginCard: () => HTMLElement; isOpen: () => boolean; refresh: () => void } {
  let open = remembered(OPEN_KEY, '0') === '1';
  let height = clamp(Number(remembered(HEIGHT_KEY, '232')) || 232, 140, 560);
  let path: string[] = [];
  let pathPage = '';
  let frame = 0;
  let ppf = 12;
  let playing = 0;
  let direction = 1;
  let lastTick = 0;
  let showPlugin = false;
  let selection = new Set<string>();
  let clipboard: Clip[] = [];
  let rows: Row[] = [];
  const noticed = new Set<string>();

  const panel = element('section', 'fw-tl');
  labelAttr(panel, 'aria-label', 'Timeline');
  panel.dataset.ownKeys = '';
  panel.hidden = !open;
  panel.style.setProperty('--fw-tl-h', height + 'px');
  const grip = element('div', 'fw-tl-grip');
  grip.setAttribute('role', 'separator');
  labelAttr(grip, 'aria-label', 'Resize the timeline');

  const head = element('div', 'fw-tl-head');
  const crumbs = element('nav', 'fw-tl-crumbs');
  labelAttr(crumbs, 'aria-label', 'Timeline path');
  const toStart = tool('undo', 'Go to the first frame');
  const playButton = tool('play', 'Play');
  const frameField = number(0, 36000, 'Playhead frame');
  const lengthLabel = element('span', 'fw-tl-of');
  const fpsField = number(1, 120, 'Frames per second');
  const framesField = number(1, 36000, 'Length in frames');
  const loopButton = element('button', 'fw-tl-toggle', 'Loop');
  const yoyoButton = element('button', 'fw-tl-toggle', 'Yoyo');
  for (const button of [loopButton, yoyoButton]) { button.type = 'button'; button.setAttribute('aria-pressed', 'false'); }
  const triggerSelect = element('select', 'fw-tl-select');
  labelAttr(triggerSelect, 'aria-label', 'Plays');
  for (const [id, name] of TRIGGERS) { const option = element('option', '', name); option.value = id; triggerSelect.append(option); }
  const triggerNode = element('button', 'fw-tl-toggle fw-tl-pick');
  triggerNode.type = 'button';
  labelAttr(triggerNode, 'title', 'Use the selected element as the trigger');
  const startTag = tag('Start %');
  const endTag = tag('End %');
  const scrollStart = number(0, 100, 'Scroll start marker, percent of the window height from the top');
  const scrollEnd = number(0, 100, 'Scroll end marker, percent of the window height from the top');
  const startField = number(0, 36000, 'Start frame in the parent timeline');
  const easeSelect = element('select', 'fw-tl-select');
  labelAttr(easeSelect, 'aria-label', 'Ease into the selected keys');
  for (const name of EASES) { const option = element('option', '', name); option.value = name; option.dataset.noI18n = ''; easeSelect.append(option); }
  const easeArgsField = element('input', 'fw-tl-text fw-tl-args');
  easeArgsField.type = 'text';
  labelAttr(easeArgsField, 'aria-label', 'Ease settings');
  const valueField = element('input', 'fw-tl-text');
  valueField.type = 'text';
  labelAttr(valueField, 'aria-label', 'Key value');
  labelAttr(valueField, 'placeholder', 'Value');
  const addKey = tool('plus', 'Add a key at the playhead for the selected element (K)');
  const addRow = tool('layers', 'Add the selected element as a row');
  const addLabel = tool('page', 'Add a label at the playhead');
  const labelName = element('input', 'fw-tl-text');
  labelName.type = 'text';
  labelName.maxLength = 64;
  labelAttr(labelName, 'placeholder', 'Label name');
  labelName.hidden = true;
  const addNested = tool('component', 'Nest a timeline in the selected group or component');
  const removeTimeline = tool('trash', 'Delete this timeline');
  const pluginButton = tool('pfPlugins', 'Timeline plugin');
  const closeButton = tool('close', 'Close the timeline');
  const group = (...nodes: HTMLElement[]): HTMLElement => { const node = element('div', 'fw-tl-group'); node.append(...nodes); return node; };
  const transport = group(toStart, playButton, frameField, lengthLabel);
  const settings = group(tag('FPS'), fpsField, tag('Length'), framesField, loopButton, yoyoButton);
  const triggerGroup = group(triggerSelect, triggerNode, startTag, scrollStart, endTag, scrollEnd);
  const startGroup = group(tag('Starts at'), startField);
  const keyGroup = group(tag('Ease'), easeSelect, easeArgsField, valueField);
  const actions = group(addKey, addRow, addLabel, labelName, addNested, removeTimeline, pluginButton, closeButton);
  actions.classList.add('fw-tl-actions');
  head.append(crumbs, transport, settings, triggerGroup, startGroup, keyGroup, actions);

  const scroller = element('div', 'fw-tl-scroll');
  scroller.dataset.noKeys = '';
  scroller.tabIndex = 0;
  labelAttr(scroller, 'aria-label', 'Timeline frames: arrows move the playhead, Space plays, Delete removes the selected keys');
  const sheet = element('div', 'fw-tl-sheet');
  const ruler = element('div', 'fw-tl-ruler');
  const corner = element('div', 'fw-tl-corner');
  const ticks = element('div', 'fw-tl-ticks');
  const tickMarks = element('div', 'fw-tl-marks');
  const labelsStrip = element('div', 'fw-tl-labels');
  const band = element('div', 'fw-tl-band');
  ticks.append(band, tickMarks, labelsStrip);
  ruler.append(corner, ticks);
  const list = element('div', 'fw-tl-rows');
  const playhead = element('div', 'fw-tl-playhead');
  const lasso = element('div', 'fw-tl-lasso');
  lasso.hidden = true;
  sheet.append(ruler, list, playhead, lasso);
  scroller.append(sheet);
  const empty = element('div', 'fw-tl-empty');
  const emptyText = element('p', 'micro');
  const createMain = element('button', 'primary', 'Create the main timeline');
  createMain.type = 'button';
  const card = pluginCard();
  empty.append(emptyText, createMain, card);
  panel.append(grip, head, scroller, empty);
  host.panel.append(panel);

  const site = (): Site => state().site;
  const live = (): boolean => { try { return !!state(); } catch { return false; } };
  const all = (): Timelines => readTimelines(site());
  const currentId = (): string | undefined => path[path.length - 1];
  const current = (): Timeline | undefined => { const id = currentId(); return id ? all()[id] : undefined; };
  const length = (): number => framesOf(current());

  const send = (name: string, params: Record<string, unknown>): Promise<void> => host.run(() => command(name, params));
  const batch = (items: Command[]): Promise<void> => items.length ? host.run(() => items.length === 1 ? command(items[0].command, items[0].params) : commands(items)) : Promise.resolve();

  const syncPath = (): void => {
    const timelines = all();
    const page = host.page();
    const main = mainOf(timelines, page);
    if (page !== pathPage || !main) { if (page !== pathPage || path.length) { frame = 0; selection.clear(); } path = main ? [main] : []; pathPage = page; return; }
    const kept = path.filter(id => timelines[id]);
    path = kept.length && kept[0] === main ? pathTo(timelines, kept[kept.length - 1]) : [main];
    frame = clamp(frame, 0, length());
  };

  const buildRows = (): Row[] => {
    const tl = current();
    const id = currentId();
    if (!tl || !id) return [];
    const out: Row[] = [];
    const order = Object.keys(site().nodes);
    const nodes = Object.keys(tl.tracks || {}).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    for (const node of nodes) {
      out.push({ kind: 'node', node });
      for (const prop of PROPS) if (tl.tracks?.[node]?.[prop]?.length) out.push({ kind: 'prop', node, prop });
    }
    for (const child of childrenOf(all(), id)) out.push({ kind: 'clip', id: child });
    return out;
  };
  const rowKey = (row: Row): string => row.kind === 'clip' ? 'c' + SEP + row.id : row.kind === 'node' ? 'n' + SEP + row.node : 'p' + SEP + row.node + SEP + row.prop;
  const keysOf = (node: string, prop: string): TimelineKey[] => current()?.tracks?.[node]?.[prop] || [];
  const nodeName = (id: string): string => site().nodes[id]?.name || id;

  const preview = (): void => {
    const id = currentId();
    if (!open || !id || !plugin.installed) { host.canvas.setLayer('timeline', null); return; }
    host.canvas.setLayer('timeline', sample(all(), id, frame));
  };
  const placePlayhead = (): void => {
    playhead.style.transform = `translateX(${NAME_W + frame * ppf + ppf / 2}px)`;
    const shown = String(Math.round(frame));
    if (document.activeElement !== frameField && frameField.value !== shown) frameField.value = shown;
  };
  const seek = (next: number): void => {
    frame = clamp(next, 0, length());
    placePlayhead();
    preview();
  };

  const paintCrumbs = (): void => {
    const timelines = all();
    keyed(crumbs, path, id => id, () => {
      const node = element('button', 'fw-tl-crumb');
      node.type = 'button';
      node.dataset.noI18n = '';
      node.addEventListener('click', () => { const at = path.indexOf(node.dataset.key || ''); if (at >= 0 && at < path.length - 1) { path = path.slice(0, at + 1); frame = 0; selection.clear(); paint(); } });
      return node;
    }, (node, id) => {
      const name = timelines[id]?.name || id;
      if (node.textContent !== name) node.textContent = name;
      node.setAttribute('aria-current', String(id === currentId()));
    });
  };

  const paintTicks = (): void => {
    const total = length();
    const every = ppf >= 14 ? 5 : ppf >= 7 ? 10 : ppf >= 3 ? 25 : 50;
    const marks: number[] = [];
    for (let f = 0; f <= total; f += every) marks.push(f);
    keyed(tickMarks, marks, f => String(f), () => element('span', 'fw-tl-tick'), (node, f) => {
      node.style.left = `${f * ppf}px`;
      if (node.textContent !== String(f)) node.textContent = String(f);
    });
    const tl = current();
    const range = tl?.range;
    band.hidden = !range;
    if (range) { band.style.left = `${range[0] * ppf}px`; band.style.width = `${(range[1] - range[0] + 1) * ppf}px`; }
    const labels = Object.entries(tl?.labels || {}).sort((a, b) => a[1] - b[1]);
    keyed(labelsStrip, labels, ([name]) => name, () => {
      const node = element('button', 'fw-tl-flag');
      node.type = 'button';
      node.dataset.noI18n = '';
      return node;
    }, (node, [name, at]) => {
      node.style.left = `${at * ppf}px`;
      if (node.textContent !== name) node.textContent = name;
      node.dataset.frame = String(at);
      node.title = `${name} (${at})`;
    });
  };

  const paintKeys = (track: HTMLElement, node: string, prop: string): void => {
    const keys = keysOf(node, prop);
    const items: ({ kind: 'tween'; a: TimelineKey; b: TimelineKey } | { kind: 'key'; k: TimelineKey })[] = [];
    for (let i = 1; i < keys.length; i++) items.push({ kind: 'tween', a: keys[i - 1], b: keys[i] });
    for (const k of keys) items.push({ kind: 'key', k });
    keyed(track, items, item => item.kind === 'key' ? 'k' + item.k.frame : `t${item.a.frame}-${item.b.frame}`, item => {
      if (item.kind === 'tween') { const bar = element('span', 'fw-tl-tween'); bar.dataset.noI18n = ''; return bar; }
      const key = element('button', 'fw-tl-key');
      key.type = 'button';
      key.tabIndex = -1;
      return key;
    }, (el, item) => {
      if (item.kind === 'tween') {
        el.style.left = `${item.a.frame * ppf + ppf / 2}px`;
        el.style.width = `${(item.b.frame - item.a.frame) * ppf}px`;
        const name = easeName(item.b.ease);
        el.dataset.ease = name === 'linear' ? '' : name === 'steps' ? 'steps' : name === 'spring' ? 'spring' : 'curve';
        const shown = (item.b.frame - item.a.frame) * ppf > 64 && name !== 'linear' ? name : '';
        if (el.textContent !== shown) el.textContent = shown;
        return;
      }
      const id = keyId({ node, prop, frame: item.k.frame });
      el.dataset.k = id;
      el.style.left = `${item.k.frame * ppf + ppf / 2}px`;
      el.style.translate = '';
      el.classList.toggle('is-sel', selection.has(id));
      const title = `${PROP_LABELS[prop] ? t(PROP_LABELS[prop]) : prop} ${item.k.value} @ ${item.k.frame}${item.k.ease ? ' · ' + item.k.ease : ''}`;
      if (el.title !== title) { el.title = title; el.setAttribute('aria-label', title); }
    });
  };

  const paintRows = (): void => {
    rows = buildRows();
    sheet.style.setProperty('--fw-tl-w', `${length() * ppf + ppf}px`);
    const timelines = all();
    keyed(list, rows, rowKey, row => {
      const node = element('div', 'fw-tl-row fw-tl-row-' + row.kind);
      const name = element('div', 'fw-tl-name');
      const track = element('div', 'fw-tl-track');
      node.append(name, track);
      if (row.kind === 'node') {
        const title = element('button', 'fw-tl-label');
        title.type = 'button';
        title.dataset.noI18n = '';
        const add = element('select', 'fw-tl-addprop');
        labelAttr(add, 'aria-label', 'Add a property');
        const removeRow = tool('close', 'Remove this row and its keys', 'fw-tl-mini');
        name.append(title, add, removeRow);
        title.addEventListener('click', () => host.select(row.node));
        add.addEventListener('change', () => {
          const prop = add.value;
          add.value = '';
          if (!prop || !currentId()) return;
          void send('timeline.key.set', { timeline: currentId(), node: row.node, prop, frame: Math.round(frame), value: currentValue(site(), row.node, prop) });
        });
        removeRow.addEventListener('click', () => void send('timeline.track.remove', { timeline: currentId(), node: row.node }));
      } else if (row.kind === 'prop') {
        name.append(element('span', 'fw-tl-prop', PROP_LABELS[row.prop] || row.prop));
      } else {
        const title = element('button', 'fw-tl-label');
        title.type = 'button';
        title.append(icon('component'), element('span'));
        (title.lastElementChild as HTMLElement).dataset.noI18n = '';
        const enter = tool('chevron', 'Open this nested timeline', 'fw-tl-mini');
        name.append(title, enter);
        enter.addEventListener('click', () => enterClip(row.id));
        title.addEventListener('click', () => { const owner = all()[row.id]?.owner; if (owner) host.select(owner); });
        const bar = element('span', 'fw-tl-clip');
        bar.dataset.noI18n = '';
        track.append(bar);
      }
      return node;
    }, (node, row) => {
      const name = node.firstElementChild as HTMLElement;
      const track = node.lastElementChild as HTMLElement;
      if (row.kind === 'node') {
        const title = name.firstElementChild as HTMLElement;
        const shown = nodeName(row.node);
        if (title.textContent !== shown) title.textContent = shown;
        node.classList.toggle('is-picked', host.selected() === row.node);
        const add = name.querySelector('select') as HTMLSelectElement;
        const have = current()?.tracks?.[row.node] || {};
        const options = [{ id: '', name: 'Add property' }, ...PROPS.filter(prop => !have[prop]?.length).map(prop => ({ id: prop, name: PROP_LABELS[prop] }))];
        keyed(add, options, item => item.id || '-', () => element('option'), (option, item) => { (option as HTMLOptionElement).value = item.id; if (option.textContent !== item.name) option.textContent = item.name; });
        const frames = new Set<number>();
        for (const keys of Object.values(have)) for (const k of keys) frames.add(k.frame);
        keyed(track, [...frames].sort((a, b) => a - b), f => String(f), () => element('span', 'fw-tl-sum'), (el, f) => { el.style.left = `${f * ppf + ppf / 2}px`; el.dataset.frame = String(f); });
      } else if (row.kind === 'prop') {
        paintKeys(track, row.node, row.prop);
      } else {
        const child = timelines[row.id];
        const span = (name.firstElementChild as HTMLElement).lastElementChild as HTMLElement;
        if (span.textContent !== child.name) span.textContent = child.name;
        const bar = track.firstElementChild as HTMLElement;
        const start = child.start || 0;
        const own = framesOf(child) * fpsOf(current()) / fpsOf(child);
        const room = length() - start;
        bar.style.left = `${start * ppf + ppf / 2}px`;
        bar.style.width = `${Math.max(ppf, (child.loop ? room : Math.min(room, own * (child.yoyo ? 2 : 1))) * ppf)}px`;
        bar.style.setProperty('--fw-tl-cycle', `${Math.max(2, own * ppf)}px`);
        bar.dataset.loop = String(!!child.loop);
        bar.dataset.id = row.id;
        if (bar.textContent !== child.name) bar.textContent = child.name;
      }
    });
  };

  const inScope = (id: string): boolean => {
    const tl = current();
    if (!tl || !site().nodes[id]) return false;
    const root = tl.owner || site().pages.find(p => p.id === host.page())?.root;
    if (!root) return false;
    const stack = [root];
    while (stack.length) { const at = stack.pop()!; if (at === id) return true; stack.push(...(site().nodes[at]?.children || [])); }
    return false;
  };
  const canNest = (): boolean => {
    const id = host.selected();
    const node = site().nodes[id];
    return !!node && inScope(id) && id !== current()?.owner && (node.children.length > 0 || !!node.componentId) && !Object.values(all()).some(x => x.owner === id);
  };

  const paintHead = (): void => {
    const tl = current();
    const nested = !!tl?.parent;
    const value = (input: HTMLInputElement, next: string | number | undefined): void => { const text = next === undefined ? '' : String(next); if (document.activeElement !== input && input.value !== text) input.value = text; };
    value(fpsField, fpsOf(tl));
    value(framesField, length());
    frameField.max = String(length());
    label(lengthLabel, '/ {0}', [length()]);
    loopButton.setAttribute('aria-pressed', String(!!tl?.loop));
    yoyoButton.setAttribute('aria-pressed', String(!!tl?.yoyo));
    triggerGroup.hidden = nested;
    startGroup.hidden = !nested;
    const trigger = tl?.trigger?.on || 'load';
    if (triggerSelect.value !== trigger) triggerSelect.value = trigger;
    triggerNode.hidden = trigger === 'load';
    const triggerName = tl?.trigger?.node ? nodeName(tl.trigger.node) : t('First animated element');
    if (triggerNode.textContent !== triggerName) triggerNode.textContent = triggerName;
    triggerNode.dataset.noI18n = '';
    for (const node of [scrollStart, scrollEnd, startTag, endTag]) node.hidden = trigger !== 'scroll';
    value(scrollStart, tl?.trigger?.start ?? 100);
    value(scrollEnd, tl?.trigger?.end ?? 0);
    value(startField, tl?.start ?? 0);
    const picked = selectedRefs();
    keyGroup.hidden = !picked.length;
    if (picked.length) {
      const keys = picked.map(k => keysOf(k.node, k.prop).find(x => x.frame === k.frame)).filter(Boolean) as TimelineKey[];
      const eases = new Set(keys.map(k => k.ease || 'linear'));
      const one = eases.size === 1 ? [...eases][0] : '';
      if (document.activeElement !== easeSelect && easeSelect.value !== (one ? easeName(one) : '')) easeSelect.value = one ? easeName(one) : '';
      value(easeArgsField, one ? easeArgs(one) : '');
      easeArgsField.hidden = EASE_ARGS[easeSelect.value] === undefined;
      valueField.hidden = keys.length !== 1;
      value(valueField, keys.length === 1 ? keys[0].value : '');
    }
    const symbol = playing ? 'pause' : 'play';
    if (playButton.dataset.icon !== symbol) { playButton.dataset.icon = symbol; playButton.replaceChildren(icon(symbol)); labelAttr(playButton, 'title', playing ? 'Pause' : 'Play'); labelAttr(playButton, 'aria-label', playing ? 'Pause' : 'Play'); }
    removeTimeline.disabled = !tl;
    addNested.disabled = !tl || !canNest();
    addRow.disabled = !tl || !inScope(host.selected());
    addKey.disabled = !tl || !inScope(host.selected());
  };

  const paint = (): void => {
    if (!open || !live()) return;
    syncPath();
    const installed = !!plugin.installed;
    const tl = current();
    const showEmpty = showPlugin || !installed || !tl;
    empty.hidden = !showEmpty;
    scroller.hidden = showEmpty;
    card.hidden = !(showPlugin || !installed);
    createMain.hidden = !installed || !!tl || showPlugin;
    if (!plugin.known) label(emptyText, 'Reading the plugin state...');
    else if (!installed) label(emptyText, 'Install the Timeline (anime.js) plugin to edit timelines. Timelines already in this project are kept as they are.');
    else if (showPlugin) label(emptyText, 'The timeline plugin. Press the plugin button again to go back to the timeline.');
    else label(emptyText, 'This page has no timeline yet. The main timeline animates the elements of this page; groups and components can hold their own nested timelines inside it.');
    pluginButton.setAttribute('aria-pressed', String(showPlugin));
    for (const part of [transport, settings, crumbs]) part.hidden = showEmpty;
    for (const part of [addKey, addRow, addLabel, addNested, removeTimeline]) part.hidden = showEmpty;
    if (showEmpty) { triggerGroup.hidden = true; startGroup.hidden = true; keyGroup.hidden = true; preview(); return; }
    paintCrumbs();
    paintHead();
    paintTicks();
    paintRows();
    placePlayhead();
    preview();
  };

  const setOpen = (next: boolean): void => {
    if (open === next) return;
    open = next;
    remember(OPEN_KEY, next ? '1' : '0');
    panel.hidden = !next;
    if (!next) { stop(); host.canvas.setLayer('timeline', null); return; }
    void plugin.load();
    paint();
  };

  const enterClip = (id: string): void => { stop(); path = pathTo(all(), id); frame = 0; selection.clear(); paint(); host.status(t('Editing the nested timeline {0}. Esc or the path above goes back.', [all()[id]?.name || id])); };

  const tick = (now: number): void => {
    if (!playing) return;
    const tl = current();
    if (!tl) { stop(); return; }
    const dt = lastTick ? (now - lastTick) / 1000 : 0;
    lastTick = now;
    const [lo, hi] = tl.range || [0, length()];
    let next = frame + direction * dt * fpsOf(tl);
    if (next > hi || next < lo) {
      if (tl.yoyo) {
        if (next < lo && !tl.loop) { seek(lo); stop(); return; }
        direction = -direction;
        next = next > hi ? hi - (next - hi) : lo + (lo - next);
      } else if (tl.loop) next = lo + ((next - lo) % (hi - lo || 1));
      else { seek(hi); stop(); return; }
    }
    seek(clamp(next, lo, hi));
    playing = requestAnimationFrame(tick);
  };
  function stop(): void {
    const was = playing;
    if (playing) cancelAnimationFrame(playing);
    playing = 0; lastTick = 0; direction = 1;
    if (was && open) { frame = Math.round(frame); placePlayhead(); preview(); paintHead(); }
  }
  const play = (): void => {
    if (playing) { stop(); return; }
    const tl = current();
    if (!tl) return;
    const [lo, hi] = tl.range || [0, length()];
    if (frame >= hi || frame < lo) frame = lo;
    direction = 1;
    lastTick = 0;
    playing = requestAnimationFrame(tick);
    paintHead();
  };

  function selectedRefs(): KeyRef[] { return [...selection].map(parseKey).filter(k => keysOf(k.node, k.prop).some(x => x.frame === k.frame)); }
  const removeKeys = (): void => {
    const refs = selectedRefs();
    if (!refs.length) return;
    selection.clear();
    void batch(refs.map(k => ({ command: 'timeline.key.remove', params: { timeline: currentId(), node: k.node, prop: k.prop, frame: k.frame } })));
  };
  const copyKeys = (): void => {
    const refs = selectedRefs();
    if (!refs.length) return;
    const first = Math.min(...refs.map(k => k.frame));
    clipboard = refs.map(k => { const key = keysOf(k.node, k.prop).find(x => x.frame === k.frame)!; return { node: k.node, prop: k.prop, offset: k.frame - first, value: key.value, ease: key.ease }; });
    host.status(t('{0} keys copied.', [clipboard.length]));
  };
  const pasteKeys = (): void => {
    if (!clipboard.length || !currentId()) return;
    const at = Math.round(frame);
    const target = host.selected();
    const oneNode = new Set(clipboard.map(c => c.node)).size === 1;
    const items = clipboard.filter(c => at + c.offset <= length()).map(c => ({ ...c, node: oneNode && inScope(target) ? target : c.node })).filter(c => inScope(c.node));
    if (!items.length) { host.status(t('Nothing to paste here: the copied keys fall past the end or outside this timeline.'), true); return; }
    selection = new Set(items.map(c => keyId({ node: c.node, prop: c.prop, frame: at + c.offset })));
    void batch(items.map(c => ({ command: 'timeline.key.set', params: { timeline: currentId(), node: c.node, prop: c.prop, frame: at + c.offset, value: c.value, ease: c.ease ?? null } })));
  };
  const keyHere = (): void => {
    const id = currentId();
    const node = host.selected();
    if (!id || !inScope(node)) return;
    const have = current()?.tracks?.[node] || {};
    const props = Object.keys(have).filter(prop => have[prop]?.length);
    const at = Math.round(frame);
    void batch(props.length
      ? props.map(prop => ({ command: 'timeline.key.set', params: { timeline: id, node, prop, frame: at, value: valueAt(have[prop], at) ?? currentValue(site(), node, prop) } }))
      : [{ command: 'timeline.key.set', params: { timeline: id, node, prop: 'opacity', frame: at, value: currentValue(site(), node, 'opacity') } }]);
  };

  const frameAt = (clientX: number): number => {
    const box = sheet.getBoundingClientRect();
    return clamp(Math.round((clientX - box.left - NAME_W - ppf / 2) / ppf), 0, length());
  };

  scroller.addEventListener('keydown', event => {
    const mod = event.metaKey || event.ctrlKey;
    const key = event.key;
    const lower = key.toLowerCase();
    if (key === ' ') { event.preventDefault(); play(); }
    else if (key === 'ArrowLeft' || key === 'ArrowRight') { event.preventDefault(); stop(); seek(Math.round(frame) + (key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 10 : 1)); }
    else if (key === 'Home') { event.preventDefault(); seek(0); }
    else if (key === 'End') { event.preventDefault(); seek(length()); }
    else if ((key === 'Delete' || key === 'Backspace') && !mod) { event.preventDefault(); removeKeys(); }
    else if (mod && lower === 'c') { event.preventDefault(); copyKeys(); }
    else if (mod && lower === 'v') { event.preventDefault(); pasteKeys(); }
    else if (mod && lower === 'a') { event.preventDefault(); selection = new Set(rows.flatMap(r => r.kind === 'prop' ? keysOf(r.node, r.prop).map(k => keyId({ node: r.node, prop: r.prop, frame: k.frame })) : [])); paint(); }
    else if (mod && lower === 'z') { event.preventDefault(); runCommand(event.shiftKey ? 'edit.redo' : 'edit.undo'); }
    else if (mod && lower === 'y') { event.preventDefault(); runCommand('edit.redo'); }
    else if (!mod && lower === 'k') { event.preventDefault(); keyHere(); }
    else if (key === 'Escape') { event.preventDefault(); if (selection.size) { selection.clear(); paint(); } else if (path.length > 1) { path = path.slice(0, -1); frame = 0; paint(); } }
  });
  scroller.addEventListener('wheel', event => {
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    const at = frameAt(event.clientX);
    const before = at * ppf - scroller.scrollLeft;
    ppf = clamp(Math.round(ppf * (event.deltaY < 0 ? 1.25 : 0.8)), 2, 40);
    paint();
    scroller.scrollLeft = at * ppf - before;
  }, { passive: false });

  const drag = (target: HTMLElement, event: PointerEvent, move: (e: PointerEvent) => void, up: (e: PointerEvent) => void): void => {
    target.setPointerCapture(event.pointerId);
    const end = (e: PointerEvent): void => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', end);
      target.removeEventListener('pointercancel', end);
      up(e);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  };

  ticks.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const flag = (event.target as HTMLElement).closest<HTMLElement>('.fw-tl-flag');
    if (flag) { stop(); seek(Number(flag.dataset.frame || 0)); return; }
    event.preventDefault();
    scroller.focus({ preventScroll: true });
    stop();
    const from = frameAt(event.clientX);
    const ranging = event.altKey;
    let to = from;
    if (!ranging) seek(from);
    drag(ticks, event, e => {
      to = frameAt(e.clientX);
      if (ranging) { band.hidden = false; band.style.left = `${Math.min(from, to) * ppf}px`; band.style.width = `${(Math.abs(to - from) + 1) * ppf}px`; } else seek(to);
    }, () => {
      if (ranging && to !== from) void send('timeline.update', { id: currentId(), patch: { range: [Math.min(from, to), Math.max(from, to)] } });
      else if (ranging) paintTicks();
    });
  });
  ticks.addEventListener('dblclick', event => { if (!(event.target as HTMLElement).closest('.fw-tl-flag') && current()?.range) void send('timeline.update', { id: currentId(), patch: { range: null } }); });
  labelsStrip.addEventListener('contextmenu', event => {
    const flag = (event.target as HTMLElement).closest<HTMLElement>('.fw-tl-flag');
    if (!flag) return;
    event.preventDefault();
    const name = flag.textContent || '';
    showContextMenu([{ id: 'remove', label: t('Remove label {0}', [name]), run: () => send('timeline.label.remove', { timeline: currentId(), name }) }], { x: event.clientX, y: event.clientY }, { host: host.overlay, run: host.run });
  });

  list.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('.fw-tl-name')) return;
    const keyNode = target.closest<HTMLElement>('.fw-tl-key');
    const sum = target.closest<HTMLElement>('.fw-tl-sum');
    const clip = target.closest<HTMLElement>('.fw-tl-clip');
    scroller.focus({ preventScroll: true });
    stop();
    const startX = event.clientX, startY = event.clientY;
    if (sum) {
      const row = rows[Array.from(list.children).indexOf(sum.closest('.fw-tl-row') as HTMLElement)];
      if (row?.kind === 'node') {
        const at = Number(sum.dataset.frame);
        if (!(event.shiftKey || event.ctrlKey || event.metaKey)) selection.clear();
        for (const prop of Object.keys(current()?.tracks?.[row.node] || {})) if (keysOf(row.node, prop).some(k => k.frame === at)) selection.add(keyId({ node: row.node, prop, frame: at }));
        seek(at);
        paint();
      }
      return;
    }
    if (clip) {
      event.preventDefault();
      const id = clip.dataset.id || '';
      const start = all()[id]?.start || 0;
      let shift = 0;
      drag(clip, event, e => { shift = clamp(Math.round((e.clientX - startX) / ppf), -start, length() - start); clip.style.translate = `${shift * ppf}px 0`; }, () => {
        if (shift) void send('timeline.update', { id, patch: { start: start + shift } }).then(() => { clip.style.translate = ''; });
        else clip.style.translate = '';
      });
      return;
    }
    if (keyNode) {
      event.preventDefault();
      const id = keyNode.dataset.k || '';
      if (event.ctrlKey || event.metaKey) { if (selection.has(id)) selection.delete(id); else selection.add(id); paint(); return; }
      if (event.shiftKey) selection.add(id);
      else if (!selection.has(id)) selection = new Set([id]);
      paint();
      const picked = selectedRefs();
      const stretch = event.altKey && picked.length > 1;
      const first = Math.min(...picked.map(k => k.frame)), last = Math.max(...picked.map(k => k.frame));
      const grabbed = parseKey(id).frame;
      const fromStart = grabbed === first;
      const nodes = picked.map(k => list.querySelector<HTMLElement>(`.fw-tl-key[data-k="${CSS.escape(keyId(k))}"]`));
      let delta = 0;
      let moved = false;
      const targetOf = (k: KeyRef): number => {
        if (!stretch) return clamp(k.frame + delta, 0, length());
        const span = Math.max(1, fromStart ? last - first : grabbed - first);
        const scale = Math.max(0, (span + (fromStart ? -delta : delta)) / span);
        return fromStart ? clamp(Math.round(last - (last - k.frame) * scale), 0, length()) : clamp(Math.round(first + (k.frame - first) * scale), 0, length());
      };
      drag(keyNode, event, e => {
        if (!moved && Math.abs(e.clientX - startX) < 3) return;
        moved = true;
        delta = Math.round((e.clientX - startX) / ppf);
        if (!stretch) delta = clamp(delta, -first, length() - last);
        picked.forEach((k, i) => { const node = nodes[i]; if (node) node.style.translate = `${(targetOf(k) - k.frame) * ppf}px 0`; });
        host.status(stretch ? t('Stretch keys: {0} frames', [delta]) : t('Move keys: {0} frames', [delta]));
      }, () => {
        if (!moved) { seek(grabbed); paintHead(); return; }
        const moves = picked.map(k => ({ ...k, to: targetOf(k) })).filter(k => k.to !== k.frame);
        const reset = (): void => { for (const node of nodes) if (node?.isConnected) node.style.translate = ''; };
        if (!moves.length) { reset(); return; }
        selection = new Set(picked.map(k => keyId({ ...k, frame: targetOf(k) })));
        void send('timeline.keys.move', { timeline: currentId(), keys: moves.map(k => ({ node: k.node, prop: k.prop, frame: k.frame, to: k.to })) }).then(reset);
      });
      return;
    }
    if (event.pointerType === 'touch') { seek(frameAt(event.clientX)); return; }
    event.preventDefault();
    const box = sheet.getBoundingClientRect();
    const base = event.shiftKey ? new Set(selection) : new Set<string>();
    let moved = false;
    drag(list, event, e => {
      if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 4) return;
      moved = true;
      const x1 = Math.min(startX, e.clientX) - box.left, x2 = Math.max(startX, e.clientX) - box.left;
      const y1 = Math.min(startY, e.clientY) - box.top, y2 = Math.max(startY, e.clientY) - box.top;
      lasso.hidden = false;
      lasso.style.transform = `translate(${x1}px, ${y1}px)`;
      lasso.style.width = `${x2 - x1}px`;
      lasso.style.height = `${y2 - y1}px`;
      const next = new Set(base);
      rows.forEach((row, index) => {
        if (row.kind !== 'prop') return;
        const rowNode = list.children[index] as HTMLElement | undefined;
        const y = rowNode ? list.offsetTop + rowNode.offsetTop + rowNode.offsetHeight / 2 : index * ROW_H;
        if (y < y1 || y > y2) return;
        for (const k of keysOf(row.node, row.prop)) { const x = NAME_W + k.frame * ppf + ppf / 2; if (x >= x1 && x <= x2) next.add(keyId({ node: row.node, prop: row.prop, frame: k.frame })); }
      });
      selection = next;
      for (const node of list.querySelectorAll<HTMLElement>('.fw-tl-key')) node.classList.toggle('is-sel', selection.has(node.dataset.k || ''));
    }, e => {
      lasso.hidden = true;
      if (!moved) { if (!event.shiftKey) selection.clear(); seek(frameAt(e.clientX)); }
      paint();
    });
  });
  list.addEventListener('dblclick', event => {
    const clip = (event.target as HTMLElement).closest<HTMLElement>('.fw-tl-clip, .fw-tl-row-clip .fw-tl-label');
    if (!clip) return;
    const row = rows[Array.from(list.children).indexOf(clip.closest('.fw-tl-row') as HTMLElement)];
    if (row?.kind === 'clip') enterClip(row.id);
  });

  grip.addEventListener('pointerdown', event => {
    event.preventDefault();
    const startY = event.clientY, from = height;
    drag(grip, event, e => { height = clamp(from + startY - e.clientY, 140, Math.max(160, Math.round(innerHeight * 0.6))); panel.style.setProperty('--fw-tl-h', height + 'px'); }, () => remember(HEIGHT_KEY, String(height)));
  });

  const patch = (next: Record<string, unknown>): void => { if (currentId()) void send('timeline.update', { id: currentId(), patch: next }); };
  toStart.addEventListener('click', () => { stop(); seek(current()?.range?.[0] ?? 0); });
  playButton.addEventListener('click', play);
  frameField.addEventListener('change', () => { stop(); seek(Number(frameField.value) || 0); });
  fpsField.addEventListener('change', () => patch({ fps: clamp(Math.round(Number(fpsField.value) || 30), 1, 120) }));
  framesField.addEventListener('change', () => patch({ frames: clamp(Math.round(Number(framesField.value) || 60), 1, 36000) }));
  loopButton.addEventListener('click', () => patch({ loop: !current()?.loop }));
  yoyoButton.addEventListener('click', () => patch({ yoyo: !current()?.yoyo }));
  const setTrigger = (next: Record<string, unknown>): void => {
    const merged: Record<string, unknown> = { ...(current()?.trigger || { on: 'load' }), ...next };
    if (merged.on !== 'scroll') { delete merged.start; delete merged.end; }
    if (merged.node === undefined) delete merged.node;
    patch({ trigger: merged });
  };
  triggerSelect.addEventListener('change', () => {
    const on = triggerSelect.value;
    const node = current()?.trigger?.node || ((on === 'click' || on === 'hover') && inScope(host.selected()) ? host.selected() : undefined);
    if ((on === 'click' || on === 'hover') && !node) { host.status(t('Select the element that starts the timeline first, then pick On click or On hover.'), true); paintHead(); return; }
    setTrigger({ on, node });
  });
  triggerNode.addEventListener('click', () => { if (inScope(host.selected())) setTrigger({ node: host.selected() }); });
  scrollStart.addEventListener('change', () => setTrigger({ start: clamp(Math.round(Number(scrollStart.value)), 0, 100) }));
  scrollEnd.addEventListener('change', () => setTrigger({ end: clamp(Math.round(Number(scrollEnd.value)), 0, 100) }));
  startField.addEventListener('change', () => patch({ start: Math.max(0, Math.round(Number(startField.value) || 0)) }));
  const applyEase = (): void => {
    const name = easeSelect.value;
    if (!name) return;
    const args = easeArgsField.value.trim() || EASE_ARGS[name] || '';
    const ease = name === 'linear' ? null : EASE_ARGS[name] !== undefined && args ? `${name}(${args})` : name;
    void batch(selectedRefs().map(k => ({ command: 'timeline.key.set', params: { timeline: currentId(), node: k.node, prop: k.prop, frame: k.frame, ease } })));
  };
  easeSelect.addEventListener('change', () => { easeArgsField.value = EASE_ARGS[easeSelect.value] || ''; easeArgsField.hidden = EASE_ARGS[easeSelect.value] === undefined; applyEase(); });
  easeArgsField.addEventListener('change', applyEase);
  valueField.addEventListener('change', () => { const [k] = selectedRefs(); if (k && valueField.value.trim()) void send('timeline.key.set', { timeline: currentId(), node: k.node, prop: k.prop, frame: k.frame, value: valueField.value.trim() }); });
  addKey.addEventListener('click', keyHere);
  addRow.addEventListener('click', () => { if (inScope(host.selected())) void send('timeline.track.add', { timeline: currentId(), node: host.selected() }); });
  addLabel.addEventListener('click', () => { labelName.hidden = !labelName.hidden; if (!labelName.hidden) labelName.focus(); });
  labelName.addEventListener('keydown', event => {
    if (event.key === 'Escape') { labelName.hidden = true; return; }
    if (event.key !== 'Enter') return;
    const name = labelName.value.trim();
    if (!name) return;
    labelName.value = '';
    labelName.hidden = true;
    void send('timeline.label.set', { timeline: currentId(), name, frame: Math.round(frame) });
  });
  addNested.addEventListener('click', () => { if (canNest()) void send('timeline.create', { owner: host.selected(), parent: currentId(), start: Math.round(frame) }); });
  removeTimeline.addEventListener('click', () => { const id = currentId(); if (id) { if (path.length > 1) path = path.slice(0, -1); void send('timeline.delete', { id }); } });
  pluginButton.addEventListener('click', () => { showPlugin = !showPlugin; paint(); });
  closeButton.addEventListener('click', () => setOpen(false));
  createMain.addEventListener('click', () => void send('timeline.create', { page: host.page(), name: 'Main' }));

  const offer = (): void => {
    if (!live()) return;
    const s = state();
    if (!plugin.known || plugin.installed || noticed.has(s.site.id) || !Object.keys(readTimelines(s.site)).length) return;
    noticed.add(s.site.id);
    host.notify(t('This project has timelines. Install the Timeline (anime.js) plugin to edit, preview and export them; the timelines stay in the project either way.'), { label: t('Install...'), run: () => { showPlugin = true; setOpen(true); paint(); } });
  };
  plugin.onChange(() => { if (open) paint(); offer(); });
  subscribe(next => {
    if (open) paint();
    if (Object.keys(readTimelines(next.site)).length && !noticed.has(next.site.id)) void plugin.load().then(offer);
  });
  if (open) void plugin.load();

  const commandsList: CommandDef[] = [
    { id: 'window.timeline', label: 'Timeline', menu: 'Window', group: 1, keys: ['Mod+Alt+L'], run: () => setOpen(!open), checked: () => open, enabled: host.ready, description: 'Show or hide the Timeline panel under the canvas: the page\'s main timeline with a row per element, per-property keys and eases, labels, play range, loop and yoyo, nested timelines of groups and components, and the trigger that plays it in the exported page. Needs the optional Timeline (anime.js) plugin.' },
    { id: 'timeline.plugin', label: 'Timeline plugin...', menu: 'Window', group: 1, run: () => { showPlugin = true; if (open) paint(); else setOpen(true); }, enabled: host.ready, description: 'Open the Timeline (anime.js) plugin card: install the latest anime.js from the npm registry after checking its sha512 hash, check for an update, or remove it.' }
  ];
  let picked = '';
  const refresh = (): void => {
    if (!open || !live() || !current() || showPlugin || picked === host.selected()) return;
    picked = host.selected();
    paintHead();
    for (const node of list.querySelectorAll<HTMLElement>('.fw-tl-row-node')) node.classList.toggle('is-picked', node.dataset.key === 'n' + SEP + picked);
  };
  return { commands: commandsList, pluginCard, isOpen: () => open, refresh };
}
