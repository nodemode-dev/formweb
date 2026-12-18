import { advanced, row, type DesignContext, type Part } from './context';
import { label, onLanguage, t } from '../../../i18n';
import { element } from '../../../ui/dom';
import { toggleField, type Synced } from './field';
import { glyph } from './glyphs';

const WEIGHTS = ['100', '200', '300', '400', '500', '600', '700', '800', '900'];
const WEIGHT_NAMES: Record<string, string> = { 100: 'Thin', 200: 'Extra light', 300: 'Light', 400: 'Normal', 500: 'Medium', 600: 'Semi bold', 700: 'Bold', 800: 'Extra bold', 900: 'Black' };

function nameWeights(select: HTMLSelectElement): void {
  const paint = (): void => {
    for (const option of select.options) {
      const name = WEIGHT_NAMES[option.value];
      if (!name) continue;
      const shown = t(name);
      if (option.dataset.hint !== shown) option.dataset.hint = shown;
      if (option.label !== `${option.value} ${shown}`) option.label = `${option.value} ${shown}`;
    }
  };
  paint();
  onLanguage(paint);
}

export function installTypography(ctx: DesignContext): Part {
  const synced: Synced[] = [];
  const fields = new Map<string, HTMLElement>();
  const block = ctx.section(ctx.pane, 'Typography');
  const top = row(block, 'fw-dz-inline');
  ctx.addStyle(top, 'Family', 'font-family');
  ctx.addStyle(top, 'Weight', 'font-weight', ['', ...WEIGHTS, 'normal', 'bold']);
  nameWeights(top.querySelector<HTMLSelectElement>('select[data-style="font-weight"]')!);
  ctx.addStyle(top, 'Color', 'color');
  const numbers = row(block, 'fw-dz-two form-grid');
  ctx.addStyle(numbers, 'Font size', 'font-size');
  ctx.addStyle(numbers, 'Line height', 'line-height');
  ctx.addStyle(numbers, 'Letter spacing', 'letter-spacing');
  const toggles = row(block, 'fw-dz-toggles');
  ctx.addSegments(toggles, 'Text alignment', 'text-align', [['left', 'Left'], ['center', 'Center'], ['right', 'Right'], ['justify', 'Justify']]);
  const ALIGN = { left: 'alignLeft', center: 'alignCenter', right: 'alignRight', justify: 'alignJustify' } as const;
  for (const node of toggles.querySelectorAll<HTMLButtonElement>('.fw-seg-btn')) {
    const name = element('span', 'fw-cf-sr');
    label(name, node.textContent || '');
    node.replaceChildren(glyph(ALIGN[node.dataset.value as keyof typeof ALIGN]), name);
  }
  synced.push(toggleField(ctx, toggles, null, 'text-decoration', [
    { value: 'none', label: 'No decoration', glyph: 'none' }, { value: 'underline', label: 'Underline', glyph: 'underline' }, { value: 'line-through', label: 'Strikethrough', glyph: 'strike' }
  ]));
  const toggles2 = row(block, 'fw-dz-toggles');
  synced.push(toggleField(ctx, toggles2, null, 'text-transform', [
    { value: 'none', label: 'No case change', glyph: 'none' }, { value: 'uppercase', label: 'Uppercase', glyph: 'upper' },
    { value: 'capitalize', label: 'Capitalize', glyph: 'capital' }, { value: 'lowercase', label: 'Lowercase', glyph: 'lower' }
  ]));
  synced.push(toggleField(ctx, toggles2, null, 'font-style', [
    { value: 'normal', label: 'Upright', glyph: 'none' }, { value: 'italic', label: 'Italic', glyph: 'italic' }
  ]));
  const shadows = row(block, 'form-grid');
  ctx.addStyle(shadows, 'Text shadows', 'text-shadow', undefined, true);
  const more = advanced(block);
  ctx.addStyle(more, 'Capitals', 'font-variant-caps', ['', 'normal', 'small-caps', 'all-small-caps', 'petite-caps', 'all-petite-caps', 'unicase', 'titling-caps']);
  ctx.addStyle(more, 'Kerning', 'font-kerning', ['', 'auto', 'normal', 'none']);
  ctx.addStyle(more, 'Ligatures', 'font-variant-ligatures', undefined, true);
  ctx.addStyle(more, 'Numbers', 'font-variant-numeric', undefined, true);
  return { synced, fields };
}

export function installAppearance(ctx: DesignContext): Part {
  const synced: Synced[] = [];
  const fields = new Map<string, HTMLElement>();
  const block = ctx.section(ctx.pane, 'Appearance');
  const grid = row(block, 'form-grid');
  ctx.addStyle(grid, 'Background', 'background', undefined, true);
  const pair = row(block, 'fw-dz-two form-grid');
  ctx.addStyle(pair, 'Radius', 'border-radius');
  ctx.addStyle(pair, 'Opacity', 'opacity');
  const rest = row(block, 'form-grid');
  ctx.addStyle(rest, 'Border', 'border', undefined, true);
  ctx.addStyle(rest, 'Object fit', 'object-fit', ['', 'cover', 'contain', 'fill']);
  ctx.addStyle(rest, 'Shadow', 'box-shadow', undefined, true);
  return { synced, fields };
}
