import { request } from '../../api';
import { element, keyed, options, text, value } from '../../ui/dom';

export interface Provider { id: string; kind: 'preset' | 'custom'; name: string; base_url: string; model: string; key_ref: string }
interface KeyView { id: string; present: boolean; last4: string | null; kept: string | null }
interface Preset { id: string; name: string; base_url: string; local: boolean }
interface View { providers: { active: string; list: Provider[] }; keys: KeyView[]; presets: Preset[]; family: string }

const FAMILY_LABEL = 'FormVis (the family setting)';

function control<T extends HTMLInputElement | HTMLSelectElement>(node: T, label: string): { row: HTMLElement; node: T } {
  const row = element('label', 'field');
  row.append(element('span', 'field-label', label), node);
  return { row, node };
}

function plainButton(label: string): HTMLButtonElement {
  const node = element('button', 'quiet');
  node.type = 'button';
  node.append(element('span', '', label));
  return node;
}

export function providerRows(): HTMLElement[] {
  let view: View | null = null;
  let current = '';
  const active = control(element('select'), 'Writes with');
  const name = control(element('input'), 'Name');
  const base = control(element('input'), 'Address');
  const model = control(element('input'), 'Model');
  const key = control(element('input'), 'Key');
  for (const field of [name.node, base.node, model.node, key.node]) { field.type = 'text'; field.spellcheck = false; field.autocomplete = 'off'; }
  key.node.type = 'password';
  const models = element('datalist');
  models.id = 'fw-provider-models';
  model.node.setAttribute('list', models.id);
  model.row.append(models);
  const listModels = plainButton('List models');
  const saveKey = plainButton('Save key');
  const clearKey = plainButton('Clear key');
  const addCustom = plainButton('Add custom provider');
  const remove = plainButton('Remove this provider');
  const actions = element('div', 'fw-provider-actions');
  actions.append(listModels, saveKey, clearKey, addCustom, remove);
  const note = element('p', 'micro', ' ');
  note.setAttribute('aria-live', 'polite');
  const lead = element('p', 'micro', 'AI copy and Generate pages write with this provider. FormVis keeps the family setting (FormVis Preferences > Plugins); the others are set here, with keys kept in the system keychain (or FormWeb\'s encrypted key file where there is none) and sent only to that provider.');
  const own = [name.row, base.row, model.row, key.row];

  const chosen = (): Provider | undefined => view?.providers.list.find(item => item.id === current);
  const say = (message: string): void => text(note, message || ' ');
  const paint = (): void => {
    if (!view) return;
    options(active.node, [{ id: view.family, name: FAMILY_LABEL }, ...view.providers.list.map(item => ({ id: item.id, name: item.kind === 'custom' ? `${item.name || 'Custom'} (custom)` : item.name }))]);
    value(active.node, current);
    const item = chosen();
    for (const row of own) if (row.hidden !== !item) row.hidden = !item;
    for (const part of [listModels, saveKey, clearKey]) if (part.hidden !== !item) part.hidden = !item;
    if (remove.hidden !== (item?.kind !== 'custom')) remove.hidden = item?.kind !== 'custom';
    if (!item) return;
    if (name.row.hidden !== (item.kind !== 'custom')) name.row.hidden = item.kind !== 'custom';
    value(name.node, item.name);
    value(base.node, item.base_url);
    base.node.readOnly = item.kind === 'preset' && !view.presets.find(entry => entry.id === item.id)?.local;
    value(model.node, item.model);
    const held = view.keys.find(entry => entry.id === item.id);
    key.node.placeholder = held?.present ? `Saved${held.last4 ? ` (ends ${held.last4})` : ''}${held.kept === 'file' ? ', in FormWeb\'s encrypted key file' : ''}` : 'No key saved';
  };
  const take = (next: View): void => { view = next; if (!current) current = next.providers.active; paint(); };
  const store = async (mutate: (list: Provider[]) => Provider[], nextActive = current): Promise<void> => {
    if (!view) return;
    try {
      take(await request<View>('/api/ai/providers', { providers: { active: nextActive, list: mutate(view.providers.list.map(item => ({ ...item }))) } }));
      say('');
    } catch (error) { say(error instanceof Error ? error.message : String(error)); paint(); }
  };
  const edit = (patch: Partial<Provider>): Promise<void> => store(list => list.map(item => (item.id === current ? { ...item, ...patch } : item)));

  active.node.addEventListener('change', () => { current = active.node.value; void store(list => list, current); });
  name.node.addEventListener('change', () => void edit({ name: name.node.value.trim() }));
  base.node.addEventListener('change', () => void edit({ base_url: base.node.value.trim() }));
  model.node.addEventListener('change', () => void edit({ model: model.node.value.trim() }));
  listModels.addEventListener('click', async () => {
    const item = chosen();
    if (!item) return;
    say(`Asking ${item.name} for its models.`);
    try {
      const found = (await request<{ models: { id: string }[] }>(`/api/ai/providers/models?id=${encodeURIComponent(item.id)}`)).models;
      keyed(models, found, entry => entry.id, () => element('option'), (node, entry) => { (node as HTMLOptionElement).value = entry.id; });
      say(found.length ? `${found.length} models listed: pick one in Model.` : `${item.name} listed no models; type the model's name.`);
    } catch (error) { say(error instanceof Error ? error.message : String(error)); }
  });
  saveKey.addEventListener('click', async () => {
    const item = chosen();
    if (!item || !key.node.value.trim()) { say('Type the key first.'); return; }
    try {
      take(await request<View>('/api/ai/providers/key', { id: item.id, key: key.node.value.trim() }));
      key.node.value = '';
      say(`${item.name}'s key is saved.`);
    } catch (error) { say(error instanceof Error ? error.message : String(error)); }
  });
  clearKey.addEventListener('click', async () => {
    const item = chosen();
    if (!item) return;
    try { take(await request<View>('/api/ai/providers/key', { id: item.id, key: '' })); say(`${item.name}'s key is cleared.`); } catch (error) { say(error instanceof Error ? error.message : String(error)); }
  });
  addCustom.addEventListener('click', () => {
    if (!view) return;
    let n = 1;
    while (view.providers.list.some(item => item.id === `custom-${n}`)) n += 1;
    current = `custom-${n}`;
    void store(list => [...list, { id: current, kind: 'custom', name: `My provider ${n}`, base_url: 'https://', model: '', key_ref: `provider:${current}` }], current);
  });
  remove.addEventListener('click', () => {
    const gone = current;
    current = view?.family ?? 'formvis';
    void store(list => list.filter(item => item.id !== gone), current);
  });
  void request<View>('/api/ai/providers').then(take).catch(error => say(error instanceof Error ? error.message : String(error)));
  return [lead, active.row, ...own, actions, note];
}
