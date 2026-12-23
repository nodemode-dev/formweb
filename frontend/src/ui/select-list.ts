import { t } from '../i18n';
import { onAndroid } from './android';
import { element } from './dom';
import { icon } from './icons';

const GAP = 4;
const MARGIN = 8;
const MANY = 15;
const OPENERS = new Set([' ', 'Enter', 'ArrowDown', 'ArrowUp', 'F4']);

export function installSelectLists(overlay: HTMLElement): void {
  if (onAndroid()) return;
  const pop = element('div', 'fw-tlist fw-slist');
  pop.hidden = true;
  pop.dataset.ownKeys = '';
  pop.dataset.noI18n = '';
  pop.tabIndex = -1;
  const search = element('input', 'fw-slist-find');
  search.type = 'search';
  const list = element('div', 'fw-slist-rows');
  list.setAttribute('role', 'listbox');
  pop.append(search, list);
  overlay.append(pop);

  let select: HTMLSelectElement | null = null;
  let rows: { node: HTMLElement; option: HTMLOptionElement }[] = [];
  let active = -1;

  const ours = (target: EventTarget | null): HTMLSelectElement | null =>
    target instanceof HTMLSelectElement && !target.disabled && !target.multiple && target.size < 2 && !target.dataset.native && target.getAttribute('aria-controls') !== 'fw-tlist' ? target : null;

  const mark = (index: number): void => {
    rows[active]?.node.classList.remove('is-active');
    active = index;
    const row = rows[index]?.node;
    if (!row) return;
    row.classList.add('is-active');
    row.scrollIntoView({ block: 'nearest' });
  };

  const close = (back = false): void => {
    const was = select;
    if (!was) return;
    select = null;
    pop.hidden = true;
    was.removeAttribute('aria-expanded');
    window.removeEventListener('resize', gone);
    window.removeEventListener('blur', gone);
    document.removeEventListener('scroll', scrolled, true);
    if (back && was.isConnected) was.focus({ preventScroll: true });
  };
  const gone = (): void => close();
  const scrolled = (event: Event): void => { if (!pop.contains(event.target as Node)) close(); };

  const pick = (option: HTMLOptionElement): void => {
    const was = select;
    close(true);
    if (!was || option.disabled || was.selectedOptions[0] === option) return;
    was.selectedIndex = option.index;
    was.dispatchEvent(new Event('input', { bubbles: true }));
    was.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const fill = (from: HTMLSelectElement): void => {
    const word = search.value.trim().toLowerCase();
    rows = [];
    active = -1;
    const nodes: HTMLElement[] = [];
    let group: Element | null = null;
    for (const option of Array.from(from.options)) {
      if (option.hidden || (word && !option.text.toLowerCase().includes(word))) continue;
      const parent = option.parentElement;
      if (parent !== group) {
        group = parent;
        if (parent instanceof HTMLOptGroupElement) nodes.push(element('div', 'fw-slist-head', parent.label));
      }
      const node = element('div', 'fw-tlist-row');
      node.setAttribute('role', 'option');
      node.setAttribute('aria-selected', String(option.selected));
      if (option.selected) node.dataset.stored = '';
      if (option.disabled) node.setAttribute('aria-disabled', 'true');
      const tick = element('span', 'fw-tlist-tick');
      tick.append(icon('check'));
      node.append(tick, element('span', 'fw-tlist-name', option.label || option.text));
      node.addEventListener('click', () => { if (!option.disabled) pick(option); });
      rows.push({ node, option });
      nodes.push(node);
    }
    list.replaceChildren(...nodes);
  };

  const place = (from: HTMLSelectElement): void => {
    const box = from.getBoundingClientRect();
    pop.style.minWidth = `${Math.round(box.width)}px`;
    pop.style.maxHeight = '';
    const height = pop.offsetHeight;
    const below = window.innerHeight - box.bottom - GAP - MARGIN;
    const above = box.top - GAP - MARGIN;
    const under = below >= height || below >= above;
    const shown = Math.min(height, Math.max(96, under ? below : above));
    if (shown < height) pop.style.maxHeight = `${Math.floor(shown)}px`;
    pop.style.left = `${Math.round(Math.max(MARGIN, Math.min(box.left, window.innerWidth - pop.offsetWidth - MARGIN)))}px`;
    pop.style.top = `${Math.round(Math.max(MARGIN, under ? box.bottom + GAP : box.top - GAP - shown))}px`;
  };

  const open = (from: HTMLSelectElement): void => {
    close();
    select = from;
    search.value = '';
    search.hidden = from.options.length <= MANY;
    search.placeholder = t('Search');
    search.setAttribute('aria-label', search.placeholder);
    fill(from);
    list.setAttribute('aria-label', from.getAttribute('aria-label') || from.closest('label')?.querySelector('span')?.textContent || '');
    pop.style.visibility = 'hidden';
    pop.hidden = false;
    place(from);
    mark(rows.findIndex(row => row.option.selected));
    pop.style.visibility = '';
    from.setAttribute('aria-expanded', 'true');
    (search.hidden ? pop : search).focus({ preventScroll: true });
    window.addEventListener('resize', gone);
    window.addEventListener('blur', gone);
    document.addEventListener('scroll', scrolled, true);
  };

  const step = (by: number): void => {
    for (let at = active + by; at >= 0 && at < rows.length; at += by) if (!rows[at].option.disabled) { mark(at); return; }
  };

  search.addEventListener('input', () => { if (select) { fill(select); mark(rows.findIndex(row => !row.option.disabled)); } });
  pop.addEventListener('mousedown', event => { if (event.target !== search) event.preventDefault(); });
  pop.addEventListener('keydown', event => {
    if (event.isComposing) return;
    const typing = event.target === search;
    if (event.key === 'Escape') close(true);
    else if (event.key === 'Tab') { close(true); return; }
    else if (event.key === 'ArrowDown') step(1);
    else if (event.key === 'ArrowUp') step(-1);
    else if (event.key === 'Home' && !typing) { active = -1; step(1); }
    else if (event.key === 'End' && !typing) { mark(rows.length); step(-1); }
    else if (event.key === 'Enter' || (event.key === ' ' && !typing)) { const row = rows[active]; if (row) pick(row.option); }
    else if (!typing && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const letter = event.key.toLowerCase();
      for (let i = 1; i <= rows.length; i += 1) {
        const at = (Math.max(active, 0) + i) % rows.length;
        if (!rows[at].option.disabled && rows[at].option.text.trim().toLowerCase().startsWith(letter)) { mark(at); break; }
      }
    } else { event.stopPropagation(); return; }
    event.preventDefault();
    event.stopPropagation();
  });

  document.addEventListener('mousedown', event => {
    if (select && !pop.contains(event.target as Node) && event.target !== select) close();
    const target = event.button === 0 ? ours(event.target) : null;
    if (!target || event.defaultPrevented) return;
    event.preventDefault();
    if (select === target) { close(true); return; }
    target.focus({ preventScroll: true });
    open(target);
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || !OPENERS.has(event.key)) return;
    const target = ours(event.target);
    if (!target) return;
    event.preventDefault();
    open(target);
  });
}
