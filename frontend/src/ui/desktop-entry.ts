import { t } from '../i18n';
import { element } from './dom';
import type { Notice } from './notice';

type Status = { outcome: string; appimage: boolean; enabled: boolean; path: string };
type Core = { invoke(command: string, args?: Record<string, unknown>): Promise<unknown> };

const core = (): Core | undefined => (window as unknown as { __TAURI__?: { core?: Core } }).__TAURI__?.core;

export function desktopEntryRow(notice: Notice): HTMLElement {
  const box = element('input');
  box.type = 'checkbox';
  const row = element('label', 'checkbox-field');
  row.append(box, element('span', '', 'Add to the applications menu (AppImage)'));
  row.hidden = true;
  const shell = core();
  if (!shell) return row;
  const set = async (on: boolean): Promise<void> => {
    try {
      const status = await shell.invoke('desktop_entry_set', { on }) as Status;
      box.checked = status.enabled;
      if (!on) notice.hide();
    } catch (error) {
      box.checked = !on;
      notice.show(typeof error === 'string' ? error : t('The applications menu entry could not be changed.'), { error: true });
    }
  };
  box.addEventListener('change', () => void set(box.checked));
  void (shell.invoke('desktop_entry_status') as Promise<Status>).then(status => {
    box.checked = status.enabled;
    if (status.appimage) row.hidden = false;
    if (status.outcome === 'added') notice.show(t('FormWeb was added to your applications menu. You can remove it now or turn this off at any time in Preferences.'), { action: { label: 'Remove', run: () => set(false) } });
  }).catch(() => undefined);
  return row;
}
