import type { DockAppTab } from './dock/adapter';
import { request } from './api';
import { element, text } from './ui/dom';

const ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 4.8L19 10l-4.8 2.2L12 17l-2.2-4.8L5 10l4.8-2.2z"/><path d="M19 16v4M17 18h4"/></svg>';

export function providersTab(openSettings: () => void): DockAppTab {
  return {
    id: 'providers',
    label: 'AI providers',
    icon: ICON,
    mount(host) {
      const root = element('div', 'fw-dock-sessions');
      const say = element('p', 'fw-dock-note', 'Asking which provider writes.');
      say.setAttribute('aria-live', 'polite');
      const lead = element('p', 'fw-dock-note', 'AI copy in the Content inspector and File > Generate pages write with this provider. You review every suggestion before it changes the site.');
      const open = element('button', 'fw-dock-btn', 'Choose a provider');
      open.type = 'button';
      open.addEventListener('click', openSettings);
      const again = element('button', 'fw-dock-btn', 'Check again');
      again.type = 'button';
      const row = element('div', 'fw-dock-sessions-row');
      row.append(open, again);
      root.append(say, lead, row);
      host.append(root);
      const check = async (): Promise<void> => {
        try { text(say, (await request<{ note: string }>('/api/ai/status')).note); } catch (error) { text(say, error instanceof Error ? error.message : String(error)); }
      };
      again.addEventListener('click', () => void check());
      void check();
      return () => root.remove();
    },
  };
}
