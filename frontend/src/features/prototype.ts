import type { Command, Page, Site } from '../types';
import { hideBrowserMenu } from '../ui/browser-menu';
import { element, text } from '../ui/dom';
import { icon } from '../ui/icons';
import { labelAttr, t } from '../i18n';
import { boardIds } from './boards';
import '../styles/prototype.css';

/**
 * Prototype flows (issue #52). An element on a design board page can carry up to ten flows in boards.flows: a trigger
 * (click, hover, or a delay after its board shows) and what happens in Play: go to a board, open a board as an overlay,
 * close the overlay, or go back. boards.starts names the board Play opens with. Play copies the boards the canvas has
 * already drawn into a frame of its own and runs the flows there with the Web Animations API; nothing of it reaches the
 * canvas, the site or the export.
 */
export type Trigger = 'click' | 'hover' | 'delay';
export type Action = 'board' | 'overlay' | 'close' | 'back' | 'swap';
export type Transition = 'instant' | 'dissolve' | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down' | 'push-left' | 'push-right';
export type Easing = 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out';
export interface Flow { trigger: Trigger; delay?: number; action: Action; target?: string; transition?: Transition; duration?: number; easing?: Easing }
export interface BoardsGroup { pages?: Record<string, { color?: string }>; flows?: Record<string, Flow[]>; starts?: Record<string, string> }

export const TRIGGERS: [Trigger, string][] = [['click', 'On click'], ['hover', 'On hover'], ['delay', 'After delay']];
export const ACTIONS: [Action, string][] = [['board', 'Go to board'], ['overlay', 'Open as overlay'], ['close', 'Close overlay'], ['back', 'Back'], ['swap', 'Change to']];
export const TRANSITIONS: [Transition, string][] = [['instant', 'Instant'], ['dissolve', 'Dissolve'], ['slide-left', 'Slide in from the right'], ['slide-right', 'Slide in from the left'], ['slide-up', 'Slide in from below'], ['slide-down', 'Slide in from above'], ['push-left', 'Push to the left'], ['push-right', 'Push to the right']];

export function readBoards(site: Site): BoardsGroup {
  const group = (site.extensions?.boards || {}) as BoardsGroup;
  return {
    pages: { ...(group.pages || {}) },
    flows: Object.fromEntries(Object.entries(group.flows || {}).map(([id, list]) => [id, list.map(flow => ({ ...flow }))])),
    starts: { ...(group.starts || {}) }
  };
}

export function boardsCommand(group: BoardsGroup): Command {
  const value: BoardsGroup = { pages: group.pages || {} };
  if (group.flows && Object.keys(group.flows).length) value.flows = group.flows;
  if (group.starts && Object.keys(group.starts).length) value.starts = group.starts;
  return { command: 'extension.set', params: { group: 'boards', value } };
}

/** The board an element belongs to on a design board page: the board itself, or the board it sits in. */
export function boardOf(site: Site, page: Page, id: string): string {
  const boards = new Set(boardIds(site, page));
  const parent = new Map<string, string>();
  for (const node of Object.values(site.nodes)) for (const child of node.children) parent.set(child, node.id);
  for (let at: string | undefined = id, depth = 0; at && depth < 400; at = parent.get(at), depth++) if (boards.has(at)) return at;
  return '';
}

const NONE = 'none';
const FRAME_CSP = "default-src 'none'; img-src https: http: data: blob:; media-src https: http: blob:; style-src 'unsafe-inline'; font-src data: http: https:; form-action 'none'";

type Screen = { board: string; node: HTMLElement };

/** The Play window: one frame mounted once, hidden until Play; each board shown is a copy of the canvas's own drawing. */
export class Player {
  readonly element = element('div', 'fw-player');
  private title = element('span', 'fw-player-title');
  private frame = element('iframe', 'fw-player-frame');
  private stage = element('div', 'fw-player-stage');
  private source: Document | null = null;
  private site: Site | null = null;
  private page: Page | null = null;
  private history: string[] = [];
  private current: Screen | null = null;
  private overlays: Screen[] = [];
  private timers: number[] = [];
  private ready: Promise<void>;
  private lastFocus: HTMLElement | null = null;

  constructor(private canvasFrame: HTMLIFrameElement) {
    this.element.hidden = true;
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-modal', 'true');
    labelAttr(this.element, 'aria-label', 'Play prototype');
    const bar = element('div', 'fw-player-bar');
    const restart = element('button', 'fw-player-button');
    restart.type = 'button';
    restart.append(icon('rotate'), element('span', '', t('Restart')));
    restart.addEventListener('click', () => this.restart());
    const close = element('button', 'fw-player-button');
    close.type = 'button';
    close.append(icon('close'));
    labelAttr(close, 'title', 'Close Play (Escape)');
    labelAttr(close, 'aria-label', 'Close Play (Escape)');
    close.addEventListener('click', () => this.close());
    bar.append(this.title, restart, close);
    this.frame.setAttribute('sandbox', 'allow-same-origin allow-scripts');
    labelAttr(this.frame, 'title', 'Prototype');
    this.frame.addEventListener('load', () => { const page = this.frame.contentDocument; if (page) hideBrowserMenu(page); });
    this.ready = new Promise(resolve => this.frame.addEventListener('load', () => resolve(), { once: true }));
    this.frame.srcdoc = `<!doctype html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="${FRAME_CSP}"><style id="fw-copied"></style><style>*{box-sizing:border-box;scrollbar-width:none}*::-webkit-scrollbar{display:none}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}#deck{position:absolute;left:0;top:0;transform-origin:0 0;overflow:hidden}#deck>.screen,#layer>.screen{position:absolute;left:0;top:0;overflow:hidden}#layer{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.4)}#layer.open{display:flex}#layer>.screen{position:relative}a,button{cursor:pointer}</style></head><body><div id="deck"></div><div id="layer"></div></body></html>`;
    this.stage.append(this.frame);
    this.element.append(bar, this.stage);
    window.addEventListener('keydown', event => { if (!this.element.hidden && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(); } }, true);
    window.addEventListener('resize', () => { if (!this.element.hidden) this.fit(); });
  }

  isOpen(): boolean { return !this.element.hidden; }

  async open(site: Site, page: Page): Promise<void> {
    const boards = boardIds(site, page);
    if (!boards.length) throw new Error(t('This page has no boards to play.'));
    this.site = site;
    this.page = page;
    this.source = this.canvasFrame.contentDocument;
    this.lastFocus = document.activeElement as HTMLElement | null;
    this.element.hidden = false;
    await this.ready;
    const doc = this.frame.contentDocument!;
    if (!doc.body.dataset.wired) {
      doc.body.dataset.wired = '1';
      doc.addEventListener('click', event => this.trigger(event.target as Element, 'click'), true);
      doc.addEventListener('pointerover', event => this.trigger(event.target as Element, 'hover'), true);
      doc.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); this.close(); } });
      doc.getElementById('layer')!.addEventListener('click', event => { if (event.target === doc.getElementById('layer')) this.closeOverlay(); });
    }
    const copied = doc.getElementById('fw-copied')!;
    const css = [...(this.source?.querySelectorAll('style') || [])].map(style => style.textContent || '').join('\n');
    if (copied.textContent !== css) copied.textContent = css;
    const html = this.source?.documentElement;
    // The copied canvas sheet says color-scheme: light, and a light frame in the dark editor gets an opaque white backdrop; the frame takes the Play window's own color instead.
    const ground = getComputedStyle(this.element).backgroundColor;
    doc.documentElement.setAttribute('style', `${html?.getAttribute('style') || ''};background:${CSS.supports('color', ground) ? ground : 'transparent'}`);
    if (html?.dataset.theme) doc.documentElement.dataset.theme = html.dataset.theme; else delete doc.documentElement.dataset.theme;
    this.restart();
    this.frame.focus();
  }

  close(): void {
    if (this.element.hidden) return;
    this.clearTimers();
    this.element.hidden = true;
    const doc = this.frame.contentDocument;
    doc?.getElementById('deck')?.replaceChildren();
    doc?.getElementById('layer')?.replaceChildren();
    doc?.getElementById('layer')?.classList.remove('open');
    this.current = null;
    this.overlays = [];
    this.lastFocus?.focus?.({ preventScroll: true });
  }

  restart(): void {
    if (!this.site || !this.page) return;
    const boards = boardIds(this.site, this.page);
    const start = this.flows().starts?.[this.page.id];
    this.history = [];
    this.closeOverlay(true);
    this.show(start && boards.includes(start) ? start : boards[0], 'instant', 0, 'linear');
  }

  private flows(): ReturnType<typeof readBoards> { return readBoards(this.site!); }

  private copy(board: string): HTMLElement | null {
    const original = this.source?.querySelector<HTMLElement>(`[data-fw-id="${CSS.escape(board)}"]`);
    if (!original || !this.frame.contentDocument) return null;
    const clone = this.frame.contentDocument.importNode(original, true) as HTMLElement;
    for (const node of [clone, ...clone.querySelectorAll<HTMLElement>('*')]) {
      node.removeAttribute('data-fw-selected');
      node.removeAttribute('data-fw-marked');
      node.removeAttribute('contenteditable');
      node.removeAttribute('data-fw-reveal');
    }
    clone.style.left = '0';
    clone.style.top = '0';
    clone.style.translate = '';
    const box = original.getBoundingClientRect();
    const screen = this.frame.contentDocument.createElement('div');
    screen.className = 'screen';
    screen.style.width = `${original.offsetWidth || box.width}px`;
    screen.style.height = `${original.offsetHeight || box.height}px`;
    screen.dataset.board = board;
    screen.append(clone);
    return screen;
  }

  private show(board: string, transition: Transition, duration: number, easing: Easing): void {
    const doc = this.frame.contentDocument;
    const screen = this.copy(board);
    if (!doc || !screen) return;
    this.clearTimers();
    const deck = doc.getElementById('deck')!;
    const old = this.current?.node ?? null;
    deck.style.width = screen.style.width;
    deck.style.height = screen.style.height;
    deck.append(screen);
    this.current = { board, node: screen };
    text(this.title, this.site?.nodes[board]?.name ?? board);
    this.fit();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const kind = reduced || !old ? 'instant' : transition;
    const time = kind === 'instant' ? 0 : Math.max(0, duration);
    const frames = this.frames(kind);
    const done = (): void => { if (old && old.isConnected) old.remove(); };
    if (!time || !frames) { done(); this.arm(board); return; }
    screen.animate(frames.incoming, { duration: time, easing, fill: 'both' });
    const outgoing = old && frames.outgoing ? old.animate(frames.outgoing, { duration: time, easing, fill: 'both' }) : null;
    const finish = (outgoing ?? screen.getAnimations()[0])?.finished;
    void finish?.then(done, done);
    this.arm(board);
  }

  private frames(kind: Transition): { incoming: Keyframe[]; outgoing?: Keyframe[] } | null {
    switch (kind) {
      case 'dissolve': return { incoming: [{ opacity: 0 }, { opacity: 1 }] };
      case 'slide-left': return { incoming: [{ transform: 'translateX(100%)' }, { transform: 'none' }] };
      case 'slide-right': return { incoming: [{ transform: 'translateX(-100%)' }, { transform: 'none' }] };
      case 'slide-up': return { incoming: [{ transform: 'translateY(100%)' }, { transform: 'none' }] };
      case 'slide-down': return { incoming: [{ transform: 'translateY(-100%)' }, { transform: 'none' }] };
      case 'push-left': return { incoming: [{ transform: 'translateX(100%)' }, { transform: 'none' }], outgoing: [{ transform: 'none' }, { transform: 'translateX(-100%)' }] };
      case 'push-right': return { incoming: [{ transform: 'translateX(-100%)' }, { transform: 'none' }], outgoing: [{ transform: 'none' }, { transform: 'translateX(100%)' }] };
      default: return null;
    }
  }

  private openOverlay(board: string, transition: Transition, duration: number, easing: Easing): void {
    const doc = this.frame.contentDocument;
    const screen = this.copy(board);
    if (!doc || !screen) return;
    const layer = doc.getElementById('layer')!;
    layer.replaceChildren(screen);
    layer.classList.add('open');
    const view = this.stage.getBoundingClientRect();
    const scale = Math.min(1, (view.width - 48) / (parseFloat(screen.style.width) || 1), (view.height - 48) / (parseFloat(screen.style.height) || 1));
    screen.style.flex = 'none';
    screen.style.transform = scale < 1 ? `scale(${scale.toFixed(4)})` : '';
    this.overlays = [{ board, node: screen }];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frames = this.frames(reduced ? 'instant' : transition);
    if (frames && duration) screen.animate(frames.incoming, { duration, easing, fill: 'both' });
    this.arm(board);
  }

  private closeOverlay(quiet = false): void {
    const layer = this.frame.contentDocument?.getElementById('layer');
    if (!layer || !this.overlays.length) return;
    layer.replaceChildren();
    layer.classList.remove('open');
    this.overlays = [];
    if (!quiet && this.current) this.arm(this.current.board);
  }

  /** Starts the delay flows of every element in a board that has just shown. */
  private arm(board: string): void {
    this.clearTimers();
    const screen = this.overlays.find(entry => entry.board === board)?.node ?? (this.current?.board === board ? this.current.node : null);
    if (!screen) return;
    const flows = this.flows().flows || {};
    for (const node of screen.querySelectorAll<HTMLElement>('[data-fw-id]')) for (const flow of flows[node.dataset.fwId!] || []) {
      if (flow.trigger !== 'delay') continue;
      this.timers.push(window.setTimeout(() => this.run(flow, node), Math.max(0, flow.delay ?? 0)));
    }
  }

  private clearTimers(): void { this.timers.forEach(timer => window.clearTimeout(timer)); this.timers = []; }

  private trigger(target: Element | null, kind: Trigger): void {
    const flows = this.flows().flows || {};
    for (let node = target?.closest?.('[data-fw-id]') as HTMLElement | null; node; node = node.parentElement?.closest('[data-fw-id]') as HTMLElement | null) {
      const flow = (flows[node.dataset.fwId!] || []).find(entry => entry.trigger === kind);
      if (!flow) continue;
      if (kind === 'hover') {
        if (node.dataset.fwHovered === NONE) return;
        node.dataset.fwHovered = NONE;
        node.addEventListener('pointerleave', () => { delete node!.dataset.fwHovered; }, { once: true });
      }
      this.run(flow, node);
      return;
    }
  }

  /** Change to: the element gives its place to another (a variant drawn hidden beside it); while hovering, it comes back on leave. */
  private swap(from: HTMLElement, flow: Flow): void {
    const to = from.ownerDocument.querySelector<HTMLElement>(`[data-fw-id="${CSS.escape(flow.target || '')}"]`);
    if (!to || to === from) return;
    const shown = getComputedStyle(from).display, before = [from.style.display, to.style.display];
    from.style.display = 'none';
    to.style.display = shown === 'none' ? 'block' : shown;
    if (flow.transition === 'dissolve' && !matchMedia('(prefers-reduced-motion: reduce)').matches) to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: flow.duration ?? 300, easing: flow.easing ?? 'ease-out' });
    if (flow.trigger === 'hover') {
      const doc = to.ownerDocument;
      const revert = (): void => {
        doc.removeEventListener('pointermove', moved);
        doc.documentElement.removeEventListener('pointerleave', revert);
        from.style.display = before[0];
        to.style.display = before[1];
        delete from.dataset.fwHovered;
      };
      const moved = (event: PointerEvent): void => {
        const box = to.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) revert();
      };
      doc.addEventListener('pointermove', moved);
      doc.documentElement.addEventListener('pointerleave', revert);
    }
  }

  private run(flow: Flow, from?: HTMLElement): void {
    const transition = flow.transition ?? 'instant', duration = flow.duration ?? 300, easing = flow.easing ?? 'ease-out';
    if (flow.action === 'swap') {
      if (from) this.swap(from, flow);
    } else if (flow.action === 'board' && flow.target && flow.target !== this.current?.board) {
      if (this.current) this.history.push(this.current.board);
      this.closeOverlay(true);
      this.show(flow.target, transition, duration, easing);
    } else if (flow.action === 'overlay' && flow.target) {
      this.openOverlay(flow.target, transition, duration, easing);
    } else if (flow.action === 'close') {
      this.closeOverlay();
    } else if (flow.action === 'back') {
      if (this.overlays.length) { this.closeOverlay(); return; }
      const previous = this.history.pop();
      if (previous) this.show(previous, transition === 'push-left' ? 'push-right' : transition === 'slide-left' ? 'slide-right' : transition, duration, easing);
    }
  }

  private fit(): void {
    const doc = this.frame.contentDocument;
    const deck = doc?.getElementById('deck');
    if (!deck || !this.current) return;
    const w = parseFloat(deck.style.width) || 1, h = parseFloat(deck.style.height) || 1;
    const room = this.stage.getBoundingClientRect();
    const scale = Math.min(1, (room.width - 48) / w, (room.height - 48) / h);
    const left = Math.max(0, (room.width - w * scale) / 2), top = Math.max(0, (room.height - h * scale) / 2);
    const transform = `translate(${Math.round(left)}px, ${Math.round(top)}px) scale(${scale.toFixed(4)})`;
    if (deck.style.transform !== transform) deck.style.transform = transform;
  }
}
