import { label, labelAttr, t } from '../../../i18n';
import { element } from '../../../ui/dom';
import { advanced, row, show, shownValue, type DesignContext, type Part } from './context';
import { numberField, selectField, toggleField, type Choice, type FieldRead, type Mods, type Synced } from './field';
import { openPop } from '../../style-sources/menu';
import { glyph } from './glyphs';

const DISPLAYS = ['block', 'flex', 'grid', 'inline-flex', 'inline-grid', 'inline-block', 'inline', 'contents', 'none'];
const FLEX = new Set(['flex', 'inline-flex']);
const GRID = new Set(['grid', 'inline-grid']);
const AXIS_FLEX = ['flex-start', 'center', 'flex-end'];
const AXIS_GRID = ['start', 'center', 'end'];
const SAME: Record<string, string> = { start: 'flex-start', end: 'flex-end', left: 'flex-start', right: 'flex-end' };
const AXIS_NAMES = ['Start', 'Center', 'End'];
const SPREAD = new Set(['space-between', 'space-around', 'space-evenly', 'stretch']);
const JUSTIFY: Choice[] = [
  { value: 'flex-start', label: 'Start', glyph: 'inlineStart' }, { value: 'center', label: 'Center', glyph: 'inlineCenter' }, { value: 'flex-end', label: 'End', glyph: 'inlineEnd' },
  { value: 'space-between', label: 'Space between', glyph: 'spaceBetween' }, { value: 'space-around', label: 'Space around', glyph: 'spaceAround' }, { value: 'space-evenly', label: 'Space evenly', glyph: 'spaceEvenly' }
];
const ALIGN: Choice[] = [
  { value: 'flex-start', label: 'Start', glyph: 'selfStart' }, { value: 'center', label: 'Center', glyph: 'selfCenter' }, { value: 'flex-end', label: 'End', glyph: 'selfEnd' },
  { value: 'stretch', label: 'Stretch', glyph: 'selfStretch' }, { value: 'baseline', label: 'Baseline', glyph: 'selfBaseline' }
];

function words(text: string): string[] {
  const out: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ' ' && depth === 0) { if (i > start) out.push(text.slice(start, i)); start = i + 1; }
  }
  if (text.length > start) out.push(text.slice(start));
  return out;
}

export function tracks(text: string): number {
  const value = text.trim();
  if (!value || value === 'none') return 1;
  let count = 0;
  for (const word of words(value)) {
    const repeat = /^repeat\(\s*(\d+)\s*,/.exec(word);
    count += repeat ? Number(repeat[1]) : /^repeat\(/.test(word) ? 3 : 1;
  }
  return Math.max(1, count);
}

export function installLayout(ctx: DesignContext): Part {
  const synced: Synced[] = [];
  const fields = new Map<string, HTMLElement>();
  const block = ctx.section(ctx.pane, 'Layout');
  const readDisplay = (): FieldRead => { const found = ctx.read('display'); return found.state === 'unset' ? { ...found, shown: ctx.computed('display') } : found; };
  ctx.addSegments(row(block, 'form-grid fw-dz-display'), 'Display', 'display', [['block', 'Block'], ['flex', 'Flex'], ['grid', 'Grid'], ['inline-flex', 'Inline flex'], ['inline-block', 'Inline'], ['none', 'Hidden']]);
  const shownDisplay = (): string => shownValue(readDisplay());

  const gapRow = (container: HTMLElement): void => {
    const line = row(container, 'fw-dz-gap');
    let linked = true;
    const part = (gap: string, which: 'row' | 'column'): string => { const list = words(gap.trim()); return which === 'row' ? list[0] || '' : list[1] || list[0] || ''; };
    const readGap = (which: 'row' | 'column'): FieldRead => {
      const own = ctx.read(`${which}-gap`);
      if (own.state === 'own') return own;
      const gap = ctx.read('gap');
      if (gap.state === 'own') return { ...gap, value: part(gap.value, which), shown: part(gap.value, which) };
      if (own.state !== 'unset') return own;
      return gap.state !== 'unset' ? { ...gap, shown: part(gap.shown, which) } : own;
    };
    const writeGap = (which: 'row' | 'column') => (value: string | null): Promise<unknown> => {
      if (linked) return ctx.write({ gap: value, 'row-gap': null, 'column-gap': null });
      const other = which === 'row' ? 'column' : 'row';
      const gap = ctx.read('gap');
      if (gap.state === 'own') return ctx.write({ gap: null, [`${which}-gap`]: value, [`${other}-gap`]: part(gap.value, other) || null });
      return ctx.write({ [`${which}-gap`]: value });
    };
    const preview = (which: 'row' | 'column') => (value: string | null, _mods: Mods): string[] => {
      const keys = linked ? ['row-gap', 'column-gap'] : [`${which}-gap`];
      for (const key of keys) ctx.live(key, value);
      return keys;
    };
    const x = numberField(ctx, line, 'Column gap', 'column-gap', { icon: 'gapX', keywords: ['normal', '0'], read: () => readGap('column'), write: writeGap('column'), preview: preview('column'), resetKeys: () => ['gap', 'column-gap', 'row-gap'] });
    const link = element('button', 'fw-dz-link');
    link.type = 'button';
    const y = numberField(ctx, line, 'Row gap', 'row-gap', { icon: 'gapY', keywords: ['normal', '0'], read: () => readGap('row'), write: writeGap('row'), preview: preview('row'), resetKeys: () => ['gap', 'column-gap', 'row-gap'] });
    x.wrapper.after(link);
    const linkGlyph = glyph('link'), unlinkGlyph = glyph('unlink');
    link.append(linkGlyph, unlinkGlyph);
    const paintLink = (): void => {
      if (link.getAttribute('aria-pressed') !== String(linked)) link.setAttribute('aria-pressed', String(linked));
      show(linkGlyph, linked);
      show(unlinkGlyph, !linked);
      labelAttr(link, 'title', linked ? 'One value for both gaps. Click to set each gap on its own.' : 'Each gap on its own. Click to use one value for both.');
    };
    link.addEventListener('click', () => {
      linked = !linked;
      paintLink();
      if (!linked) return;
      const value = shownValue(readGap('column'));
      if (ctx.read('row-gap').state === 'own' || ctx.read('column-gap').state === 'own') void ctx.run(() => ctx.write({ gap: value || null, 'row-gap': null, 'column-gap': null }));
    });
    synced.push(x, y, { sync() { const r = ctx.read('row-gap'), c = ctx.read('column-gap'); if ((r.state === 'own' || c.state === 'own') && shownValue(readGap('row')) !== shownValue(readGap('column'))) linked = false; paintLink(); } });
    fields.set('gap', x.input);
  };

  const picker = (container: HTMLElement, grid: boolean): Synced => {
    const box = element('div', 'fw-dz-picker');
    box.setAttribute('role', 'grid');
    labelAttr(box, 'aria-label', 'Alignment');
    const axis = grid ? AXIS_GRID : AXIS_FLEX;
    const cells: HTMLButtonElement[] = [];
    const column = (): boolean => !grid && /^column/.test(shownValue(ctx.read('flex-direction')));
    const keys = (): { x: string; y: string } => grid ? { x: 'justify-items', y: 'align-items' } : column() ? { x: 'align-items', y: 'justify-content' } : { x: 'justify-content', y: 'align-items' };
    for (let r = 0; r < 3; r++) {
      const line = element('div', 'fw-dz-picker-row');
      line.setAttribute('role', 'row');
      for (let c = 0; c < 3; c++) {
        const cell = element('button', 'fw-dz-cell');
        cell.type = 'button';
        cell.setAttribute('role', 'gridcell');
        cell.dataset.x = String(c);
        cell.dataset.y = String(r);
        labelAttr(cell, 'aria-label', '{0} horizontally, {1} vertically', [{ t: AXIS_NAMES[c] }, { t: AXIS_NAMES[r] }]);
        labelAttr(cell, 'title', '{0} horizontally, {1} vertically', [{ t: AXIS_NAMES[c] }, { t: AXIS_NAMES[r] }]);
        cell.append(element('span', 'fw-dz-dot'), element('span', 'fw-dz-bars'));
        cell.addEventListener('click', () => { const { x, y } = keys(); void ctx.run(() => ctx.write({ [x]: axis[c], [y]: axis[r] })); });
        cell.addEventListener('keydown', event => {
          const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
          const move = moves[event.key];
          if (!move) return;
          event.preventDefault();
          cells[Math.min(2, Math.max(0, r + move[1])) * 3 + Math.min(2, Math.max(0, c + move[0]))]?.focus();
        });
        cells.push(cell);
        line.append(cell);
      }
      box.append(line);
    }
    container.append(box);
    const index = (value: string): number => { const found = axis.indexOf(grid ? value : SAME[value] ?? value); return found; };
    return {
      sync() {
        const { x, y } = keys();
        const rx = ctx.read(x), ry = ctx.read(y);
        const vx = shownValue(rx), vy = shownValue(ry);
        const cx = index(vx), cy = index(vy);
        const sx = !grid && SPREAD.has(vx), sy = !grid && SPREAD.has(vy);
        const own = rx.state === 'own' || ry.state === 'own';
        if (box.classList.contains('is-column') !== column()) box.classList.toggle('is-column', column());
        const hits = cells.map((_, at) => (sx || cx === at % 3) && (sy || cy === Math.floor(at / 3)));
        const first = hits.indexOf(true);
        cells.forEach((cell, at) => {
          const hit = hits[at];
          const on = hit && own, ghost = hit && !own;
          if (cell.classList.contains('is-on') !== on) cell.classList.toggle('is-on', on);
          if (cell.classList.contains('is-inherited') !== ghost) cell.classList.toggle('is-inherited', ghost);
          const tab = at === Math.max(0, first) ? 0 : -1;
          if (cell.tabIndex !== tab) cell.tabIndex = tab;
        });
      }
    };
  };

  const axisMenu = (container: HTMLElement, english: string, key: string, choices: Choice[], fallback: string): Synced => {
    const button = element('button', 'fw-cf-toggle fw-dz-axis');
    button.type = 'button';
    button.dataset.axis = key;
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-expanded', 'false');
    labelAttr(button, 'aria-label', english);
    const glyphs = choices.map(choice => { const node = glyph(choice.glyph!); node.hidden = true; button.append(node); return node; });
    const valueOf = (text: string): string => SAME[text] ?? text;
    button.addEventListener('click', () => {
      const now = ctx.read(key);
      const own = now.state === 'own' ? valueOf(now.value) : '';
      openPop([{ title: english, rows: choices.map(choice => ({
        id: choice.value, label: choice.label, checked: own === choice.value,
        run: () => ctx.run(() => ctx.write({ [key]: own === choice.value ? null : choice.value }))
      })) }], button, { host: ctx.overlay, className: 'fw-cf-pop' });
    });
    container.append(button);
    return {
      sync() {
        const now = ctx.read(key);
        const shown = valueOf(shownValue(now));
        const at = Math.max(0, choices.findIndex(choice => choice.value === (shown || fallback)));
        glyphs.forEach((node, index) => show(node, index === at));
        const on = now.state === 'own', ghost = !on && !!shown;
        if (button.classList.contains('is-on') !== on) button.classList.toggle('is-on', on);
        if (button.classList.contains('is-inherited') !== ghost) button.classList.toggle('is-inherited', ghost);
        const title = `${t(english)}: ${t(choices[at].label)}`;
        if (button.title !== title) button.title = title;
      }
    };
  };

  const flex = element('div', 'fw-dz-mode');
  block.append(flex);
  const flexTop = row(flex, 'fw-dz-split');
  synced.push(picker(flexTop, false));
  const flexSide = element('div', 'fw-dz-stack');
  flexTop.append(flexSide);
  const direction = toggleField(ctx, flexSide, null, 'flex-direction', [
    { value: 'row', label: 'Row', glyph: 'row' }, { value: 'column', label: 'Column', glyph: 'column' }
  ], {
    read: () => { const r = ctx.read('flex-direction'); const base = (v: string): string => v.replace(/-reverse$/, ''); return { ...r, value: base(r.value), shown: base(r.shown) }; },
    write: value => { const reversed = /-reverse$/.test(shownValue(ctx.read('flex-direction'))); return ctx.write({ 'flex-direction': value ? (reversed ? `${value}-reverse` : value) : null }); }
  });
  const reverse = toggleField(ctx, flexSide, null, 'flex-direction', [{ value: 'reverse', label: 'Reverse', glyph: 'reverse' }], {
    read: () => { const r = ctx.read('flex-direction'); const flag = (v: string): string => /-reverse$/.test(v) ? 'reverse' : ''; return { ...r, value: flag(r.value), shown: flag(r.shown) }; },
    write: value => { const base = shownValue(ctx.read('flex-direction')).replace(/-reverse$/, '') || 'row'; return ctx.write({ 'flex-direction': value ? `${base}-reverse` : base === 'row' ? null : base }); }
  });
  const wrap = toggleField(ctx, flexSide, null, 'flex-wrap', [{ value: 'wrap', label: 'Wrap', glyph: 'wrap' }]);
  const axes = element('div', 'fw-cf-group fw-dz-axes');
  axes.setAttribute('role', 'group');
  flexSide.append(axes);
  synced.push(direction, reverse, wrap, axisMenu(axes, 'Justify', 'justify-content', JUSTIFY, 'flex-start'), axisMenu(axes, 'Align', 'align-items', ALIGN, 'stretch'));
  synced.push({ sync() { const on = /^column/.test(shownValue(ctx.read('flex-direction'))); if (flex.classList.contains('is-column') !== on) flex.classList.toggle('is-column', on); } });
  gapRow(flex);

  const grid = element('div', 'fw-dz-mode');
  block.append(grid);
  const preview = element('div', 'fw-dz-grid-preview');
  const previewCells = element('div', 'fw-dz-grid-cells');
  const previewText = element('span', 'fw-dz-grid-count');
  previewText.dataset.noI18n = '';
  preview.append(previewCells, previewText);
  grid.append(preview);
  const configure = element('button', 'fw-dz-configure');
  configure.type = 'button';
  label(configure, 'Configure grid');
  grid.append(configure);
  configure.addEventListener('click', () => {
    const toggle = more.previousElementSibling as HTMLElement | null;
    if (more.hidden) toggle?.click();
    const columns = more.querySelector<HTMLInputElement>('input[data-style="grid-template-columns"]');
    columns?.closest('.field')?.scrollIntoView({ block: 'nearest' });
    columns?.focus({ preventScroll: true });
  });
  const gridTop = row(grid, 'fw-dz-split');
  synced.push(picker(gridTop, true));
  const flow = toggleField(ctx, gridTop, null, 'grid-auto-flow', [
    { value: 'row', label: 'Fill rows first', glyph: 'flowRow' }, { value: 'column', label: 'Fill columns first', glyph: 'flowColumn' }
  ]);
  synced.push(flow);
  gapRow(grid);
  synced.push({
    sync() {
      const columns = Math.min(12, tracks(shownValue(ctx.read('grid-template-columns'))));
      const rows = Math.min(12, tracks(shownValue(ctx.read('grid-template-rows'))));
      const count = `${columns}\u00d7${rows}`;
      if (previewText.textContent !== count) previewText.textContent = count;
      const style = `repeat(${columns}, 1fr)`;
      if (previewCells.style.gridTemplateColumns !== style) previewCells.style.gridTemplateColumns = style;
      const wanted = Math.min(48, columns * rows);
      while (previewCells.children.length < wanted) previewCells.append(element('span'));
      while (previewCells.children.length > wanted) previewCells.lastElementChild!.remove();
    }
  });

  const child = element('div', 'fw-dz-child');
  block.append(child);
  const childTitle = element('div', 'fw-dz-subtitle');
  child.append(childTitle);
  const childFlex = element('div', 'fw-dz-mode');
  const childGrid = element('div', 'fw-dz-mode');
  child.append(childFlex, childGrid);
  const sizing = toggleField(ctx, childFlex, 'Sizing', 'flex', [
    { value: '', label: 'None', glyph: 'none' }, { value: '0 0 auto', label: 'Do not grow or shrink', glyph: 'fixed' },
    { value: '1 1 0%', label: 'Grow', glyph: 'grow' }, { value: '0 1 auto', label: 'Shrink', glyph: 'shrink' }
  ]);
  const selfChoices = [
    { value: '', label: 'None', glyph: 'none' as const }, { value: 'start', label: 'Start', glyph: 'selfStart' as const }, { value: 'center', label: 'Center', glyph: 'selfCenter' as const },
    { value: 'end', label: 'End', glyph: 'selfEnd' as const }, { value: 'stretch', label: 'Stretch', glyph: 'selfStretch' as const }, { value: 'baseline', label: 'Baseline', glyph: 'selfBaseline' as const }
  ];
  const flexAlign = toggleField(ctx, childFlex, 'Align', 'align-self', selfChoices);
  synced.push(sizing, flexAlign);

  const position = element('div', 'field fw-cf fw-dz-place');
  const positionLabel = element('span', 'field-label');
  label(positionLabel, 'Position');
  const modes = element('div', 'fw-seg');
  modes.setAttribute('role', 'group');
  labelAttr(modes, 'aria-label', 'Position');
  const modeButtons = (['auto', 'area', 'manual'] as const).map(mode => {
    const button = element('button', 'fw-seg-btn');
    button.type = 'button';
    button.dataset.mode = mode;
    label(button, mode === 'auto' ? 'Auto' : mode === 'area' ? 'Area' : 'Manual');
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => void ctx.run(() => mode === 'auto' ? ctx.write({ 'grid-column': null, 'grid-row': null }) : mode === 'area' ? ctx.write({ 'grid-column': 'span 1', 'grid-row': 'span 1' }) : ctx.write({ 'grid-column': '1 / 2', 'grid-row': '1 / 2' })));
    modes.append(button);
    return button;
  });
  position.append(positionLabel, modes);
  childGrid.append(position);
  const placeMode = (): 'auto' | 'area' | 'manual' => {
    const column = shownValue(ctx.read('grid-column')), line = shownValue(ctx.read('grid-row'));
    if (/span/.test(column) || /span/.test(line)) return 'area';
    if (/\d/.test(column) || /\d/.test(line)) return 'manual';
    return 'auto';
  };
  const spans = row(childGrid, 'fw-dz-pair');
  const span = (key: string, english: string) => numberField(ctx, spans, english, key, {
    integer: true, plain: true,
    read: () => { const r = ctx.read(key); const n = (v: string): string => /span\s+(\d+)/.exec(v)?.[1] ?? ''; return { ...r, value: n(r.value), shown: n(r.shown) }; },
    write: value => ctx.write({ [key]: value ? `span ${value}` : null })
  });
  const columnSpan = span('grid-column', 'Column span');
  const rowSpan = span('grid-row', 'Row span');
  const lines = row(childGrid, 'fw-dz-pair');
  const columnLine = numberField(ctx, lines, 'Column', 'grid-column', { plain: true, keywords: ['auto', '1 / -1'] });
  const rowLine = numberField(ctx, lines, 'Row', 'grid-row', { plain: true, keywords: ['auto', '1 / -1'] });
  const gridAlign = toggleField(ctx, childGrid, 'Align', 'align-self', selfChoices.slice(0, 5));
  const gridJustify = toggleField(ctx, childGrid, 'Justify', 'justify-self', [
    { value: '', label: 'None', glyph: 'none' }, { value: 'start', label: 'Start', glyph: 'inlineStart' }, { value: 'center', label: 'Center', glyph: 'inlineCenter' },
    { value: 'end', label: 'End', glyph: 'inlineEnd' }, { value: 'stretch', label: 'Stretch', glyph: 'inlineStretch' }
  ]);
  synced.push(columnSpan, rowSpan, columnLine, rowLine, gridAlign, gridJustify);
  const order = row(child, 'form-grid fw-dz-order');
  ctx.addStyle(order, 'Order', 'order');
  synced.push(toggleField(ctx, order, null, 'order', [{ value: '', label: 'None', glyph: 'none' }, { value: '-1', label: 'First', glyph: 'first' }, { value: '999', label: 'Last', glyph: 'last' }]));

  const more = advanced(block);
  ctx.addStyle(more, 'Grid columns', 'grid-template-columns', undefined, true);
  ctx.addStyle(more, 'Grid rows', 'grid-template-rows', undefined, true);
  const display = selectField(ctx, more, 'Display', 'display', DISPLAYS.map(value => ({ value, label: value })), { read: readDisplay });
  synced.push(display);
  fields.set('display', display.select);
  ctx.addStyle(more, 'Align', 'align-items', ['', 'stretch', 'flex-start', 'center', 'flex-end', 'baseline', 'start', 'end']);
  ctx.addStyle(more, 'Justify', 'justify-content', ['', 'flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly']);
  ctx.addStyle(more, 'Wrap', 'flex-wrap', ['', 'nowrap', 'wrap', 'wrap-reverse']);
  ctx.addStyle(more, 'Flex', 'flex');
  ctx.addStyle(more, 'Gap', 'gap');
  ctx.addStyle(more, 'Grid column', 'grid-column');
  ctx.addStyle(more, 'Grid row', 'grid-row');
  ctx.addStyle(more, 'Align self', 'align-self', ['', 'auto', 'stretch', 'center', 'start', 'end']);
  ctx.addStyle(more, 'Justify self', 'justify-self', ['', 'auto', 'stretch', 'center', 'start', 'end']);

  synced.push({
    sync() {
      const mode = shownDisplay();
      show(flex, FLEX.has(mode));
      show(grid, GRID.has(mode));
      const parent = ctx.parent('display');
      const inFlex = FLEX.has(parent), inGrid = GRID.has(parent);
      show(child, inFlex || inGrid);
      show(childFlex, inFlex);
      show(childGrid, inGrid);
      const title = inGrid ? t('Grid child') : t('Flex child');
      if (childTitle.textContent !== title) childTitle.textContent = title;
      const place = placeMode();
      for (const button of modeButtons) {
        const on = button.dataset.mode === place;
        if (button.classList.contains('is-on') !== on) button.classList.toggle('is-on', on);
        if (button.getAttribute('aria-pressed') !== String(on)) button.setAttribute('aria-pressed', String(on));
      }
      show(spans, place === 'area');
      show(lines, place === 'manual');
    }
  });
  return { synced, fields };
}
