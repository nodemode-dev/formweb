import { commands as apply } from '../../api';
import { commands as registry } from '../../commands/registry';
import { element, keyed, text, value } from '../../ui/dom';
import { labelAttr, t } from '../../i18n';
import type { EditorState, Site, SiteNode } from '../../types';
import type { InspectorContext } from './context';
import { buttonOf, labeled } from './labeled';
import { modesCommand, readCollections, readModes, type VariableCollection } from '../variable-modes';

/**
 * Variable modes of the selected element (issue #52): one list per collection, "Auto" to follow the element above it,
 * or one of the collection's modes. A choice is kept in design.modes and becomes a data-fw-mode attribute on the canvas
 * and in the export, so everything inside the element shows that mode's values.
 */
export interface ModesHandle { update(next: EditorState, node: SiteNode): void }

function parents(site: Site): Map<string, string> {
  const map = new Map<string, string>();
  for (const node of Object.values(site.nodes)) for (const child of node.children) map.set(child, node.id);
  return map;
}

/** The mode an element shows when it chooses none: the nearest element above it that chose one, else the first mode. */
function inherited(site: Site, id: string, collectionId: string, collection: VariableCollection): string {
  const choices = readModes(site);
  const up = parents(site);
  for (let at = up.get(id), depth = 0; at && depth < 400; at = up.get(at), depth++) {
    const chosen = choices[at]?.[collectionId];
    if (chosen) return collection.modes.find(mode => mode.id === chosen)?.name ?? chosen;
  }
  return collection.modes[0]?.name ?? '';
}

export function installModes(ctx: InspectorContext): ModesHandle {
  const block = ctx.section(ctx.panes.design, 'Variable modes');
  const first = ctx.panes.design.firstElementChild;
  if (first && first !== block) ctx.panes.design.insertBefore(block, first.nextElementSibling);
  const list = element('div', 'form-grid fw-modes');
  const empty = labeled('p', 'micro', 'No variable collections yet. Variables give tokens modes such as Light and Dark.');
  const edit = buttonOf(ctx, 'Edit variables...', 'sliders', () => registry.run('window.variables'));
  block.append(list, empty, edit);
  let site: Site | undefined;
  let nodeId = '';

  async function choose(collectionId: string, mode: string): Promise<void> {
    if (!site || !nodeId) return;
    const modes = readModes(site);
    const choice = { ...(modes[nodeId] || {}) };
    if (mode) choice[collectionId] = mode; else delete choice[collectionId];
    if (Object.keys(choice).length) modes[nodeId] = choice; else delete modes[nodeId];
    await apply([modesCommand(modes)]);
  }

  return {
    update(next, node) {
      site = next.site;
      nodeId = node.id;
      const collections = readCollections(site);
      const ids = Object.keys(collections);
      empty.hidden = ids.length > 0;
      const chosen = readModes(site)[node.id] || {};
      keyed(list, ids, id => id, id => {
        const wrapper = element('label', 'field');
        const head = element('span', 'field-label');
        const select = element('select');
        select.addEventListener('change', () => void ctx.run(() => choose(id, select.value)));
        wrapper.append(head, select);
        return wrapper;
      }, (wrapper, id) => {
        const collection = collections[id];
        text(wrapper.children[0] as HTMLElement, collection.name);
        const select = wrapper.children[1] as HTMLSelectElement;
        labelAttr(select, 'aria-label', 'Mode of {0}', [collection.name]);
        const items = [{ id: '', name: t('Auto ({0})', [inherited(site!, node.id, id, collection)]) }, ...collection.modes.map(mode => ({ id: mode.id, name: mode.name }))];
        keyed(select, items, item => item.id || '-', () => element('option'), (option, item) => { (option as HTMLOptionElement).value = item.id; text(option, item.name); });
        value(select, chosen[id] || '');
      });
    }
  };
}
