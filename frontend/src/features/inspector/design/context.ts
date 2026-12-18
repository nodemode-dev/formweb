import { label } from '../../../i18n';
import { element } from '../../../ui/dom';
import { icon } from '../../../ui/icons';
import type { DesignHost, FieldRead, Synced } from './field';

export interface DesignContext extends DesignHost {
  pane: HTMLElement;
  section(container: HTMLElement, title: string, hint?: string): HTMLElement;
  addStyle(container: HTMLElement, label: string, key: string, choices?: string[], full?: boolean): void;
  addSegments(container: HTMLElement, label: string, key: string, choices: [string, string][]): void;
  parent(key: string): string;
  computed(key: string): string;
}

export interface Part { synced: Synced[]; fields: Map<string, HTMLElement>; block?: HTMLElement }

export function shownValue(read: FieldRead): string {
  return read.state === 'own' ? read.value : read.shown;
}

export function row(container: HTMLElement, className = ''): HTMLElement {
  const node = element('div', `fw-dz-row${className ? ' ' + className : ''}`);
  container.append(node);
  return node;
}

export function show(node: HTMLElement, on: boolean): void {
  if (node.hidden === on) node.hidden = !on;
}

// A foldable block for the rarer properties of a section; it starts open and keeps its state while the editor runs.
export function advanced(container: HTMLElement, title = 'Advanced'): HTMLElement {
  const wrap = element('div', 'fw-dz-adv');
  const toggle = element('button', 'fw-dz-adv-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'true');
  const chevron = icon('chevron');
  const name = element('span');
  label(name, title);
  toggle.append(chevron, name);
  const body = element('div', 'form-grid fw-dz-adv-body');
  toggle.addEventListener('click', () => {
    const open = body.hidden;
    body.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
  wrap.append(toggle, body);
  container.append(wrap);
  return body;
}
