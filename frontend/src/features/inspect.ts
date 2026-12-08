import type { EditorState, Site, SiteNode } from '../types';
import { element, keyed, text } from '../ui/dom';
import { icon } from '../ui/icons';
import { label, labelAttr, t } from '../i18n';
import { boardOf } from './prototype';
import { isBoardPage } from './boards';
import '../styles/inspect.css';

/**
 * Inspect (issue #52): the read-only spec of the selected element, for handing a design over. Size and place come from
 * the canvas's drawing (on a design board page measured from the board, else from the page), the groups of values
 * from the element's computed style in the canvas at the picked breakpoint, each value that names a token shown with
 * the token's name and what it resolves to, and the CSS FormWeb stores for the element at that breakpoint, ready to copy.
 * Nothing here writes to the site.
 */
type Row = { key: string; name: string; value: string; token?: string };
type Group = { id: string; english: string; rows: Row[] };

const GROUPS: [string, string, string[]][] = [
  ['layout', 'Layout', ['display', 'position', 'flex-direction', 'justify-content', 'align-items', 'gap', 'grid-template-columns', 'overflow']],
  ['type', 'Typography', ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align', 'color']],
  ['fill', 'Fill and stroke', ['background-color', 'background-image', 'border-width', 'border-style', 'border-color', 'border-radius']],
  ['space', 'Spacing', ['padding', 'margin']],
  ['effects', 'Effects', ['opacity', 'box-shadow', 'filter', 'rotate', 'transform']]
];
const DEFAULTS: Record<string, string[]> = {
  'flex-direction': ['row'], 'justify-content': ['normal'], 'align-items': ['normal'], gap: ['normal', '0px'], 'grid-template-columns': ['none'], overflow: ['visible'],
  'background-image': ['none'], 'border-width': ['0px'], 'border-style': ['none'], 'border-radius': ['0px'], padding: ['0px'], margin: ['0px'],
  opacity: ['1'], 'box-shadow': ['none'], filter: ['none'], rotate: ['none'], transform: ['none'], 'letter-spacing': ['normal'], position: ['static']
};

/** The styles FormWeb stores for an element at a breakpoint: the base, then that breakpoint's own values over it. */
export function authoredStyles(node: SiteNode, breakpoint: string): Record<string, string> {
  return breakpoint === 'desktop' ? { ...node.styles } : { ...node.styles, ...(node.breakpoints[breakpoint] || {}) };
}

export function cssText(node: SiteNode, breakpoint: string): string {
  const styles = authoredStyles(node, breakpoint);
  const lines = Object.entries(styles).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `  ${key}: ${value};`);
  return `/* ${node.name} */\n[data-fw-node="${node.id}"] {\n${lines.join('\n')}\n}`;
}

function tokenOf(site: Site, authored: string | undefined): string | undefined {
  const name = /var\(--([A-Za-z0-9_-]+)/.exec(authored || '')?.[1];
  if (!name) return undefined;
  const value = site.tokens[name] ?? site.tokens['--' + name];
  return value ? `--${name}` : undefined;
}

type Hooks = { frame: HTMLIFrameElement; breakpoint: () => string; status: (message: string, error?: boolean) => void };

export class InspectPanel {
  readonly element = element('div', 'fw-inspect');
  private head = element('div', 'fw-inspect-head');
  private size = element('div', 'fw-inspect-size');
  private place = element('div', 'fw-inspect-place');
  private gaps = element('div', 'fw-inspect-place');
  private groups = element('div', 'fw-inspect-groups');
  private code = element('pre', 'fw-inspect-code');
  private css = '';

  constructor(private hooks: Hooks) {
    const copy = element('button', 'fw-inspect-copy');
    copy.type = 'button';
    copy.append(icon('code'), element('span', '', t('Copy CSS')));
    copy.addEventListener('click', () => {
      void navigator.clipboard?.writeText(this.css).then(() => this.hooks.status(t('CSS copied.')), () => this.hooks.status(t('The clipboard could not be written.'), true));
    });
    const codeHead = element('div', 'fw-inspect-codehead');
    const codeTitle = element('span', 'fw-inspect-title');
    label(codeTitle, 'CSS');
    codeHead.append(codeTitle, copy);
    labelAttr(this.code, 'aria-label', 'CSS of the selected element');
    this.code.tabIndex = 0;
    this.head.append(this.size, this.place, this.gaps);
    this.element.append(this.head, this.groups, codeHead, this.code);
  }

  update(next: EditorState, node: SiteNode): void {
    const doc = this.hooks.frame.contentDocument;
    const drawn = doc?.querySelector<HTMLElement>(`[data-fw-id="${CSS.escape(node.id)}"]`);
    const site = next.site;
    const breakpoint = this.hooks.breakpoint();
    if (!drawn || !doc?.defaultView) { text(this.size, t('Not drawn on the canvas.')); this.place.hidden = this.gaps.hidden = true; return; }
    const box = drawn.getBoundingClientRect();
    text(this.size, `${t('Size')} ${Math.round(box.width)} × ${Math.round(box.height)}`);
    const page = site.pages.find(p => isBoardPage(site, p.id) && !!boardOf(site, p, node.id));
    const board = page ? boardOf(site, page, node.id) : '';
    const origin = board && board !== node.id ? doc.querySelector<HTMLElement>(`[data-fw-id="${CSS.escape(board)}"]`) : drawn.parentElement?.closest<HTMLElement>('[data-fw-id]') ?? null;
    this.place.hidden = !origin;
    if (origin) {
      const o = origin.getBoundingClientRect();
      text(this.place, t('From {0}: X {1}, Y {2}', [site.nodes[origin.dataset.fwId!]?.name ?? '', Math.round(box.left - o.left), Math.round(box.top - o.top)]));
    }
    const parent = drawn.parentElement?.closest<HTMLElement>('[data-fw-id]');
    this.gaps.hidden = !parent;
    if (parent) {
      const p = parent.getBoundingClientRect();
      text(this.gaps, t('Distance to the parent: top {0}, right {1}, bottom {2}, left {3}', [Math.round(box.top - p.top), Math.round(p.right - box.right), Math.round(p.bottom - box.bottom), Math.round(box.left - p.left)]));
    }
    const computed = doc.defaultView.getComputedStyle(drawn);
    const authored = authoredStyles(node, breakpoint);
    const groups: Group[] = GROUPS.map(([id, english, keys]) => ({
      id, english,
      rows: keys.map(key => ({ key, name: key, value: computed.getPropertyValue(key).trim(), token: tokenOf(site, authored[key] ?? (key === 'background-color' ? authored.background : key.startsWith('border-') ? authored.border : undefined)) }))
        .filter(row => row.value && !(DEFAULTS[row.key] || []).includes(row.value))
    })).filter(group => group.rows.length);
    keyed(this.groups, groups, group => group.id, group => {
      const block = element('div', 'fw-inspect-group');
      const title = element('div', 'fw-inspect-title');
      label(title, group.english);
      block.append(title, element('div', 'fw-inspect-rows'));
      return block;
    }, (block, group) => {
      keyed(block.children[1] as HTMLElement, group.rows, row => row.key, () => {
        const line = element('div', 'fw-inspect-row');
        line.append(element('span', 'fw-inspect-key'), element('span', 'fw-inspect-value'), element('span', 'fw-inspect-token'));
        return line;
      }, (line, row) => {
        text(line.children[0] as HTMLElement, row.name);
        text(line.children[1] as HTMLElement, row.value);
        const token = line.children[2] as HTMLElement;
        text(token, row.token ?? '');
        token.hidden = !row.token;
      });
    });
    this.css = cssText(node, breakpoint);
    text(this.code, this.css);
  }
}
