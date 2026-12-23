const SPOT_KEY = 'formweb.dialogSpots';

export function movePrefs(dialog: HTMLElement, head: HTMLElement, on: () => boolean): { place(): void; clear(): void } {
  let kept = { x: 0, y: 0 };
  let spot = { x: 0, y: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(SPOT_KEY) ?? '{}') as { x?: unknown; y?: unknown };
    if (typeof saved.x === 'number' && typeof saved.y === 'number') kept = { x: saved.x, y: saved.y };
  } catch { kept = { x: 0, y: 0 }; }

  const move = (x: number, y: number): void => {
    const box = dialog.getBoundingClientRect();
    if (!box.width) return;
    const left = box.left - spot.x;
    const top = box.top - spot.y;
    spot = { x: Math.min(Math.max(x, 48 - box.width - left), window.innerWidth - 48 - left), y: Math.min(Math.max(y, -top), window.innerHeight - 44 - top) };
    dialog.style.translate = spot.x || spot.y ? `${spot.x}px ${spot.y}px` : '';
  };

  head.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !on() || (event.target as Element).closest('button')) return;
    const from = { ...spot };
    const x0 = event.clientX;
    const y0 = event.clientY;
    head.setPointerCapture(event.pointerId);
    const drag = (ev: PointerEvent): void => move(from.x + ev.clientX - x0, from.y + ev.clientY - y0);
    const up = (): void => {
      head.removeEventListener('pointermove', drag);
      head.removeEventListener('pointerup', up);
      head.removeEventListener('pointercancel', up);
      kept = { ...spot };
      try { localStorage.setItem(SPOT_KEY, JSON.stringify(kept)); } catch { return; }
    };
    head.addEventListener('pointermove', drag);
    head.addEventListener('pointerup', up);
    head.addEventListener('pointercancel', up);
  });
  window.addEventListener('resize', () => { if (on()) move(kept.x, kept.y); });
  return {
    place: () => move(kept.x, kept.y),
    clear: () => { spot = { x: 0, y: 0 }; dialog.style.translate = ''; }
  };
}
