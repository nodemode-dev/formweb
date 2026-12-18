import type { Site } from '../../types';
import { easing as cssEasing, interpolate, type Ease } from '../motion/interpolate';
import type { LayerFrame } from '../try/types';

export interface TimelineKey { frame: number; value: string; ease?: string }
export interface TimelineTrigger { on: 'load' | 'scroll' | 'view' | 'click' | 'hover'; node?: string; start?: number; end?: number }
export interface Timeline {
  name: string;
  page?: string;
  parent?: string;
  owner?: string;
  start?: number;
  fps?: number;
  frames?: number;
  loop?: boolean;
  yoyo?: boolean;
  range?: [number, number];
  trigger?: TimelineTrigger;
  labels?: Record<string, number>;
  tracks?: Record<string, Record<string, TimelineKey[]>>;
}
export type Timelines = Record<string, Timeline>;

export const PROPS = ['translateX', 'translateY', 'rotate', 'scale', 'scaleX', 'scaleY', 'skewX', 'skewY', 'opacity', 'width', 'height', 'top', 'left', 'color', 'backgroundColor', 'borderColor', 'borderRadius', 'letterSpacing', 'filter', 'boxShadow'] as const;
export const TRANSFORMS = new Set(['translateX', 'translateY', 'rotate', 'scale', 'scaleX', 'scaleY', 'skewX', 'skewY']);
export const PROP_LABELS: Record<string, string> = {
  translateX: 'Move X', translateY: 'Move Y', rotate: 'Rotate', scale: 'Scale', scaleX: 'Scale X', scaleY: 'Scale Y', skewX: 'Skew X', skewY: 'Skew Y',
  opacity: 'Opacity', width: 'Width', height: 'Height', top: 'Top', left: 'Left', color: 'Color', backgroundColor: 'Background', borderColor: 'Border color',
  borderRadius: 'Radius', letterSpacing: 'Letter spacing', filter: 'Filter', boxShadow: 'Shadow'
};
export const DEFAULTS: Record<string, string> = {
  translateX: '0px', translateY: '0px', rotate: '0deg', scale: '1', scaleX: '1', scaleY: '1', skewX: '0deg', skewY: '0deg', opacity: '1',
  width: '100px', height: '100px', top: '0px', left: '0px', color: '#ffffff', backgroundColor: '#000000', borderColor: '#000000', borderRadius: '0px', letterSpacing: '0px', filter: 'blur(0px)', boxShadow: '0px 0px 0px #000000'
};
export const EASES = ['linear', 'inQuad', 'outQuad', 'inOutQuad', 'inCubic', 'outCubic', 'inOutCubic', 'inQuart', 'outQuart', 'inOutQuart', 'inSine', 'outSine', 'inOutSine', 'inExpo', 'outExpo', 'inOutExpo', 'inCirc', 'outCirc', 'inOutCirc', 'inBack', 'outBack', 'inOutBack', 'inElastic', 'outElastic', 'inOutElastic', 'inBounce', 'outBounce', 'inOutBounce', 'steps', 'cubicBezier', 'spring'] as const;
export const EASE_ARGS: Record<string, string> = { steps: '4', cubicBezier: '.2,.8,.2,1', spring: '100,10', inBack: '1.7', outBack: '1.7', inOutBack: '1.7', inElastic: '1,.3', outElastic: '1,.3', inOutElastic: '1,.3' };

export const cssName = (prop: string): string => TRANSFORMS.has(prop) ? 'transform' : prop.replace(/[A-Z]/g, c => '-' + c.toLowerCase());

export function readTimelines(site: Site): Timelines {
  const group = (site.extensions as Record<string, unknown> | undefined)?.timelines as { timelines?: Timelines } | undefined;
  return group?.timelines && typeof group.timelines === 'object' ? group.timelines : {};
}

export function mainOf(list: Timelines, page: string): string | undefined {
  return Object.keys(list).find(id => list[id].page === page);
}

export function childrenOf(list: Timelines, id: string): string[] {
  return Object.keys(list).filter(child => list[child].parent === id);
}

export const framesOf = (t: Timeline | undefined): number => t?.frames ?? 60;
export const fpsOf = (t: Timeline | undefined): number => t?.fps ?? 30;

const PI = Math.PI;
const inExpo = (t: number): number => (Math.pow(2, 10 * t) - 1) / 1023;
const IN: Record<string, (a?: number, b?: number) => Ease> = {
  Quad: () => t => t * t, Cubic: () => t => t ** 3, Quart: () => t => t ** 4, Quint: () => t => t ** 5,
  Sine: () => t => 1 - Math.cos(t * PI / 2), Circ: () => t => 1 - Math.sqrt(1 - t * t), Expo: () => inExpo,
  Bounce: () => t => { let pow2: number, b = 4; while (t < ((pow2 = Math.pow(2, --b)) - 1) / 11 && b); return 1 / Math.pow(4, 3 - b) - 7.5625 * Math.pow((pow2 * 3 - 2) / 22 - t, 2); },
  Back: (o = 1.7) => t => (o + 1) * t * t * t - o * t * t,
  Elastic: (amplitude = 1, period = 0.3) => {
    const a = Math.min(10, Math.max(1, amplitude)), p = Math.min(2, Math.max(1e-7, period));
    const s = (p / (2 * PI)) * Math.asin(1 / a), e = 2 * PI / p;
    return t => -a * inExpo(t) * Math.sin(((1 - t) - s) * e);
  }
};
const TYPES: Record<string, (f: Ease) => Ease> = {
  in: f => f,
  out: f => t => 1 - f(1 - t),
  inOut: f => t => t < 0.5 ? f(t * 2) / 2 : 1 - f(t * -2 + 2) / 2,
  outIn: f => t => t < 0.5 ? (1 - f(1 - t * 2)) / 2 : (f(t * 2 - 1) + 1) / 2
};
const made = new Map<string, Ease>();

/** The same curves anime.js draws for an ease string, so the canvas preview matches the exported page. */
export function ease(text?: string): Ease {
  const key = text || 'linear';
  const found = made.get(key);
  if (found) return found;
  const m = /^([A-Za-z]+)(?:\(([^)]*)\))?$/.exec(key);
  const args = m?.[2] ? m[2].split(',').map(Number) : [];
  let fn: Ease = t => t;
  if (m) {
    const name = m[1];
    if (name === 'steps') { const n = Math.max(1, args[0] || 10); fn = t => Math.floor(Math.min(1, Math.max(0, t)) * n) / n; }
    else if (name === 'cubicBezier' && args.length === 4) fn = cssEasing(`cubic-bezier(${args.join(',')})`);
    else if (name === 'spring' && args.length === 2) fn = cssEasing(`spring(${args.join(',')})`);
    else if (TYPES[name]) { const p = args[0] || 1.68; fn = TYPES[name](t => Math.pow(t, p)); }
    else {
      const type = ['inOut', 'outIn', 'in', 'out'].find(prefix => name.startsWith(prefix) && IN[name.slice(prefix.length)]);
      if (type) fn = TYPES[type](IN[name.slice(type.length)](args[0], args[1]));
    }
  }
  made.set(key, fn);
  return fn;
}

export function easeName(text?: string): string { return (text || 'linear').replace(/\(.*$/, ''); }
export function easeArgs(text?: string): string { return /\(([^)]*)\)/.exec(text || '')?.[1] || ''; }

export function valueAt(keys: TimelineKey[], frame: number): string | undefined {
  if (!keys.length) return undefined;
  if (frame <= keys[0].frame) return keys[0].value;
  const last = keys[keys.length - 1];
  if (frame >= last.frame) return last.value;
  const i = keys.findIndex(k => k.frame > frame);
  const a = keys[i - 1], b = keys[i];
  return interpolate(a.value, b.value, ease(b.ease)((frame - a.frame) / (b.frame - a.frame)));
}

function local(d: number, length: number, loop?: boolean, yoyo?: boolean): number {
  if (d <= 0 || length <= 0) return 0;
  if (loop) { const cycle = Math.floor(d / length), at = d - cycle * length; return yoyo && cycle % 2 ? length - at : at; }
  if (d <= length) return d;
  return yoyo ? Math.max(0, 2 * length - d) : length;
}

const plain = (value: string): boolean => /^-?(?:\d+\.?\d*|\.\d+)$/.test(value.trim());
function transformPart(prop: string, value: string): string {
  const unit = prop.startsWith('translate') ? 'px' : prop.startsWith('rotate') || prop.startsWith('skew') ? 'deg' : '';
  return `${prop}(${plain(value) ? value + unit : value})`;
}

/** Style values of every element the timeline moves at a frame, nested timelines included, as canvas styles. */
export function sample(list: Timelines, id: string, frame: number, into: LayerFrame = {}, depth = 0): LayerFrame {
  const t = list[id];
  if (!t || depth > 8) return into;
  for (const [node, props] of Object.entries(t.tracks || {})) {
    const parts: string[] = [];
    const styles = (into[node] ||= {});
    for (const prop of PROPS) {
      const keys = props[prop];
      if (!keys?.length) continue;
      const value = valueAt(keys, frame);
      if (value === undefined) continue;
      if (TRANSFORMS.has(prop)) parts.push(transformPart(prop, value));
      else styles[cssName(prop)] = ['width', 'height', 'top', 'left', 'borderRadius', 'letterSpacing'].includes(prop) && plain(value) ? value + 'px' : value;
    }
    if (parts.length) styles.transform = parts.join(' ');
  }
  for (const child of childrenOf(list, id)) {
    const c = list[child];
    const ms = (frame - (c.start || 0)) / fpsOf(t) * 1000;
    const length = framesOf(c) / fpsOf(c) * 1000;
    sample(list, child, local(ms, length, c.loop, c.yoyo) / 1000 * fpsOf(c), into, depth + 1);
  }
  return into;
}

/** The current value of a property on an element: what the canvas shows, or a neutral default. */
export function currentValue(site: Site, node: string, prop: string): string {
  const own = site.nodes[node]?.styles?.[cssName(prop)];
  if (own && !TRANSFORMS.has(prop) && !own.includes('var(') && own.length <= 200) return own;
  return DEFAULTS[prop] || '0';
}

export function pathTo(list: Timelines, id: string): string[] {
  const path: string[] = [];
  let at: string | undefined = id;
  while (at && list[at] && path.length < 10) { path.unshift(at); at = list[at].parent; }
  return path;
}
