import type { Command, EditorState, Site } from '../types';
import { element, keyed, text, value } from '../ui/dom';
import { icon } from '../ui/icons';
import { label, labelAttr, t } from '../i18n';
import { collectionsCommand, freeId, modeValue, owner, readCollections, type Collections, type VariableCollection } from './variable-modes';
import '../styles/variables-panel.css';

/**
 * The Variables window (issue #52): collections on the left, the chosen collection's variables as a table with one
 * column per mode on the right. The first mode's cells edit the tokens themselves (token.set), the other modes' cells
 * edit the collection's own values, so a site without collections exports exactly as before. Every change is one batch.
 * The skeleton mounts once; collections, mode columns and rows are keyed, so an edit patches cells in place.
 */
type Hooks = {
  state: () => EditorState;
  commands: (batch: Command[]) => Promise<unknown>;
  notify: (message: string, error?: boolean) => void;
};
type Row = { name: string; collection: VariableCollection; site: Site };

const TOKEN = /^[a-z][a-z0-9-]{0,62}$/;
const TYPES: [string, string][] = [['color', 'Color'], ['length', 'Length'], ['number', 'Number'], ['text', 'Text']];
const bare = (name: string): string => name.replace(/^--/, '');

function iconButton(symbol: Parameters<typeof icon>[0], english: string, run: () => void): HTMLButtonElement {
  const node = element('button', 'fw-vars-icon');
  node.type = 'button';
  node.append(icon(symbol));
  labelAttr(node, 'title', english);
  labelAttr(node, 'aria-label', english);
  node.addEventListener('click', run);
  return node;
}

function paint(swatch: HTMLElement, content: string): void {
  const shown = content && !content.includes('var(') && CSS.supports('color', content) ? content : '';
  if (swatch.style.background !== shown) swatch.style.background = shown;
  swatch.hidden = !shown;
}

export class VariablesPanel {
  readonly element = element('div', 'fw-vars');
  private collections = element('div', 'fw-vars-collections');
  private newCollection = element('input');
  private main = element('div', 'fw-vars-main');
  private search = element('input');
  private collectionName = element('input');
  private system = element('select');
  private head = element('div', 'fw-vars-row fw-vars-head');
  private headModes = element('div', 'fw-vars-modes');
  private rows = element('div', 'fw-vars-rows');
  private empty = element('p', 'micro fw-vars-empty');
  private addName = element('input');
  private addType = element('select');
  private addValue = element('input');
  private existing = element('select');
  private current = '';

  constructor(private hooks: Hooks) {
    const nav = element('div', 'fw-vars-nav');
    const navTitle = element('div', 'fw-vars-title');
    label(navTitle, 'Collections');
    this.newCollection.placeholder = t('New collection');
    labelAttr(this.newCollection, 'aria-label', 'Collection name');
    const addCollection = iconButton('plus', 'Add collection', () => void this.run(() => this.createCollection()));
    this.newCollection.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); addCollection.click(); } });
    const newRow = element('div', 'fw-vars-new');
    newRow.append(this.newCollection, addCollection);
    nav.append(navTitle, this.collections, newRow);

    const bar = element('div', 'fw-vars-bar');
    labelAttr(this.collectionName, 'aria-label', 'Collection name');
    this.collectionName.addEventListener('change', () => { const typed = this.collectionName.value; void this.run(() => this.renameCollection(typed)); });
    this.search.type = 'search';
    labelAttr(this.search, 'placeholder', 'Search variables');
    labelAttr(this.search, 'aria-label', 'Search variables');
    this.search.addEventListener('input', () => this.update(this.hooks.state()));
    const systemLabel = element('label', 'fw-vars-system');
    const systemText = element('span');
    label(systemText, 'Dark mode of the system');
    systemLabel.append(systemText, this.system);
    this.system.addEventListener('change', () => { const chosen = this.system.value; void this.run(() => this.setSystem(chosen)); });
    bar.append(this.collectionName, this.search, systemLabel, iconButton('trash', 'Delete collection', () => void this.run(() => this.deleteCollection())));

    const nameHead = element('div', 'fw-vars-cell fw-vars-namehead');
    label(nameHead, 'Name');
    this.head.append(nameHead, this.headModes, iconButton('plus', 'Add mode', () => void this.run(() => this.addMode())));

    const add = element('div', 'fw-vars-add');
    labelAttr(this.addName, 'placeholder', 'Variable name');
    labelAttr(this.addName, 'aria-label', 'Variable name');
    labelAttr(this.addValue, 'placeholder', 'Value');
    labelAttr(this.addValue, 'aria-label', 'Value');
    labelAttr(this.addType, 'aria-label', 'Type');
    for (const [id, english] of TYPES) { const option = element('option'); option.value = id; label(option, english); this.addType.append(option); }
    const create = element('button', 'fw-vars-create');
    create.type = 'button';
    create.append(icon('plus'), element('span', '', t('Create variable')));
    create.addEventListener('click', () => void this.run(() => this.createVariable()));
    labelAttr(this.existing, 'aria-label', 'Add an existing token');
    this.existing.addEventListener('change', () => { const chosen = this.existing.value; void this.run(() => this.addExisting(chosen)); });
    add.append(this.addName, this.addType, this.addValue, create, this.existing);

    this.main.append(bar, this.head, this.rows, this.empty, add);
    this.element.append(nav, this.main);
  }

  /** Changes run one after another, each reading the state the one before it left, so quick edits never overwrite each other. */
  private queue: Promise<void> = Promise.resolve();
  private run(work: () => Promise<string | void>): Promise<void> {
    this.queue = this.queue.then(async () => {
      try {
        const message = await work();
        if (message) this.hooks.notify(message);
      } catch (error) {
        this.hooks.notify(error instanceof Error ? error.message : String(error), true);
      }
      this.update(this.hooks.state());
    });
    return this.queue;
  }

  private read(): { site: Site; all: Collections; collection: VariableCollection | undefined } {
    const site = this.hooks.state().site;
    const all = readCollections(site);
    return { site, all, collection: all[this.current] };
  }

  private async save(all: Collections, extra: Command[] = []): Promise<void> {
    await this.hooks.commands([...extra, collectionsCommand(all)]);
  }

  private async createCollection(): Promise<string> {
    const name = this.newCollection.value.trim();
    if (!name) throw new Error(t('Type a name for the collection first.'));
    const { all } = this.read();
    const id = freeId(name, Object.keys(all), 'collection');
    all[id] = { name: name.slice(0, 64), modes: [{ id: 'mode-1', name: 'Mode 1' }], tokens: [], values: {} };
    await this.save(all);
    this.current = id;
    this.newCollection.value = '';
    return t('Collection {0} added.', [name]);
  }

  private async renameCollection(name: string): Promise<void> {
    const { all, collection } = this.read();
    if (!collection || !name.trim() || name.trim() === collection.name) return;
    collection.name = name.trim().slice(0, 64);
    await this.save(all);
  }

  private async deleteCollection(): Promise<string | void> {
    const { all, collection } = this.read();
    if (!collection) return;
    delete all[this.current];
    await this.save(all);
    this.current = '';
    return t('Collection {0} deleted. Its tokens keep their first mode values.', [collection.name]);
  }

  private async addMode(): Promise<void> {
    const { all, collection } = this.read();
    if (!collection) return;
    if (collection.modes.length >= 16) throw new Error(t('A collection has at most 16 modes.'));
    const name = `Mode ${collection.modes.length + 1}`;
    collection.modes.push({ id: freeId(name, collection.modes.map(mode => mode.id), 'mode'), name });
    await this.save(all);
  }

  private async renameMode(id: string, name: string): Promise<void> {
    const { all, collection } = this.read();
    const mode = collection?.modes.find(item => item.id === id);
    if (!mode || !name.trim() || mode.name === name.trim()) return;
    mode.name = name.trim().slice(0, 64);
    await this.save(all);
  }

  private async removeMode(id: string): Promise<void> {
    const { all, collection } = this.read();
    if (!collection || collection.modes[0]?.id === id) return;
    collection.modes = collection.modes.filter(mode => mode.id !== id);
    delete collection.values?.[id];
    if (collection.system && collection.system.dark === id) delete collection.system;
    await this.save(all);
  }

  private async setSystem(dark: string): Promise<void> {
    const { all, collection } = this.read();
    if (!collection) return;
    if (dark) collection.system = { light: collection.modes[0].id, dark }; else delete collection.system;
    await this.save(all);
  }

  private async setValue(name: string, mode: string, content: string): Promise<void> {
    const { site, all, collection } = this.read();
    if (!collection) return;
    const next = content.trim();
    if (collection.modes[0]?.id === mode) {
      if (!next) throw new Error(t('The first mode needs a value: it is the token itself.'));
      if (next !== modeValue(site, collection, mode, name)) await this.hooks.commands([{ command: 'token.set', params: { name, value: next } }]);
      return;
    }
    const values = (collection.values ||= {});
    const map = (values[mode] ||= {});
    if (next) map[bare(name)] = next; else delete map[bare(name)];
    delete map['--' + bare(name)];
    if (!Object.keys(map).length) delete values[mode];
    await this.save(all);
  }

  private async createVariable(): Promise<string | void> {
    const { all, collection } = this.read();
    if (!collection) throw new Error(t('Add a collection first.'));
    const name = this.addName.value.trim().replace(/^--/, '');
    const content = this.addValue.value.trim();
    if (!TOKEN.test(name)) throw new Error(t('Variable names use lower case letters, digits and dashes, and start with a letter.'));
    if (!content) throw new Error(t('Type a value for the first mode.'));
    if (owner(all, name)) throw new Error(t('{0} is already in a collection.', [name]));
    collection.tokens.push(name);
    await this.save(all, [{ command: 'token.define', params: { name, type: this.addType.value, value: content } }]);
    this.addName.value = '';
    this.addValue.value = '';
    return t('Variable {0} created.', [name]);
  }

  private async addExisting(name: string): Promise<void> {
    if (!name) return;
    const { all, collection } = this.read();
    this.existing.value = '';
    if (!collection || owner(all, name)) return;
    collection.tokens.push(name);
    await this.save(all);
  }

  private async removeVariable(name: string): Promise<string | void> {
    const { all, collection } = this.read();
    if (!collection) return;
    collection.tokens = collection.tokens.filter(token => bare(token) !== bare(name));
    for (const map of Object.values(collection.values || {})) { delete map[bare(name)]; delete map['--' + bare(name)]; }
    await this.save(all);
    return t('{0} left the collection. The token stays in the design system.', [name]);
  }

  update(next: EditorState): void {
    const site = next.site;
    const all = readCollections(site);
    const ids = Object.keys(all);
    if (!all[this.current]) this.current = ids[0] || '';
    keyed(this.collections, ids, id => id, id => {
      const row = element('button', 'fw-vars-collection');
      row.type = 'button';
      row.append(element('span', 'fw-vars-collection-name'), element('span', 'fw-vars-count'));
      row.addEventListener('click', () => { this.current = id; this.update(this.hooks.state()); });
      return row;
    }, (node, id) => {
      text(node.children[0] as HTMLElement, all[id].name);
      text(node.children[1] as HTMLElement, String(all[id].tokens.length));
      node.setAttribute('aria-pressed', String(id === this.current));
    });
    const collection = all[this.current];
    this.main.hidden = !collection;
    this.empty.hidden = !!collection && collection.tokens.length > 0;
    if (!collection) return;
    if (collection.tokens.length === 0) label(this.empty, 'No variables yet. Create one below, or add a token the site already has.');
    value(this.collectionName, collection.name);
    this.main.style.setProperty('--fw-vars-modes', String(collection.modes.length));
    const first = collection.modes[0].id;
    keyed(this.headModes, collection.modes, mode => mode.id, mode => {
      const cell = element('div', 'fw-vars-cell fw-vars-modehead');
      const input = element('input');
      labelAttr(input, 'aria-label', 'Mode name');
      input.addEventListener('change', () => { const typed = input.value; void this.run(() => this.renameMode(mode.id, typed)); });
      cell.append(input, iconButton('close', 'Remove mode', () => void this.run(() => this.removeMode(mode.id))));
      return cell;
    }, (node, mode) => {
      value(node.children[0] as HTMLInputElement, mode.name);
      (node.children[1] as HTMLElement).hidden = mode.id === first;
    });
    const systemChoices = [{ id: '', name: t('Off') }, ...collection.modes.slice(1).map(mode => ({ id: mode.id, name: mode.name }))];
    keyed(this.system, systemChoices, item => item.id, () => element('option'), (node, item) => { (node as HTMLOptionElement).value = item.id; text(node, item.name); });
    value(this.system, collection.system?.light === first ? collection.system.dark : '');
    const query = this.search.value.trim().toLowerCase();
    const rows: Row[] = collection.tokens.filter(name => !query || name.toLowerCase().includes(query)).map(name => ({ name, collection, site }));
    keyed(this.rows, rows, row => bare(row.name), row => {
      const node = element('div', 'fw-vars-row');
      const nameCell = element('div', 'fw-vars-cell fw-vars-name');
      nameCell.append(element('span', 'fw-vars-swatch'), element('span', 'fw-vars-label'));
      const cells = element('div', 'fw-vars-modes');
      node.append(nameCell, cells, iconButton('trash', 'Remove from collection', () => void this.run(() => this.removeVariable(row.name))));
      return node;
    }, (node, row) => {
      const firstValue = modeValue(row.site, row.collection, first, row.name);
      paint(node.children[0].children[0] as HTMLElement, firstValue);
      text(node.children[0].children[1] as HTMLElement, bare(row.name));
      keyed(node.children[1] as HTMLElement, row.collection.modes, mode => mode.id, mode => {
        const cell = element('div', 'fw-vars-cell fw-vars-value');
        const input = element('input');
        input.spellcheck = false;
        input.addEventListener('change', () => { const typed = input.value; void this.run(() => this.setValue(row.name, mode.id, typed)); });
        cell.append(element('span', 'fw-vars-swatch'), input);
        return cell;
      }, (cell, mode) => {
        const shown = modeValue(row.site, row.collection, mode.id, row.name);
        paint(cell.children[0] as HTMLElement, shown);
        const input = cell.children[1] as HTMLInputElement;
        value(input, shown);
        labelAttr(input, 'aria-label', '{0} in {1}', [bare(row.name), mode.name]);
      });
    });
    const free = Object.keys(site.tokens).map(bare).filter(name => !owner(all, name)).sort();
    const choices = [{ id: '', name: t('Add an existing token ({0} free)', [free.length]) }, ...free.map(name => ({ id: name, name }))];
    keyed(this.existing, choices, item => item.id || '-', () => element('option'), (node, item) => { (node as HTMLOptionElement).value = item.id; text(node, item.name); });
    value(this.existing, '');
    this.existing.disabled = free.length === 0;
  }
}
