(() => {
  'use strict';
  const html = document.documentElement;
  const done = () => html.classList.remove('fw-tlw');
  let config = {};
  try { config = JSON.parse(document.getElementById('fw-config')?.textContent || '{}'); } catch {}
  const data = config.timelines;
  const A = globalThis.anime;
  if (!data || !data.main || !data.timelines || !A || typeof A.createTimeline !== 'function') { done(); return; }
  const reduced = html.classList.contains('fw-r') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ORDER = ['translateX', 'translateY', 'rotate', 'scale', 'scaleX', 'scaleY', 'skewX', 'skewY', 'opacity', 'width', 'height', 'top', 'left', 'color', 'backgroundColor', 'borderColor', 'borderRadius', 'letterSpacing', 'filter', 'boxShadow'];
  const list = data.timelines;
  const all = id => [...document.querySelectorAll(`[data-fw-node="${CSS.escape(String(id))}"]`)];
  const ms = (frames, fps) => frames / (fps || 30) * 1000;
  const spring = (stiffness, damping) => {
    const w0 = Math.sqrt(stiffness), z = damping / (2 * w0);
    let raw, settle;
    if (z < 1) {
      const wd = w0 * Math.sqrt(1 - z * z);
      settle = Math.min(6 / (z * w0), 20);
      raw = s => 1 - Math.exp(-z * w0 * s) * (Math.cos(wd * s) + (z * w0 / wd) * Math.sin(wd * s));
    } else if (z === 1) {
      settle = Math.min(8 / w0, 20);
      raw = s => 1 - Math.exp(-w0 * s) * (1 + w0 * s);
    } else {
      const q = Math.sqrt(z * z - 1), r1 = -w0 * (z - q), r2 = -w0 * (z + q);
      settle = Math.min(6 / -r1, 20);
      raw = s => 1 - (r2 * Math.exp(r1 * s) - r1 * Math.exp(r2 * s)) / (r2 - r1);
    }
    const end = raw(settle);
    return t => (t <= 0 ? 0 : t >= 1 ? 1 : raw(t * settle) + (1 - end) * t);
  };
  const ease = text => {
    const m = /^([A-Za-z]+)(?:\(([^)]*)\))?$/.exec(String(text || 'linear'));
    if (!m) return 'linear';
    const args = m[2] ? m[2].split(',').map(Number) : [];
    if (m[1] === 'steps') return typeof A.steps === 'function' ? A.steps(args[0] || 1) : 'linear';
    if (m[1] === 'cubicBezier') return typeof A.cubicBezier === 'function' ? A.cubicBezier(args[0], args[1], args[2], args[3]) : 'linear';
    if (m[1] === 'spring') return spring(args[0] || 100, args[1] || 10);
    return m[0];
  };
  const local = (d, length, loop, yoyo) => {
    if (d <= 0 || length <= 0) return 0;
    if (loop) { const cycle = Math.floor(d / length), at = d - cycle * length; return yoyo && cycle % 2 ? length - at : at; }
    if (d <= length) return d;
    return yoyo ? Math.max(0, 2 * length - d) : length;
  };
  const built = new Map();
  const build = id => {
    const t = list[id];
    const tl = A.createTimeline({ autoplay: false, defaults: { ease: 'linear' } });
    for (const [node, props] of Object.entries(t.tracks || {})) {
      const els = all(node);
      if (!els.length) continue;
      for (const prop of ORDER) {
        const keys = props[prop];
        if (!Array.isArray(keys) || !keys.length) continue;
        tl.set(els, { [prop]: keys[0].value }, 0);
        for (let i = 1; i < keys.length; i++) {
          const a = keys[i - 1], b = keys[i];
          tl.add(els, { [prop]: { from: a.value, to: b.value }, duration: Math.max(1, ms(b.frame - a.frame, t.fps)), ease: ease(b.ease) }, ms(a.frame, t.fps));
        }
      }
    }
    for (const [name, frame] of Object.entries(t.labels || {})) tl.label(name, ms(frame, t.fps));
    const children = Object.keys(list).filter(child => list[child].parent === id);
    const length = ms(t.frames || 60, t.fps);
    if (tl.duration < length) tl.add({ duration: 1 }, Math.max(0, length - 1));
    const item = { tl, children, length };
    built.set(id, item);
    children.forEach(build);
    return item;
  };
  const render = (id, time) => {
    const item = built.get(id);
    if (!item) return;
    item.tl.seek(Math.min(time, item.tl.duration));
    for (const child of item.children) {
      const c = list[child], own = built.get(child);
      render(child, local(time - ms(c.start || 0, list[id].fps), own.length, !!c.loop, !!c.yoyo));
    }
  };
  const main = list[data.main];
  build(data.main);
  const fps = main.fps || 30;
  const range = Array.isArray(main.range) ? [ms(main.range[0], fps), ms(main.range[1], fps)] : [0, ms(main.frames || 60, fps)];
  const trigger = main.trigger || { on: 'load' };
  const first = Object.keys(main.tracks || {}).map(id => all(id)[0]).find(Boolean);
  const anchor = (trigger.node && all(trigger.node)[0]) || first || document.getElementById('fw-main');
  render(data.main, range[0]);
  done();
  html.dataset.fwTimeline = 'ready';
  if (reduced) { render(data.main, ['click', 'hover'].includes(trigger.on) ? range[0] : range[1]); return; }
  if (trigger.on === 'scroll') {
    let queued = 0;
    const scrub = () => {
      queued = 0;
      if (!anchor) return;
      const box = anchor.getBoundingClientRect(), h = innerHeight;
      const startLine = h * (trigger.start ?? 100) / 100, endLine = h * (trigger.end ?? 0) / 100;
      const span = startLine - endLine + box.height;
      const p = span > 0 ? Math.min(1, Math.max(0, (startLine - box.top) / span)) : 1;
      render(data.main, range[0] + p * (range[1] - range[0]));
    };
    const queue = () => { if (!queued) queued = requestAnimationFrame(scrub); };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue, { passive: true });
    scrub();
    return;
  }
  const state = { t: range[0] };
  const driver = A.animate(state, {
    t: [range[0], range[1]], duration: Math.max(1, range[1] - range[0]), ease: 'linear', autoplay: false,
    loop: main.loop ? true : main.yoyo ? 1 : 0, alternate: !!main.yoyo,
    onUpdate: () => render(data.main, state.t)
  });
  globalThis.__formwebTimeline = Object.freeze({ driver, render: time => render(data.main, time), range });
  if (trigger.on === 'load') driver.play();
  else if (trigger.on === 'view' && anchor && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { seen.disconnect(); driver.play(); } }, { threshold: 0.2 });
    seen.observe(anchor);
  } else if (trigger.on === 'click' && anchor) anchor.addEventListener('click', () => driver.restart());
  else if (trigger.on === 'hover' && anchor) {
    anchor.addEventListener('pointerenter', () => driver.play());
    anchor.addEventListener('pointerleave', () => driver.reverse());
  } else driver.play();
})();
