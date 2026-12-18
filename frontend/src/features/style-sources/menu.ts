import { label } from '../../i18n';
import { element } from '../../ui/dom';

export interface PopRow {
  id: string;
  label: string;
  raw?: boolean;
  hint?: string;
  danger?: boolean;
  enabled?: boolean;
  checked?: boolean;
  marked?: boolean;
  run(): unknown;
}
export interface PopGroup { title?: string; rawTitle?: boolean; dot?: boolean; rows: PopRow[] }
export interface PopOptions { host: HTMLElement; className?: string; returnFocus?: HTMLElement | null; onClose?(): void }
export interface OpenPop { element: HTMLElement; close(restore?: boolean): void }

const EDGE = 6;
let open: OpenPop | null = null;

export function closePop(): void { open?.close(false); }

// Places a fixed card under the anchor, or above it when there is no room, measured before it is shown so it never jumps.
export function place(card: HTMLElement, anchor: HTMLElement): void {
  card.style.visibility = 'hidden';
  card.style.left = '0px';
  card.style.top = '0px';
  const box = anchor.getBoundingClientRect();
  const size = card.getBoundingClientRect();
  const left = Math.max(EDGE, Math.min(box.left, window.innerWidth - size.width - EDGE));
  const below = box.bottom + 4;
  const top = below + size.height > window.innerHeight - EDGE ? Math.max(EDGE, box.top - size.height - 4) : below;
  card.style.left = `${Math.round(left)}px`;
  card.style.top = `${Math.round(top)}px`;
  card.style.visibility = '';
}

export function openPop(groups: PopGroup[], anchor: HTMLElement, options: PopOptions): OpenPop {
  open?.close(false);
  const card = element('div', `fw-pop ${options.className || ''}`.trim());
  card.setAttribute('role', 'menu');
  card.dataset.ownKeys = '';
  const hint = element('div', 'fw-pop-hint');
  hint.setAttribute('aria-live', 'polite');
  const rows: { node: HTMLButtonElement; row: PopRow }[] = [];
  const showHint = (row: PopRow | undefined): void => {
    const english = row?.hint || '';
    hint.hidden = !english;
    if (english) label(hint, english);
  };
  for (const group of groups) {
    if (!group.rows.length) continue;
    const block = element('div', 'fw-pop-group');
    block.setAttribute('role', 'group');
    if (group.title) {
      const head = element('div', 'fw-pop-title');
      if (group.rawTitle) { head.textContent = group.title; head.dataset.noI18n = ''; } else label(head, group.title);
      if (group.dot) head.append(element('span', 'fw-pop-dot'));
      block.append(head);
    }
    for (const row of group.rows) {
      const node = element('button', 'fw-pop-row');
      node.type = 'button';
      node.setAttribute('role', 'menuitem');
      node.dataset.id = row.id;
      const text = element('span', 'fw-pop-label');
      if (row.raw) { text.textContent = row.label; text.dataset.noI18n = ''; } else label(text, row.label);
      node.append(text);
      if (row.marked) node.append(element('span', 'fw-pop-mark'));
      node.classList.toggle('is-danger', !!row.danger);
      node.classList.toggle('is-checked', !!row.checked);
      if (row.checked) node.setAttribute('aria-current', 'true');
      node.disabled = row.enabled === false;
      node.addEventListener('pointerenter', () => showHint(row));
      node.addEventListener('focus', () => showHint(row));
      node.addEventListener('click', () => { handle.close(true); void row.run(); });
      rows.push({ node, row });
      block.append(node);
    }
    card.append(block);
  }
  card.append(hint);
  showHint(rows.find(entry => !entry.node.disabled)?.row);
  const live = (): HTMLButtonElement[] => rows.map(entry => entry.node).filter(node => !node.disabled);
  card.addEventListener('keydown', event => {
    const list = live();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? (at + 1) % list.length : (at - 1 + list.length) % list.length;
      list[next]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      list[event.key === 'Home' ? 0 : list.length - 1]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      handle.close(true);
    } else if (event.key === 'Tab') handle.close(false);
  });
  const outside = (event: PointerEvent): void => { if (!card.contains(event.target as Node) && !anchor.contains(event.target as Node)) handle.close(false); };
  const away = (): void => handle.close(false);
  const handle: OpenPop = {
    element: card,
    close(restore = false) {
      if (open !== handle) return;
      open = null;
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', away);
      window.removeEventListener('blur', away);
      card.remove();
      anchor.setAttribute('aria-expanded', 'false');
      if (restore) (options.returnFocus ?? anchor).focus({ preventScroll: true });
      options.onClose?.();
    }
  };
  open = handle;
  options.host.append(card);
  place(card, anchor);
  anchor.setAttribute('aria-expanded', 'true');
  window.addEventListener('pointerdown', outside, true);
  window.addEventListener('resize', away);
  window.addEventListener('blur', away);
  (live().find(node => node.classList.contains('is-checked')) ?? live()[0])?.focus({ preventScroll: true });
  return handle;
}
