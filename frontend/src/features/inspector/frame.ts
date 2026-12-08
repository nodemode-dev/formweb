import { element, value } from '../../ui/dom';
import { label } from '../../i18n';
import type { EditorState, SiteNode } from '../../types';
import type { InspectorContext } from './context';
import { fieldOf, labeled } from './labeled';
import { BOARD_PRESETS, isBoardPage } from '../boards';

/**
 * Frame (issue #52): position, size, rotation, corners, clipping, opacity, fill and stroke of a board or of any
 * element placed by position: absolute, laid out as design tools lay out a frame. Each field writes one CSS property
 * through the inspector's own setStyle, at the picked breakpoint, so it is the same property the Layout and
 * Appearance sections edit further down.
 */
export interface FrameHandle { update(next: EditorState, node: SiteNode): void }

type Spec = { key: string; english: string; unit?: string; read?: (raw: string) => string; write?: (typed: string) => string };
const number = (raw: string): string => { const n = parseFloat(raw); return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : ''; };
const withUnit = (unit: string) => (typed: string): string => { const t = typed.trim(); return t === '' ? '' : /^-?\d+(\.\d+)?$/.test(t) ? `${t}${unit}` : t; };
const SPECS: Spec[] = [
  { key: 'left', english: 'X', unit: 'px' }, { key: 'top', english: 'Y', unit: 'px' },
  { key: 'width', english: 'W', unit: 'px' }, { key: 'height', english: 'H', unit: 'px' },
  { key: 'rotate', english: 'Rotation', unit: 'deg' }, { key: 'border-radius', english: 'Corner radius', unit: 'px' },
  { key: 'opacity', english: 'Opacity', read: raw => raw === '' ? '' : String(Math.round(parseFloat(raw) * 100)), write: typed => typed.trim() === '' ? '' : String(Math.min(100, Math.max(0, parseFloat(typed))) / 100) },
  { key: 'background', english: 'Fill', read: raw => raw, write: typed => typed.trim() },
  { key: 'border-color', english: 'Stroke', read: raw => raw, write: typed => typed.trim() },
  { key: 'border-width', english: 'Stroke weight', unit: 'px' }
];

export function installFrame(ctx: InspectorContext): FrameHandle {
  const block = ctx.section(ctx.panes.design, 'Frame');
  const first = ctx.panes.design.firstElementChild;
  if (first && first !== block) ctx.panes.design.insertBefore(block, first.nextElementSibling);
  const grid = element('div', 'form-grid fw-frame-grid');
  const inputs = new Map<string, HTMLInputElement>();
  let node: SiteNode | undefined;
  for (const spec of SPECS) {
    const input = ctx.input('', 'fw-frame-input');
    input.spellcheck = false;
    input.addEventListener('change', () => {
      const typed = input.value;
      const write = spec.write ?? (spec.unit ? withUnit(spec.unit) : (v: string) => v.trim());
      const next = write(typed);
      void ctx.run(async () => {
        await ctx.setStyle(spec.key, next);
        if (spec.key === 'border-width' && next && !current('border-style')) await ctx.setStyle('border-style', 'solid');
      });
    });
    inputs.set(spec.key, input);
    grid.append(fieldOf(ctx, spec.english, input));
  }
  const clip = element('input');
  clip.type = 'checkbox';
  clip.addEventListener('change', () => void ctx.run(() => ctx.setStyle('overflow', clip.checked ? 'hidden' : '')));
  const clipRow = element('label', 'fw-frame-clip');
  clipRow.append(clip, labeled('span', '', 'Clip content'));
  const preset = element('select');
  const presetHead = element('option');
  presetHead.value = '';
  label(presetHead, 'Resize to...');
  preset.append(presetHead);
  for (const [id, name, w, h] of BOARD_PRESETS) { const option = element('option'); option.value = id; option.textContent = `${name} ${w} × ${h}`; preset.append(option); }
  preset.addEventListener('change', () => {
    const chosen = BOARD_PRESETS.find(entry => entry[0] === preset.value);
    preset.value = '';
    if (chosen) void ctx.run(async () => { await ctx.setStyle('width', `${chosen[2]}px`); await ctx.setStyle('height', `${chosen[3]}px`); });
  });
  block.append(grid, clipRow, fieldOf(ctx, 'Frame size', preset, true));

  function current(key: string): string {
    if (!node) return '';
    const scope = ctx.breakpoint?.() ?? 'desktop';
    return (scope === 'desktop' ? node.styles[key] : node.breakpoints[scope]?.[key] ?? node.styles[key]) ?? '';
  }

  return {
    update(next, picked) {
      node = picked;
      const page = next.site.pages.find(p => next.site.nodes[p.root]?.children.includes(picked.id));
      const board = !!page && isBoardPage(next.site, page.id);
      block.hidden = !(board || current('position') === 'absolute');
      if (block.hidden) return;
      for (const spec of SPECS) {
        const raw = current(spec.key);
        value(inputs.get(spec.key)!, spec.read ? spec.read(raw) : spec.unit && raw.endsWith(spec.unit) ? number(raw) : raw);
      }
      clip.checked = current('overflow') === 'hidden';
    }
  };
}
