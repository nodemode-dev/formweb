import type { Command, EditorState, Page, Site, SiteNode } from '../types';
import { element, keyed, text } from '../ui/dom';
import type { CommandDef } from '../ui/shell';
import { labelAttr, t } from '../i18n';
import '../styles/boards.css';

/**
 * Design board pages (issue #52). A page listed in the `boards` extension is a free canvas: its root is a sized,
 * relatively placed area and every element directly under the root is a board (a frame, a shape or an image), placed
 * by its own left, top, width and height. The editor draws each board's name above it, moves a board by dragging it
 * or its name, and renames it by double-clicking the name. Boards are not breakpoints: their sizes are free numbers,
 * and nothing about the canvas or the picked breakpoint follows from them.
 */
export type BoardKind = 'frame' | 'rectangle' | 'ellipse' | 'image';
export const BOARD_PRESETS: [string, string, number, number][] = [
  ['desktop', 'Desktop', 1440, 1024], ['laptop', 'Laptop', 1280, 832], ['tablet', 'Tablet', 834, 1194],
  ['phone', 'Phone', 390, 844], ['square', 'Square', 1080, 1080], ['slide', 'Presentation', 1920, 1080]
];
export const BOARD_COLOR = '#e9e9ec';
const GAP = 80, MARGIN = 160, MIN_W = 1600, MIN_H = 1000, THRESHOLD = 4;

type BoardPages = Record<string, { color?: string }>;
export const boardPages = (site: Site): BoardPages => ({ ...(((site.extensions?.boards as { pages?: BoardPages } | undefined)?.pages) || {}) });
export const isBoardPage = (site: Site, pageId: string): boolean => !!boardPages(site)[pageId];
const px = (value: string | undefined): number => { const n = parseFloat(value ?? ''); return Number.isFinite(n) ? n : 0; };
const r1 = (n: number): string => `${Math.round(n * 10) / 10}px`;

export interface BoardBox { id: string; x: number; y: number; w: number; h: number }
export function boardBox(node: SiteNode): BoardBox {
  return { id: node.id, x: px(node.styles.left), y: px(node.styles.top), w: px(node.styles.width), h: px(node.styles.height) };
}
export function boardIds(site: Site, page: Page): string[] {
  return isBoardPage(site, page.id) ? [...(site.nodes[page.root]?.children || [])].filter(id => !!site.nodes[id]) : [];
}

/** The canvas around the boards: room for every board plus a margin, never smaller than a large screen. */
export function canvasSize(site: Site, page: Page, extra: BoardBox[] = []): { w: number; h: number } {
  const boxes = [...boardIds(site, page).map(id => boardBox(site.nodes[id])), ...extra];
  return {
    w: Math.ceil(Math.max(MIN_W, ...boxes.map(b => b.x + b.w + MARGIN))),
    h: Math.ceil(Math.max(MIN_H, ...boxes.map(b => b.y + b.h + MARGIN)))
  };
}

function growCommand(site: Site, page: Page, extra: BoardBox[]): Command | null {
  const size = canvasSize(site, page, extra);
  const root = site.nodes[page.root];
  if (!root || (px(root.styles.width) >= size.w && px(root.styles['min-height']) >= size.h)) return null;
  return { command: 'node.update', params: { id: page.root, patch: { styles: { width: `${Math.max(size.w, px(root.styles.width))}px`, 'min-height': `${Math.max(size.h, px(root.styles['min-height']))}px` } } } };
}

/** A new design board page with one Desktop frame, as one batch. */
export function newBoardPageCommands(site: Site, uuid: (prefix: string) => string): { commands: Command[]; page: string; root: string; frame: string } {
  const page = uuid('page'), root = uuid('page-root'), frame = uuid('board');
  const slugs = new Set(site.pages.map(p => p.slug.replace(/^\/+/, '').toLowerCase()));
  let slug = 'design-board';
  for (let n = 2; slugs.has(slug); n++) slug = `design-board-${n}`;
  const names = new Set(site.pages.map(p => p.name));
  let name = 'Design board';
  for (let n = 2; names.has(name); n++) name = `Design board ${n}`;
  const pages = boardPages(site);
  pages[page] = { color: BOARD_COLOR };
  const [, , w, h] = BOARD_PRESETS[0];
  return {
    page, root, frame,
    commands: [
      { command: 'page.add', params: { id: page, root, name, slug: '/' + slug } },
      { command: 'node.update', params: { id: root, patch: { styles: { position: 'relative', width: `${MIN_W + w}px`, 'min-height': `${MIN_H + h}px`, background: BOARD_COLOR, margin: '0' } } } },
      { command: 'page.update', params: { id: page, patch: { seo: { title: name, description: '', noindex: true } } } },
      { command: 'extension.set', params: { group: 'boards', value: { pages } } },
      { command: 'node.add', params: { parent: root, node: { id: frame, tag: 'div', name: 'Desktop', text: '', attrs: {}, styles: { position: 'absolute', left: `${GAP}px`, top: `${GAP}px`, width: `${w}px`, height: `${h}px`, background: '#ffffff', overflow: 'hidden' } } } }
    ]
  };
}

/** One new board to the right of the others, and the canvas grown to hold it. */
export function boardCommands(site: Site, page: Page, kind: BoardKind, size: [number, number], name: string, id: string, src = ''): Command[] {
  const boxes = boardIds(site, page).map(b => boardBox(site.nodes[b]));
  const x = boxes.length ? Math.max(...boxes.map(b => b.x + b.w)) + GAP : GAP;
  const y = boxes.length ? Math.min(...boxes.map(b => b.y)) : GAP;
  const [w, h] = size;
  const styles: Record<string, string> = { position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` };
  let tag = 'div';
  const attrs: Record<string, string> = {};
  if (kind === 'frame') Object.assign(styles, { background: '#ffffff', overflow: 'hidden' });
  if (kind === 'rectangle') styles.background = '#d9d9d9';
  if (kind === 'ellipse') Object.assign(styles, { background: '#d9d9d9', 'border-radius': '50%' });
  if (kind === 'image') { tag = 'img'; attrs.src = src; attrs.alt = name; styles['object-fit'] = 'cover'; }
  const list: Command[] = [{ command: 'node.add', params: { parent: page.root, node: { id, tag, name, text: '', attrs, styles } } }];
  const grow = growCommand(site, page, [{ id, x, y, w, h }]);
  if (grow) list.push(grow);
  return list;
}

export function moveCommands(site: Site, page: Page, id: string, x: number, y: number): Command[] {
  const box = { ...boardBox(site.nodes[id]), x: Math.max(0, x), y: Math.max(0, y) };
  const list: Command[] = [{ command: 'node.update', params: { id, patch: { styles: { left: r1(box.x), top: r1(box.y) } } } }];
  const grow = growCommand(site, page, [box]);
  if (grow) list.push(grow);
  return list;
}

type Host = {
  frame: HTMLIFrameElement;
  stage: HTMLElement;
  overlay: HTMLElement;
  loaded: () => Promise<unknown>;
  state: () => EditorState;
  page: () => Page;
  editing: () => boolean;
  select: (id: string) => void;
  commands: (batch: Command[]) => Promise<unknown>;
  status: (message: string, error?: boolean) => void;
  newPage: () => Promise<void>;
  insert: () => void;
};

type Label = { id: string; name: string; x: number; y: number };

export function installBoards(host: Host): { commands: CommandDef[]; refresh(): void } {
  const layer = element('div', 'fw-boards');
  layer.hidden = true;
  host.overlay.append(layer);
  let renaming = '';
  let queued = 0;
  let drag: { id: string; startX: number; startY: number; x: number; y: number; dx: number; dy: number; moved: boolean; node: HTMLElement | null; scale: number } | null = null;

  // The editor's state throws until the engine is connected; menus and the first frames ask before that.
  const site = (): Site | null => { try { return host.state().site; } catch { return null; } };
  const docOf = (): Document | null => host.frame.contentDocument;
  const nodeOf = (id: string): HTMLElement | null => docOf()?.querySelector<HTMLElement>(`[data-fw-id="${CSS.escape(id)}"]`) ?? null;
  const scale = (): number => host.frame.getBoundingClientRect().width / (host.frame.offsetWidth || 1);

  function place(): void {
    queued = 0;
    const current = site();
    const page = current ? host.page() : null;
    const ids = current && page && host.editing() ? boardIds(current, page) : [];
    layer.hidden = !ids.length;
    if (!ids.length) return;
    const stage = host.stage.getBoundingClientRect(), frame = host.frame.getBoundingClientRect(), k = scale();
    const box = `${Math.round(stage.left)}px,${Math.round(stage.top)}px,${Math.round(stage.width)}px,${Math.round(stage.height)}px`;
    if (layer.dataset.box !== box) {
      layer.dataset.box = box;
      Object.assign(layer.style, { left: `${stage.left}px`, top: `${stage.top}px`, width: `${stage.width}px`, height: `${stage.height}px` });
    }
    const labels: Label[] = [];
    for (const id of ids) {
      const node = nodeOf(id);
      if (!node) continue;
      const r = node.getBoundingClientRect();
      labels.push({ id, name: current!.nodes[id].name, x: frame.left - stage.left + r.left * k, y: frame.top - stage.top + r.top * k });
    }
    keyed(layer, labels, item => item.id, item => {
      const tag = element('div', 'fw-board-label');
      tag.append(element('span', 'fw-board-name'));
      const input = element('input', 'fw-board-rename');
      input.hidden = true;
      labelAttr(input, 'aria-label', 'Board name');
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); input.blur(); }
        if (event.key === 'Escape') { event.preventDefault(); input.value = host.state().site.nodes[item.id]?.name ?? ''; input.blur(); }
      });
      input.addEventListener('blur', () => {
        const name = input.value.trim(), before = host.state().site.nodes[item.id]?.name ?? '';
        renaming = '';
        input.hidden = true;
        (tag.children[0] as HTMLElement).hidden = false;
        if (name && name !== before) void host.commands([{ command: 'node.update', params: { id: item.id, patch: { name } } }]).catch(error => host.status(String(error instanceof Error ? error.message : error), true));
      });
      tag.append(input);
      tag.addEventListener('pointerdown', event => { if (event.button === 0 && renaming !== item.id) start(item.id, event.clientX / scale(), event.clientY / scale(), event); });
      tag.addEventListener('dblclick', () => {
        renaming = item.id;
        input.value = host.state().site.nodes[item.id]?.name ?? '';
        (tag.children[0] as HTMLElement).hidden = true;
        input.hidden = false;
        input.focus();
        input.select();
      });
      return tag;
    }, (tag, item) => {
      text(tag.children[0] as HTMLElement, item.name);
      const shift = drag && drag.id === item.id && !drag.node ? { x: drag.dx * k, y: drag.dy * k } : { x: 0, y: 0 };
      const translate = `${Math.round(item.x + shift.x)}px ${Math.round(item.y + shift.y - 20)}px`;
      if (tag.style.translate !== translate) tag.style.translate = translate;
    });
  }

  function refresh(): void { if (!queued) queued = requestAnimationFrame(place); }

  function start(id: string, x: number, y: number, event: PointerEvent): void {
    const site = host.state().site;
    const node = site.nodes[id];
    if (!node || !host.editing()) return;
    const box = boardBox(node);
    drag = { id, startX: x, startY: y, x: box.x, y: box.y, dx: 0, dy: 0, moved: false, node: nodeOf(id), scale: scale() };
    // The press keeps every move event in the document it started in, so the coordinates never switch between the canvas and the window.
    (event.target as Element).setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  function move(x: number, y: number): void {
    if (!drag) return;
    drag.dx = x - drag.startX;
    drag.dy = y - drag.startY;
    if (!drag.moved && Math.hypot(drag.dx, drag.dy) < THRESHOLD) return;
    drag.moved = true;
    if (drag.node) drag.node.style.translate = `${drag.dx}px ${drag.dy}px`;
    refresh();
  }

  async function end(): Promise<void> {
    const done = drag;
    drag = null;
    if (!done) return;
    if (!done.moved) { host.select(done.id); refresh(); return; }
    try {
      await host.commands(moveCommands(host.state().site, host.page(), done.id, done.x + done.dx, done.y + done.dy));
      host.select(done.id);
    } catch (error) {
      host.status(error instanceof Error ? error.message : String(error), true);
    }
    if (done.node) done.node.style.translate = '';
    refresh();
  }

  function cancel(): void {
    if (drag?.node) drag.node.style.translate = '';
    drag = null;
    refresh();
  }

  void host.loaded().then(() => {
    const doc = docOf();
    if (!doc) return;
    doc.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = (event.target as Element | null)?.closest?.('[data-fw-id]') as HTMLElement | null;
      const id = target?.dataset.fwId ?? '';
      const current = site();
      if (!id || !current || !boardIds(current, host.page()).includes(id)) return;
      if ((event.target as HTMLElement).isContentEditable) return;
      event.stopPropagation();
      start(id, event.clientX, event.clientY, event);
    }, true);
    doc.addEventListener('pointermove', event => move(event.clientX, event.clientY));
    doc.addEventListener('pointerup', () => void end());
    doc.addEventListener('pointercancel', cancel);
    doc.addEventListener('scroll', refresh, true);
    doc.addEventListener('keydown', event => { if (event.key === 'Escape' && drag) cancel(); });
    refresh();
  });
  window.addEventListener('pointermove', event => { if (drag) { const k = scale(); move(event.clientX / k, event.clientY / k); } });
  window.addEventListener('pointerup', () => { if (drag) void end(); });
  window.addEventListener('resize', refresh);
  host.stage.addEventListener('scroll', refresh, true);
  new ResizeObserver(refresh).observe(host.stage);

  const onBoard = (): boolean => { const current = site(); return !!current && isBoardPage(current, host.page().id); };
  return {
    refresh,
    commands: [
      { id: 'page.add-board', label: 'New design board page', menu: 'Page', run: () => host.newPage(), description: 'Add a design board page: a free canvas where frames, shapes and images are placed and moved freely, each with its name above it.' },
      { id: 'insert.board', label: 'Frame...', menu: 'Insert', keys: ['F'], run: () => host.insert(), enabled: onBoard, description: 'Add a frame, rectangle, ellipse or image to the open design board page, with a preset or a typed size.' }
    ]
  };
}

export function boardNote(): string { return t('Boards are placed freely. Drag a board or its name to move it, and double-click the name to rename it.'); }
