import { element } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { labelAttr } from '../../i18n';
import { showContextMenu, type MenuEntry } from '../../ui/context-menu';
import '../../styles/keywords.css';

const GRID_TRACKS = ['none', '1fr', '1fr 1fr', 'repeat(3, 1fr)', 'repeat(4, 1fr)', 'repeat(auto-fit, minmax(240px, 1fr))', 'auto 1fr', 'min-content 1fr'];
const OFFSET = ['auto', '0', '50%', '100%', '-1px'];

export const KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  width: ['auto', '100%', 'fit-content', 'min-content', 'max-content', '100vw', '50%', 'inherit'],
  height: ['auto', '100%', 'fit-content', 'min-content', 'max-content', '100vh', '100dvh', 'inherit'],
  'max-width': ['none', '100%', '1200px', '960px', '720px', '65ch', 'fit-content', 'max-content', 'inherit'],
  gap: ['0', '4px', '8px', '12px', '16px', '24px', '32px', '48px', 'normal'],
  padding: ['0', '8px', '16px', '24px', '32px', '48px', '16px 24px', '24px 32px', '64px 24px'],
  margin: ['0', 'auto', '0 auto', '8px', '16px', '24px', '32px', '0 0 16px'],
  order: ['-1', '0', '1', '2', '3'],
  'grid-template-columns': GRID_TRACKS,
  'grid-template-rows': GRID_TRACKS,
  'grid-column': ['auto', '1 / -1', 'span 2', 'span 3', '1', '2', '1 / 3'],
  'grid-row': ['auto', '1 / -1', 'span 2', 'span 3', '1', '2'],
  flex: ['1', 'auto', 'none', '0 0 auto', '1 1 0', 'initial'],
  'border-radius': ['0', '4px', '8px', '12px', '16px', '24px', '9999px', '50%'],
  border: ['none', '1px solid currentColor', '1px solid rgba(0, 0, 0, 0.12)', '1px solid rgba(255, 255, 255, 0.16)', '2px solid currentColor', '1px dashed currentColor'],
  opacity: ['1', '0.9', '0.75', '0.5', '0.25', '0'],
  'font-size': ['12px', '14px', '16px', '18px', '20px', '24px', '32px', '48px', '64px', '1rem', 'smaller', 'larger', 'inherit'],
  'line-height': ['normal', '1', '1.1', '1.2', '1.4', '1.5', '1.6', '2', 'inherit'],
  'letter-spacing': ['normal', '-0.03em', '-0.02em', '-0.01em', '0.02em', '0.05em', '0.1em'],
  'font-family': ['system-ui, sans-serif', 'Inter, system-ui, sans-serif', 'Arial, Helvetica, sans-serif', 'Helvetica, Arial, sans-serif', 'Georgia, serif', "'Times New Roman', Times, serif", "'Courier New', monospace", 'ui-monospace, monospace', 'ui-rounded, system-ui, sans-serif', 'ui-serif, serif', 'inherit'],
  'font-variant-ligatures': ['normal', 'none', 'common-ligatures', 'no-common-ligatures', 'discretionary-ligatures', 'contextual'],
  'font-variant-numeric': ['normal', 'tabular-nums', 'proportional-nums', 'oldstyle-nums', 'lining-nums', 'slashed-zero', 'diagonal-fractions', 'ordinal'],
  top: OFFSET,
  left: OFFSET,
  'clip-path': ['none', 'inset(0)', 'inset(0 round 16px)', 'circle(50%)', 'ellipse(50% 40%)', 'polygon(50% 0, 100% 100%, 0 100%)'],
  'mask-image': ['none', 'linear-gradient(black, transparent)', 'linear-gradient(to right, black, transparent)', 'linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)', 'radial-gradient(black, transparent)'],
  'will-change': ['auto', 'transform', 'opacity', 'transform, opacity', 'filter', 'scroll-position'],
  perspective: ['none', '400px', '800px', '1200px', '2000px'],
  'perspective-origin': ['center', 'top', 'bottom', 'left', 'right', '50% 0', '50% 100%'],
  rotate: ['none', '45deg', '90deg', '180deg', '-90deg', 'x 45deg', 'y 45deg', 'z 15deg'],
  scale: ['none', '0.9', '0.95', '1.05', '1.1', '1.5', '2', '-1 1'],
  translate: ['none', '0 -4px', '0 4px', '-4px 0', '4px 0', '-50% -50%', '0 0 40px']
};

export interface KeywordHost {
  fields: ReadonlyMap<string, HTMLInputElement | HTMLSelectElement>;
  overlay: HTMLElement;
  extra?(key: string): readonly string[];
}

function englishOf(wrapper: HTMLElement, key: string): string {
  const head = wrapper.querySelector<HTMLElement>(':scope > .field-label');
  const own = head ? Array.from(head.childNodes).filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim() : '';
  return own || key;
}

export function installKeywords(host: KeywordHost): void {
  for (const [key, field] of host.fields) {
    const list = KEYWORDS[key];
    if (!list || !(field instanceof HTMLInputElement)) continue;
    const wrapper = field.closest<HTMLElement>('.field');
    if (!wrapper) continue;
    const english = englishOf(wrapper, key);
    if (!field.parentElement?.classList.contains('fw-ctl-row')) {
      const row = element('span', 'fw-ctl-row fw-kw-row');
      field.before(row);
      row.append(field);
    }
    const open = element('button', 'fw-kw');
    open.type = 'button';
    open.tabIndex = -1;
    open.dataset.kw = key;
    open.append(icon('caret'));
    labelAttr(open, 'title', 'Pick a value for {0} (Alt+Down)', [{ t: english }]);
    labelAttr(open, 'aria-label', 'Pick a value for {0} (Alt+Down)', [{ t: english }]);
    field.after(open);
    wrapper.classList.add('has-kw');
    const pick = (next: string): void => {
      if (field.value !== next) field.value = next;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const show = (): void => {
      if (field.disabled || field.readOnly) return;
      const current = field.value.trim();
      const values = [...new Set([...(host.extra?.(key) ?? []), ...list])];
      const entries: MenuEntry[] = values.map(choice => ({ id: `kw:${choice}`, label: choice, raw: true, checked: choice === current, run: () => pick(choice) }));
      showContextMenu(entries, field, { host: host.overlay, className: 'fw-kw-menu', returnFocus: field });
    };
    open.addEventListener('pointerdown', event => event.preventDefault());
    open.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); show(); });
    field.addEventListener('keydown', event => {
      if (event.altKey && event.key === 'ArrowDown') { event.preventDefault(); event.stopPropagation(); show(); }
    });
  }
}
