import { advanced, row, type DesignContext, type Part } from './context';
import { numberField, selectField, toggleField, type Synced } from './field';

const WEIGHTS: [string, string][] = [['100', 'Thin'], ['200', 'Extra light'], ['300', 'Light'], ['400', 'Normal'], ['500', 'Medium'], ['600', 'Semi bold'], ['700', 'Bold'], ['800', 'Extra bold'], ['900', 'Black']];

export function installTypography(ctx: DesignContext): Part {
  const synced: Synced[] = [];
  const fields = new Map<string, HTMLElement>();
  const block = ctx.section(ctx.pane, 'Typography');
  const top = row(block, 'fw-dz-inline');
  ctx.addStyle(top, 'Family', 'font-family');
  const weight = selectField(ctx, top, 'Weight', 'font-weight', [...WEIGHTS.map(([value, name]) => ({ value, label: '{0} - {1}', values: [value, { t: name }] })), { value: 'normal', label: 'normal' }, { value: 'bold', label: 'bold' }]);
  synced.push(weight);
  ctx.addStyle(top, 'Color', 'color');
  const three = row(block, 'fw-dz-three');
  const size = numberField(ctx, three, 'Size', 'font-size', { keywords: ['inherit', 'smaller', 'larger', 'small', 'medium', 'large'], placeholder: '16', search: 'Font size' });
  const height = numberField(ctx, three, 'Height', 'line-height', { keywords: ['normal', 'inherit'], placeholder: 'normal', search: 'Line height' });
  const spacing = numberField(ctx, three, 'Spacing', 'letter-spacing', { keywords: ['normal', 'inherit'], placeholder: 'normal', search: 'Letter spacing' });
  synced.push(size, height, spacing);
  fields.set('font-size', size.input);
  const toggles = row(block, 'fw-dz-toggles');
  synced.push(toggleField(ctx, toggles, null, 'text-align', [
    { value: 'left', label: 'Align left', glyph: 'alignLeft' }, { value: 'center', label: 'Align center', glyph: 'alignCenter' },
    { value: 'right', label: 'Align right', glyph: 'alignRight' }, { value: 'justify', label: 'Justify', glyph: 'alignJustify' }
  ]));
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
  const pair = row(block, 'fw-dz-two');
  const radius = numberField(ctx, pair, 'Radius', 'border-radius', { keywords: ['0', '4px', '8px', '16px', '9999px', '50%'], placeholder: '0' });
  const opacity = numberField(ctx, pair, 'Opacity', 'opacity', { keywords: ['1', '0.75', '0.5', '0.25', '0'], placeholder: '1' });
  synced.push(radius, opacity);
  const rest = row(block, 'form-grid');
  ctx.addStyle(rest, 'Border', 'border', undefined, true);
  ctx.addStyle(rest, 'Object fit', 'object-fit', ['', 'cover', 'contain', 'fill']);
  ctx.addStyle(rest, 'Shadow', 'box-shadow', undefined, true);
  return { synced, fields };
}
