const KEY = 'formweb.dock';

const read = (): Record<string, unknown> => {
  try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return v && typeof v === 'object' ? v as Record<string, unknown> : {}; } catch { return {}; }
};

export function setDockTourSeen(on: boolean): void {
  const { seen: _old, ...rest } = read();
  try { localStorage.setItem(KEY, JSON.stringify(on ? { ...rest, seen: true } : rest)); } catch { return; }
}
