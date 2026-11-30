import { element } from './dom';
import { label, labelAttr } from '../i18n';
import { isMac } from '../commands/registry';

export interface MenuItem {
  id: string;
  label: string;
  enabled?: boolean;
  title?: string;
  keys?: string;
  checked?: boolean;
  raw?: boolean;
  run: () => unknown;
}
export interface MenuSeparator { separator: true }
export type MenuEntry = MenuItem | MenuSeparator;
export type MenuAnchor = { x: number; y: number } | HTMLElement;
export interface MenuOptions {
  host: HTMLElement;
  className?: string;
  run?: (action: () => unknown) => unknown;
  returnFocus?: HTMLElement | null;
}
export interface OpenMenu { element: HTMLElement; close: (restore?: boolean) => void }

const EDGE = 4;
const MENU_SHARE = 0.75;
const MORE_CHEVRON = '<svg viewBox="0 0 12 8"><path d="M1.5 1.5 6 6l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let current: OpenMenu | null = null;

export const menuCap = (top: number): number => Math.max(0, Math.min(Math.floor(window.innerHeight * MENU_SHARE), Math.floor(window.innerHeight - top - EDGE)));

export function barFloor(): number {
  const bar = document.querySelector('.fw-menubar')?.getBoundingClientRect();
  return bar && bar.width > 0 && bar.height > 0 ? bar.bottom + EDGE : EDGE;
}

export function showMore(card: HTMLElement, list: HTMLElement, instant = false): void {
  const more = !card.hidden && list.scrollHeight - list.clientHeight - list.scrollTop > 1;
  if (instant) card.classList.add('no-fade');
  card.classList.toggle('has-more', more);
  if (instant) { void getComputedStyle(card.lastElementChild ?? card).opacity; card.classList.remove('no-fade'); }
}

export function menuCard(className: string): { card: HTMLElement; list: HTMLElement } {
  const card = element('div', className);
  card.setAttribute('role', 'menu');
  const list = element('div', 'fw-menu-list');
  list.setAttribute('role', 'none');
  const hint = element('div', 'fw-menu-hint');
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = MORE_CHEVRON;
  card.append(list, hint);
  list.addEventListener('scroll', () => showMore(card, list), { passive: true });
  return { card, list };
}

export function keepInView(list: HTMLElement, row: HTMLElement): void {
  const box = list.getBoundingClientRect();
  const at = row.getBoundingClientRect();
  const fade = list.parentElement?.classList.contains('has-more') ? Math.min(88, list.clientHeight * 0.4) : 0;
  if (at.top < box.top) list.scrollTop -= box.top - at.top;
  else if (at.bottom > box.bottom - fade) list.scrollTop += at.bottom - (box.bottom - fade);
}

export function isSeparator(entry: MenuEntry): entry is MenuSeparator {
  return 'separator' in entry && entry.separator === true;
}

export function closeContextMenu(): void {
  current?.close(false);
}

/* Ctrl+click is a right-click only on a Mac; elsewhere it adds to the selection and must never open a menu. */
export function ctrlClickOffMac(event: MouseEvent): boolean {
  return !isMac && event.ctrlKey && event.button === 0;
}

export function menuKeyPressed(event: KeyboardEvent): boolean {
  return event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey);
}

export function anchorOf(event: MouseEvent, fallback: HTMLElement): MenuAnchor {
  return event.button < 0 || (event.clientX === 0 && event.clientY === 0) ? fallback : { x: event.clientX, y: event.clientY };
}

function place(menu: HTMLElement, list: HTMLElement, anchor: MenuAnchor): void {
  let x: number;
  let y: number;
  if (anchor instanceof HTMLElement) {
    const box = anchor.getBoundingClientRect();
    x = box.left + Math.min(24, box.width / 2);
    y = box.bottom;
  } else ({ x, y } = anchor);
  const floor = barFloor();
  menu.style.maxHeight = `${menuCap(floor)}px`;
  list.scrollTop = 0;
  const size = menu.getBoundingClientRect();
  const left = Math.max(EDGE, Math.min(x, window.innerWidth - size.width - EDGE));
  const top = y + size.height + EDGE > window.innerHeight && anchor instanceof HTMLElement
    ? anchor.getBoundingClientRect().top - size.height
    : Math.min(y, window.innerHeight - size.height - EDGE);
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(Math.max(floor, top))}px`;
  showMore(menu, list, true);
}

export function showContextMenu(entries: readonly MenuEntry[], anchor: MenuAnchor, options: MenuOptions): OpenMenu {
  current?.close(false);
  const { card: menu, list } = menuCard('fw-menu' + (options.className ? ' ' + options.className : ''));
  menu.style.left = '0px';
  menu.style.top = '0px';
  menu.style.visibility = 'hidden';
  const opener = options.returnFocus === undefined ? (document.activeElement as HTMLElement | null) : options.returnFocus;
  const items: HTMLButtonElement[] = [];
  const close = (restore = true): void => {
    if (current !== open) return;
    current = null;
    menu.remove();
    document.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('keydown', keys, true);
    window.removeEventListener('blur', blur);
    window.removeEventListener('resize', blur);
    if (restore && opener?.isConnected) opener.focus({ preventScroll: true });
  };
  const outside = (down: Event): void => { if (!menu.contains(down.target as Node)) close(false); };
  const blur = (): void => close(false);
  const enabled = (): HTMLButtonElement[] => items.filter(item => !item.disabled);
  const reach = (row: HTMLButtonElement | undefined): void => { if (!row) return; row.focus({ preventScroll: true }); keepInView(list, row); };
  const move = (step: number): void => {
    const rows = enabled();
    if (!rows.length) return;
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    const next = at < 0 ? (step > 0 ? 0 : rows.length - 1) : (at + step + rows.length) % rows.length;
    reach(rows[next]);
  };
  const keys = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') close();
    else if (event.key === 'Tab') { close(false); return; }
    else if (event.key === 'ArrowDown') move(1);
    else if (event.key === 'ArrowUp') move(-1);
    else if (event.key === 'Home') reach(enabled()[0]);
    else if (event.key === 'End') reach(enabled().at(-1));
    else if (event.key === 'Enter' || event.key === ' ') {
      const focused = document.activeElement;
      if (focused instanceof HTMLButtonElement && menu.contains(focused) && !focused.disabled) focused.click();
    } else if (!menuKeyPressed(event)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  for (const entry of entries) {
    if (isSeparator(entry)) {
      if (list.lastElementChild && !list.lastElementChild.classList.contains('fw-menu-sep')) list.append(element('div', 'fw-menu-sep'));
      continue;
    }
    const on = entry.enabled !== false;
    const row = element('button', 'fw-menu-item');
    row.type = 'button';
    row.tabIndex = -1;
    row.dataset.command = entry.id;
    row.setAttribute('role', entry.checked === undefined ? 'menuitem' : 'menuitemcheckbox');
    if (entry.checked !== undefined) { row.setAttribute('aria-checked', String(entry.checked)); row.classList.toggle('is-checked', entry.checked); }
    row.disabled = !on;
    const name = element('span', 'fw-menu-label');
    if (entry.raw) {
      row.title = entry.title || entry.label;
      row.dataset.noI18n = '';
      name.textContent = entry.label;
    } else {
      labelAttr(row, 'title', entry.title || entry.label);
      label(name, entry.label);
    }
    row.append(element('span', 'fw-menu-check'), name, element('span', 'fw-menu-keys', entry.keys || ''));
    row.addEventListener('click', () => {
      close();
      const action = entry.run;
      if (options.run) void options.run(action); else action();
    });
    list.append(row);
    items.push(row);
  }
  if (list.lastElementChild?.classList.contains('fw-menu-sep')) list.lastElementChild.remove();
  const open: OpenMenu = { element: menu, close };
  current = open;
  options.host.append(menu);
  place(menu, list, anchor);
  menu.style.visibility = '';
  document.addEventListener('pointerdown', outside, true);
  window.addEventListener('keydown', keys, true);
  window.addEventListener('blur', blur);
  window.addEventListener('resize', blur);
  enabled()[0]?.focus({ preventScroll: true });
  return open;
}
