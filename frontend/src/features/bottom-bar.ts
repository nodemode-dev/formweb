import { element } from '../ui/dom';
import { icon, type Icon } from '../ui/icons';
import { labelAttr, t, onLanguage } from '../i18n';
import { commands, formatKeys } from '../commands/registry';
import type { CommandDef } from '../ui/shell';
import '../styles/bottom-bar.css';

const KEY = 'formweb.bottom-toolbar';
type Tool = readonly [cmd: string, symbol: Icon];
const TOOLS: readonly Tool[] = [
  ['edit.select-mode', 'cursor'], ['insert.board', 'frame'], ['insert.quick', 'box'], ['vector.panel', 'pen'],
  ['edit.text', 'text'], ['insert.stock', 'image'], ['view.search', 'bolt']
];
const PANELS: readonly Tool[] = [['window.design', 'sliders'], ['window.motion', 'motion'], ['prototype.play', 'play'], ['window.inspect', 'code']];

function remembered(): boolean {
  try { return localStorage.getItem(KEY) !== '0'; } catch { return true; }
}

function remember(on: boolean): void {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { }
}

export interface BottomBarHost {
  panel: HTMLElement;
  editing: () => boolean;
}

export function installBottomBar(host: BottomBarHost): { commands: CommandDef[]; refresh(): void } {
  let on = remembered();
  let queued = 0;
  const bar = element('div', 'fw-bottombar');
  bar.setAttribute('role', 'toolbar');
  labelAttr(bar, 'aria-label', 'Bottom toolbar');
  bar.dataset.ownKeys = '';
  const buttons: HTMLButtonElement[] = [];
  const group = (tools: readonly Tool[]): HTMLElement => {
    const node = element('div', 'fw-bottombar-group');
    for (const [cmd, symbol] of tools) {
      const button = element('button', 'fw-bottombar-btn');
      button.type = 'button';
      button.dataset.cmd = cmd;
      button.append(icon(symbol));
      node.append(button);
      buttons.push(button);
    }
    return node;
  };
  bar.append(group(TOOLS), element('span', 'fw-bottombar-sep'), group(PANELS));
  bar.hidden = true;
  host.panel.append(bar);

  const titles = (): void => {
    for (const button of buttons) {
      const command = commands.get(button.dataset.cmd || '');
      if (!command) continue;
      const name = t(commands.label(command));
      const keys = command.keys?.[0] ? ` (${formatKeys(command.keys[0])})` : '';
      if (button.title !== name + keys) button.title = name + keys;
      if (button.getAttribute('aria-label') !== name) button.setAttribute('aria-label', name);
    }
  };

  function paint(): void {
    queued = 0;
    const hide = !on || !host.editing();
    if (bar.hidden !== hide) bar.hidden = hide;
    if (hide) return;
    for (const button of buttons) {
      const command = commands.get(button.dataset.cmd || '');
      const off = !command || !commands.enabled(command);
      if (button.disabled !== off) button.disabled = off;
      const pressed = command?.checked ? String(!!command.checked()) : null;
      if (pressed === null) { if (button.hasAttribute('aria-pressed')) button.removeAttribute('aria-pressed'); }
      else if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
  }

  function refresh(): void { if (!queued) queued = requestAnimationFrame(paint); }

  for (const type of ['click', 'keyup', 'pointerup']) document.addEventListener(type, refresh, true);
  onLanguage(titles);

  const toggle = (): void => {
    on = !on;
    remember(on);
    refresh();
  };
  return {
    refresh: () => { titles(); refresh(); },
    commands: [{ id: 'view.bottom-toolbar', label: 'Bottom toolbar', menu: 'View', group: 1, checked: () => on, run: toggle, description: 'Show or hide the floating toolbar at the bottom of the canvas: select several, frame, quick insert, vector, text, stock images and command search on the left, and the Design, Motion, prototype and Inspect panels on the right. The choice is kept on this computer.' }]
  };
}
