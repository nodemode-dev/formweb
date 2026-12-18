const box = (y: number, h: number): string => `<rect x="8" y="${y}" width="8" height="${h}" rx="1"/>`;
const turn = (inner: string): string => `<g transform="rotate(-90 12 12)">${inner}</g>`;
const SELF = {
  start: `<path d="M4 4h16"/>${box(7, 7)}`,
  center: `<path d="M4 12h3M17 12h3"/>${box(8, 8)}`,
  end: `<path d="M4 20h16"/>${box(10, 7)}`,
  stretch: `<path d="M4 4h16M4 20h16"/>${box(7, 10)}`,
  baseline: `<path d="M4 14h16"/>${box(8, 9)}`
};

const paths = {
  none: '<path d="M8 8l8 8M16 8l-8 8"/>',
  alignLeft: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
  alignCenter: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  alignRight: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
  alignJustify: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
  underline: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
  strike: '<path d="M4 12h16M16 7.5C15.2 5.6 13.8 5 12 5c-2.5 0-4 1.3-4 3 0 1.4.9 2.3 2.4 3M8 16.5c.8 1.9 2.2 2.5 4 2.5 2.5 0 4-1.3 4-3 0-1-.4-1.7-1.1-2.3"/>',
  italic: '<path d="M10 4h8M6 20h8M14 4l-4 16"/>',
  upper: '<path d="M3 18 7 6l4 12M4.3 14h5.4M14 6h3.5a3 3 0 0 1 0 6H14V6Zm0 6h4a3 3 0 0 1 0 6h-4v-6Z"/>',
  capital: '<path d="M3 18 7 6l4 12M4.3 14h5.4"/><circle cx="17" cy="15" r="3"/><path d="M20 12v6"/>',
  lower: '<circle cx="7" cy="15" r="3"/><path d="M10 12v6M14 7v11"/><circle cx="17" cy="15" r="3"/>',
  row: '<path d="M4 12h15m-5-5 5 5-5 5"/>',
  column: '<path d="M12 4v15m-5-5 5 5 5-5"/>',
  reverse: '<path d="M4 9h15l-3-3M20 15H5l3 3"/>',
  wrap: '<path d="M4 7h12a3.5 3.5 0 0 1 0 7H9m0 0 3-3m-3 3 3 3M4 18h4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  unlink: '<path d="M15.7 14l3-3a4 4 0 0 0-5.7-5.7l-1 1M8.3 10l-3 3a4 4 0 0 0 5.7 5.7l1-1M4 4l16 16"/>',
  gapX: '<path d="M5 4v16M19 4v16M9 12h6m-6 0 2-2m-2 2 2 2m4-2-2-2m2 2-2 2"/>',
  gapY: '<path d="M4 5h16M4 19h16M12 9v6m0-6-2 2m2-2 2 2m-2 4-2-2m2 2 2-2"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  selfStart: SELF.start, selfCenter: SELF.center, selfEnd: SELF.end, selfStretch: SELF.stretch, selfBaseline: SELF.baseline,
  inlineStart: turn(SELF.start), inlineCenter: turn(SELF.center), inlineEnd: turn(SELF.end), inlineStretch: turn(SELF.stretch),
  first: '<rect x="4" y="6" width="5" height="12" rx="1"/><path d="M13 9v6M17 9v6"/>',
  last: '<rect x="15" y="6" width="5" height="12" rx="1"/><path d="M7 9v6M11 9v6"/>',
  grow: '<path d="M4 12h16M7 9l-3 3 3 3M17 9l3 3-3 3"/>',
  shrink: '<path d="M3 12h5m8 0h5M5 9l3 3-3 3M19 9l-3 3 3 3"/>',
  fixed: '<rect x="7" y="7" width="10" height="10" rx="1"/>',
  spaceBetween: '<path d="M4 4v16M20 4v16"/><rect x="6" y="8" width="4" height="8" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>',
  spaceAround: '<path d="M4 4v16M20 4v16"/><rect x="7" y="8" width="3.5" height="8" rx="1"/><rect x="13.5" y="8" width="3.5" height="8" rx="1"/><path d="M5.5 12h0.5M18 12h0.5"/>',
  spaceEvenly: '<path d="M4 4v16M20 4v16"/><rect x="7.5" y="8" width="3" height="8" rx="1"/><rect x="13.5" y="8" width="3" height="8" rx="1"/><path d="M5.5 12h.5M11.75 12h.5M18 12h.5"/>',
  flowRow:'<path d="M4 8h16M4 16h16M16 5l3 3-3 3"/>',
  flowColumn: '<path d="M8 4v16M16 4v16M5 16l3 3 3-3"/>'
};

export type Glyph = keyof typeof paths;

export function glyph(name: Glyph): HTMLElement {
  const wrapper = document.createElement('span');
  wrapper.className = 'icon fw-glyph';
  wrapper.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
  return wrapper;
}
