import { request } from '../../api';
import { element } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { label } from '../../i18n';

export interface PluginRecord { version: string; integrity: string; sha256: string; license: string; copyright: string; installedAt: string; source: string }
interface Latest { version: string; integrity: string; tarball: string; size: number | null }

const listeners = new Set<() => void>();
let installed: PluginRecord | null = null;
let known = false;
let latest: Latest | null = null;
let busy = false;
let error = '';
let loading: Promise<void> | null = null;

const short = (hash: string): string => hash.length > 24 ? `${hash.slice(0, 19)}...${hash.slice(-6)}` : hash;
const changed = (): void => { for (const listener of listeners) listener(); };

export const plugin = {
  get installed(): PluginRecord | null { return installed; },
  get known(): boolean { return known; },
  onChange(listener: () => void): () => void { listeners.add(listener); return () => listeners.delete(listener); },
  load(force = false): Promise<void> {
    if (loading && !force) return loading;
    loading = request<{ installed: PluginRecord | null }>('/api/plugins/timeline')
      .then(answer => { installed = answer.installed; known = true; changed(); })
      .catch(() => { known = true; changed(); });
    return loading;
  }
};

async function act(work: () => Promise<void>): Promise<void> {
  if (busy) return;
  busy = true;
  error = '';
  changed();
  try { await work(); } catch (problem) { error = problem instanceof Error ? problem.message : String(problem); } finally { busy = false; changed(); }
}

const check = (): Promise<void> => act(async () => {
  const answer = await request<{ latest: Latest; installed: PluginRecord | null }>('/api/plugins/timeline/check', {});
  latest = answer.latest;
  installed = answer.installed;
});
const install = (): Promise<void> => act(async () => {
  if (!latest) return;
  const answer = await request<{ installed: PluginRecord | null }>('/api/plugins/timeline/install', { version: latest.version, integrity: latest.integrity });
  installed = answer.installed;
});
const remove = (): Promise<void> => act(async () => {
  const answer = await request<{ installed: null }>('/api/plugins/timeline', undefined, 'DELETE');
  installed = answer.installed;
  latest = null;
});

/** The plugin's card: what it is, what is installed, the latest version and its hash once checked, and the buttons to
 * check, install the version shown, or remove it. Several cards share one state and patch their own nodes in place. */
export function pluginCard(): HTMLElement {
  const card = element('div', 'fw-tlp');
  const about = element('p', 'micro', 'Timeline (anime.js) is an optional plugin. Installing it downloads the latest anime.js from the npm registry into FormWeb\'s data folder, checks it against the sha512 hash the registry publishes and adds its MIT licence to the notices. It is never added to your project files or to FormWeb\'s source.');
  const now = element('div', 'fw-tlp-line');
  const found = element('div', 'fw-tlp-line');
  const hash = element('code', 'fw-tlp-hash');
  hash.dataset.noI18n = '';
  const fault = element('p', 'fw-tlp-error');
  fault.setAttribute('role', 'alert');
  const actions = element('div', 'fw-tlp-actions');
  const checkButton = element('button', 'fw-tlp-btn');
  checkButton.type = 'button';
  checkButton.append(icon('search'), element('span', '', 'Check for update'));
  const installButton = element('button', 'fw-tlp-btn primary');
  installButton.type = 'button';
  installButton.append(icon('download'), element('span'));
  const removeButton = element('button', 'fw-tlp-btn');
  removeButton.type = 'button';
  removeButton.append(icon('trash'), element('span', '', 'Remove'));
  actions.append(checkButton, installButton, removeButton);
  const licence = element('p', 'micro fw-tlp-licence');
  card.append(about, now, found, hash, actions, fault, licence);
  checkButton.addEventListener('click', () => void check());
  installButton.addEventListener('click', () => void install());
  removeButton.addEventListener('click', () => void remove());
  const paint = (): void => {
    if (installed) label(now, 'Installed: anime.js {0}.', [installed.version]); else label(now, known ? 'Not installed.' : 'Reading the plugin state...');
    const fresh = !!latest && (!installed || installed.version !== latest.version || installed.integrity !== latest.integrity);
    found.hidden = !latest;
    if (latest) label(found, fresh ? 'Latest: anime.js {0}, sha512 hash below. Install replaces the installed copy only when you press it.' : 'anime.js {0} is the latest version.', [latest.version]);
    const shown = latest?.integrity || installed?.integrity || '';
    hash.hidden = !shown;
    if (hash.textContent !== short(shown)) hash.textContent = short(shown);
    hash.title = shown;
    installButton.hidden = !fresh;
    if (latest) label(installButton.lastElementChild as HTMLElement, installed ? 'Update to anime.js {0}' : 'Install anime.js {0}', [latest.version]);
    label(checkButton.lastElementChild as HTMLElement, installed ? 'Check for update' : 'Check latest version');
    removeButton.hidden = !installed;
    for (const button of [checkButton, installButton, removeButton]) button.disabled = busy;
    card.setAttribute('aria-busy', String(busy));
    fault.hidden = !error;
    if (fault.textContent !== error) fault.textContent = error;
    licence.hidden = !installed;
    if (installed) label(licence, 'MIT licence, {0}. The full text is in Settings > About under Third-party notices, and each exported page that uses a timeline carries it.', [installed.copyright]);
  };
  listeners.add(paint);
  paint();
  void plugin.load();
  return card;
}
