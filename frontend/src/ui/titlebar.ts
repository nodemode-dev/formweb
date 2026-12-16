import { element, text } from './dom';

export interface TitlebarState { own: boolean; desktop: boolean; setting: boolean }
type Edge = 'North' | 'South' | 'East' | 'West' | 'NorthEast' | 'NorthWest' | 'SouthEast' | 'SouthWest';
type Core = { invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> };

const MINIMIZE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M3.5 8.5h9"/></svg>';
const MAXIMIZE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" rx="0.5"/></svg>';
const RESTORE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="3.5" y="5.5" width="7" height="7" rx="0.5"/><path d="M5.5 5.5v-2h7v7h-2"/></svg>';
const CLOSE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
const EDGES: Edge[] = ['North', 'South', 'East', 'West', 'NorthEast', 'NorthWest', 'SouthEast', 'SouthWest'];

export const titlebar: TitlebarState = { own: false, desktop: false, setting: false };
const inDesktop = (): boolean => '__TAURI_INTERNALS__' in window && !/Mac/.test(navigator.platform);
export const linuxDesktop = (): boolean => inDesktop() && /Linux/.test(navigator.platform);
const core = (): Core | undefined => (window as unknown as { __TAURI__?: { core?: Core } }).__TAURI__?.core;
let maxed = false;

async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T | null> {
  const shell = core();
  if (!inDesktop() || !shell) return null;
  try { return await shell.invoke<T>(command, args); } catch { return null; }
}

async function win() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

function apply(): void {
  const root = document.documentElement;
  if (root.classList.contains('has-own-titlebar') !== titlebar.own) root.classList.toggle('has-own-titlebar', titlebar.own);
  const edges = titlebar.own && /Linux/.test(navigator.platform);
  if (root.classList.contains('has-resize-edges') !== edges) root.classList.toggle('has-resize-edges', edges);
}

function control(kind: string, label: string, svg: string): HTMLButtonElement {
  const node = element('button', `fw-winctl-btn fw-winctl-${kind}`);
  node.type = 'button';
  node.dataset.w = kind;
  node.title = label;
  node.setAttribute('aria-label', label);
  node.innerHTML = svg;
  return node;
}

export const windowTitle = element('span', 'fw-win-title', 'FormWeb');

export function setWindowTitle(name: string): void {
  text(windowTitle, name ? `${name} · FormWeb` : 'FormWeb');
}

export function windowControls(): HTMLElement {
  const box = element('div', 'fw-winctl');
  const max = control('max', 'Maximize', MAXIMIZE);
  box.append(control('min', 'Minimize', MINIMIZE), max, control('close', 'Close', CLOSE));
  box.addEventListener('click', event => {
    const pressed = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-w]');
    if (!pressed) return;
    void win().then(w => (pressed.dataset.w === 'min' ? w.minimize() : pressed.dataset.w === 'max' ? w.toggleMaximize() : w.close()));
  });
  const edges = element('div', 'fw-resize-edges');
  for (const dir of EDGES) {
    const edge = element('div', 'fw-resize');
    edge.dataset.dir = dir;
    edge.addEventListener('mousedown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      void win().then(w => w.startResizeDragging(dir));
    });
    edges.append(edge);
  }
  document.body.append(edges);
  const syncMax = async (): Promise<void> => {
    const on = !!(await (await win()).isMaximized().catch(() => false));
    if (on === maxed) return;
    maxed = on;
    max.innerHTML = on ? RESTORE : MAXIMIZE;
    max.title = on ? 'Restore' : 'Maximize';
    max.setAttribute('aria-label', max.title);
  };
  if (inDesktop()) {
    titlebar.own = (window as unknown as { __FORMWEB_TITLEBAR?: string }).__FORMWEB_TITLEBAR === 'own';
    apply();
    void invoke<TitlebarState>('titlebar_get').then(got => { if (got) { Object.assign(titlebar, got); apply(); } });
    void win().then(async w => { await w.onResized(() => void syncMax()); await syncMax(); }).catch(() => undefined);
  }
  return box;
}

export function desktopTitlebarRow(): HTMLElement {
  const box = element('input');
  box.type = 'checkbox';
  const row = element('label', 'checkbox-field');
  row.append(box, element('span', '', "Use the desktop's titlebar"));
  row.hidden = true;
  if (!linuxDesktop()) return row;
  box.addEventListener('change', () => void invoke<TitlebarState>('titlebar_set', { desktop: box.checked }).then(next => {
    if (!next) { box.checked = titlebar.desktop; return; }
    Object.assign(titlebar, next);
    apply();
  }));
  void invoke<TitlebarState>('titlebar_get').then(got => {
    if (!got) return;
    Object.assign(titlebar, got);
    box.checked = got.desktop;
    row.hidden = !got.setting;
  });
  return row;
}
