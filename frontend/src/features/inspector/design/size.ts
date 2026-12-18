import { advanced, row, type DesignContext, type Part } from './context';
import { numberField, type Synced } from './field';
import { SCALES } from '../controls/number';

const SIZE = ['auto', 'fit-content', 'min-content', 'max-content', '100%'];
const MIN = ['auto', '0', 'min-content', 'fit-content'];
const MAX = ['none', '100%', 'fit-content', 'max-content'];
const RATIO = ['auto', '1 / 1', '16 / 9', '4 / 3', '3 / 2', '2 / 3', '9 / 16'];
const OFFSET = ['auto', '0', '50%', '100%'];
const SLIDERS = new Set(Object.keys(SCALES));

export function installSize(ctx: DesignContext): Part {
  const synced: Synced[] = [];
  const fields = new Map<string, HTMLElement>();
  const block = ctx.section(ctx.pane, 'Size');
  const grid = row(block, 'fw-dz-two form-grid');
  const add = (english: string, key: string, keywords: readonly string[], placeholder: string, plain = false): void => {
    if (SLIDERS.has(key)) { ctx.addStyle(grid, english, key); return; }
    const field = numberField(ctx, grid, english, key, { keywords, placeholder, plain: plain && !keywords.length });
    synced.push(field);
    fields.set(key, field.input);
  };
  add('Width', 'width', SIZE, 'auto');
  add('Height', 'height', SIZE, 'auto');
  add('Min width', 'min-width', MIN, '0');
  add('Min height', 'min-height', MIN, '0');
  add('Max width', 'max-width', MAX, 'none');
  add('Max height', 'max-height', MAX, 'none');
  add('Aspect ratio', 'aspect-ratio', RATIO, 'auto');
  const more = advanced(block);
  ctx.addStyle(more, 'Overflow', 'overflow', ['', 'visible', 'hidden', 'clip', 'auto', 'scroll']);
  return { synced, fields };
}

export function installPosition(ctx: DesignContext): Part {
  const synced: Synced[] = [];
  const fields = new Map<string, HTMLElement>();
  const block = ctx.section(ctx.pane, 'Position');
  const top = row(block, 'form-grid');
  ctx.addStyle(top, 'Position', 'position', ['', 'static', 'relative', 'absolute', 'sticky', 'fixed']);
  const z = numberField(ctx, top, 'Z index', 'z-index', { integer: true, keywords: ['auto', '0', '1', '10', '100'], placeholder: 'auto' });
  synced.push(z);
  const grid = row(block, 'fw-dz-two form-grid');
  for (const [english, key] of [['Top', 'top'], ['Left', 'left'], ['Right', 'right'], ['Bottom', 'bottom']] as const) {
    if (SLIDERS.has(key)) { ctx.addStyle(grid, english, key); continue; }
    const field = numberField(ctx, grid, english, key, { keywords: OFFSET, placeholder: 'auto' });
    synced.push(field);
    fields.set(key, field.input);
  }
  return { synced, fields, block };
}
