import { label, labelAttr, t } from '../../../i18n';
import { element } from '../../../ui/dom';
import { openPop } from '../../style-sources/menu';
import { advanced, type DesignContext, type Part } from './context';
import { amountOf, describe, overRow, scrubbable, type FieldRead, type Mods, type Scrub, type Styles, type Synced } from './field';
import { rest } from '../controls/number';

type Side = 'top' | 'right' | 'bottom' | 'left';
type Box = 'margin' | 'padding';
const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];
const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
const NAMES: Record<Box, Record<Side, string>> = {
  margin: { top: 'Margin top', right: 'Margin right', bottom: 'Margin bottom', left: 'Margin left' },
  padding: { top: 'Padding top', right: 'Padding right', bottom: 'Padding bottom', left: 'Padding left' }
};
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

export function sidePart(value: string, side: Side): string {
  const list = value.trim().split(/\s+(?![^(]*\))/).filter(Boolean);
  if (!list.length) return '';
  const [top, right = top, bottom = top, left = right] = list;
  return { top, right, bottom, left }[side];
}

export function installSpace(ctx: DesignContext): Part {
  const synced: Synced[] = [];
  const fields = new Map<string, HTMLElement>();
  const block = ctx.section(ctx.pane, 'Space');
  const outer = element('div', 'fw-box fw-box-margin');
  const inner = element('div', 'fw-box fw-box-padding');
  const core = element('div', 'fw-box-core');
  const marginTag = element('span', 'fw-box-tag');
  label(marginTag, 'Margin');
  const paddingTag = element('span', 'fw-box-tag');
  label(paddingTag, 'Padding');
  outer.append(marginTag);
  inner.append(paddingTag);

  const sideRead = (box: Box, side: Side): FieldRead => {
    const long = ctx.read(`${box}-${side}`);
    if (long.state === 'own') return long;
    const short = ctx.read(box);
    if (short.state === 'own') return { ...short, value: sidePart(short.value, side), shown: sidePart(short.value, side) };
    if (long.state !== 'unset') return long;
    return short.state !== 'unset' ? { ...short, shown: sidePart(short.shown, side) } : long;
  };
  const targets = (side: Side, mods: Mods): Side[] => mods.shift ? SIDES : mods.alt ? [side, OPPOSITE[side]] : [side];
  const writeSides = (box: Box, sides: Side[], value: string | null): Promise<unknown> => {
    const short = ctx.read(box);
    const styles: Styles = {};
    if (short.state === 'own') {
      styles[box] = null;
      for (const side of SIDES) styles[`${box}-${side}`] = sides.includes(side) ? value : ctx.read(`${box}-${side}`).state === 'own' ? ctx.read(`${box}-${side}`).value : sidePart(short.value, side) || null;
    } else for (const side of sides) styles[`${box}-${side}`] = value;
    return ctx.write(styles);
  };
  const shownText = (key: string, text: string): string => { const found = amountOf(key, text); return found && found.unit === 'px' ? String(found.n) : text; };

  const side = (box: Box, which: Side, host: HTMLElement): void => {
    const key = `${box}-${which}`;
    const input = element('input', `fw-box-input fw-box-${which}`);
    input.type = 'text';
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.dataset.compact = key;
    labelAttr(input, 'aria-label', NAMES[box][which]);
    host.append(input);
    fields.set(key, input);
    let previewing: string[] = [];
    let typing = false;
    const read = (): FieldRead => sideRead(box, which);
    const settle = (shown: string[], work: Promise<unknown>): void => { void ctx.run(async () => { try { await work; } finally { for (const one of shown) ctx.settled(one); sync(); } }); };
    const commit = (value: string | null, mods: Mods): void => { const shown = previewing; previewing = []; settle(shown, writeSides(box, targets(which, mods), value)); };
    const typed = (): void => {
      typing = false;
      const raw = input.value.trim();
      const now = read();
      if (!raw) { if (now.state === 'own') commit(null, { alt: false, shift: false }); else sync(); return; }
      const value = NUMBER.test(raw) ? `${raw}px` : raw;
      if (now.state === 'own' && value === now.value) { sync(); return; }
      commit(value, { alt: false, shift: false });
    };
    input.addEventListener('input', () => { typing = true; });
    input.addEventListener('change', typed);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); typed(); input.select(); }
      if (event.key === 'Escape' && typing) { event.preventDefault(); event.stopPropagation(); typing = false; sync(true); }
    });
    const scrub = (): Scrub | null => document.activeElement === input ? null : {
      key,
      start: () => { const now = read(); return amountOf(key, now.value) ?? amountOf(key, now.shown) ?? { n: rest(box, 'px'), unit: 'px' }; },
      show: (text, mods) => {
        for (const one of previewing) ctx.live(one, null);
        previewing = targets(which, mods).map(one => `${box}-${one}`);
        for (const one of previewing) ctx.live(one, text);
        input.value = shownText(key, text);
      },
      commit: (text, mods) => commit(text, mods),
      cancel: () => { for (const one of previewing) ctx.live(one, null); previewing = []; sync(true); }
    };
    scrubbable(input, scrub, () => { if (document.activeElement !== input) { input.focus(); input.select(); } });
    input.addEventListener('contextmenu', event => {
      event.preventDefault();
      const now = read();
      openPop([{ title: NAMES[box][which], rows: [{ id: 'reset', label: 'Reset', enabled: now.state === 'own', hint: describe(now), run: () => commit(null, { alt: false, shift: false }) }, ...overRow(ctx, now, () => [key])] }], input, { host: ctx.overlay, className: 'fw-cf-pop', returnFocus: input });
    });
    function sync(force = false): void {
      const now = read();
      if (input.dataset.state !== now.state) input.dataset.state = now.state;
      if (input.hasAttribute('data-over') !== !!now.over) input.toggleAttribute('data-over', !!now.over);
      const title = `${t(NAMES[box][which])}. ${describe(now)} ${t('Drag to change it; hold Alt for the opposite side too, Shift for all four.')}`;
      if (input.title !== title) input.title = title;
      if (force || (document.activeElement !== input && !previewing.length)) {
        const next = now.state === 'own' ? shownText(key, now.value) : '';
        if (input.value !== next) input.value = next;
      }
      const hold = now.state === 'own' ? '' : shownText(key, now.shown) || '0';
      if (input.placeholder !== hold) input.placeholder = hold;
    }
    synced.push({ sync: () => sync() });
  };
  for (const which of SIDES) side('margin', which, outer);
  for (const which of SIDES) side('padding', which, inner);
  inner.append(core);
  outer.append(inner);
  const field = element('div', 'field full fw-box-field');
  const head = element('span', 'field-label fw-cf-sr');
  label(head, 'Margin and padding');
  field.append(head, outer);
  block.append(field);
  fields.set('padding', fields.get('padding-top')!);
  fields.set('margin', fields.get('margin-top')!);

  const more = advanced(block);
  ctx.addStyle(more, 'Padding', 'padding');
  ctx.addStyle(more, 'Margin', 'margin');
  return { synced, fields };
}
