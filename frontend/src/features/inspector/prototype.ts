import { commands as apply, state } from '../../api';
import { commands as registry } from '../../commands/registry';
import { element, keyed, text, value } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { label, labelAttr } from '../../i18n';
import type { EditorState, Page, Site, SiteNode } from '../../types';
import type { InspectorContext } from './context';
import { buttonOf, labeled } from './labeled';
import { boardIds, isBoardPage } from '../boards';
import { ACTIONS, TRANSITIONS, TRIGGERS, boardOf, boardsCommand, readBoards, type Action, type Flow, type Transition, type Trigger } from '../prototype';

/**
 * Prototype (issue #52), in the Motion tab of an element on a design board page: its flows, one row each (trigger,
 * delay, action, target board, transition, duration), Add interaction, Starting board for a board, and Play. Every
 * change rewrites the boards group in one extension.set, queued so quick edits read the state the last one left.
 */
export interface PrototypeHandle { update(next: EditorState, node: SiteNode): void }

type Row = { index: number; flow: Flow };

function fieldWith(english: string, control: HTMLElement): HTMLElement {
  const wrapper = element('label', 'field');
  const head = element('span', 'field-label');
  label(head, english);
  wrapper.append(head, control);
  return wrapper;
}

function choices(select: HTMLSelectElement, items: { id: string; name: string; en?: string }[]): void {
  keyed(select, items, item => item.id || '-', () => element('option'), (option, item) => {
    (option as HTMLOptionElement).value = item.id;
    if (item.en) label(option, item.en); else text(option, item.name);
  });
}

export function installPrototype(ctx: InspectorContext): PrototypeHandle {
  const block = ctx.section(ctx.panes.motion, 'Prototype');
  const startRow = element('label', 'fw-flow-start');
  const start = element('input');
  start.type = 'checkbox';
  startRow.append(start, labeled('span', '', 'Starting board'));
  const list = element('div', 'fw-flows');
  const empty = labeled('p', 'micro', 'No interactions yet. Add one to go to another board, open a board as an overlay, close it or go back when this element is clicked, hovered or shown.');
  const actions = element('div', 'fw-flow-actions');
  actions.append(buttonOf(ctx, 'Add interaction', 'plus', () => edit(flows => { flows.push(fresh()); })), buttonOf(ctx, 'Play prototype', 'bolt', () => registry.run('prototype.play')));
  block.append(startRow, list, empty, actions);
  let site: Site | null = null, page: Page | null = null, nodeId = '', queue: Promise<void> = Promise.resolve();

  function fresh(): Flow {
    const boards = site && page ? boardIds(site, page) : [];
    const own = site && page ? boardOf(site, page, nodeId) : '';
    const target = boards.find(id => id !== own) || boards[0];
    return target ? { trigger: 'click', action: 'board', target, transition: 'dissolve', duration: 300, easing: 'ease-out' } : { trigger: 'click', action: 'back' };
  }

  function edit(change: (flows: Flow[]) => void, starting?: boolean): void {
    const id = nodeId, pageId = page?.id ?? '';
    queue = queue.then(() => ctx.run(async () => {
      const group = readBoards(state().site);
      const flows = group.flows![id] ? [...group.flows![id]] : [];
      change(flows);
      if (flows.length) group.flows![id] = flows; else delete group.flows![id];
      if (starting !== undefined) { if (starting) group.starts![pageId] = id; else if (group.starts![pageId] === id) delete group.starts![pageId]; }
      await apply([boardsCommand(group)]);
    }));
  }

  function siblingsOf(id: string): { id: string; name: string }[] {
    if (!site) return [];
    const nodes = site.nodes;
    const holder = Object.values(nodes).find(each => each.children.includes(id));
    return (holder?.children || []).filter(each => each !== id).map(each => ({ id: each, name: nodes[each]?.name || each }));
  }

  start.addEventListener('change', () => { const on = start.checked; edit(() => undefined, on); });

  return {
    update(next, node) {
      site = next.site;
      nodeId = node.id;
      page = next.site.pages.find(p => isBoardPage(next.site, p.id) && !!boardOf(next.site, p, node.id)) ?? null;
      block.hidden = !page;
      if (!page) return;
      const group = readBoards(site);
      const boards = boardIds(site, page);
      startRow.hidden = !boards.includes(node.id);
      start.checked = group.starts?.[page.id] === node.id || (!group.starts?.[page.id] && boards[0] === node.id);
      const flows = group.flows?.[node.id] || [];
      empty.hidden = flows.length > 0;
      const boardChoices = boards.map(id => ({ id, name: next.site.nodes[id]?.name || id }));
      const swapChoices = siblingsOf(node.id);
      keyed(list, flows.map((flow, index): Row => ({ index, flow })), row => String(row.index), row => {
        const card = element('div', 'fw-flow');
        const trigger = element('select'), delay = element('input'), action = element('select'), target = element('select'), transition = element('select'), duration = element('input');
        delay.type = duration.type = 'number';
        delay.min = duration.min = '0';
        delay.max = '60000';
        duration.max = '5000';
        delay.step = duration.step = '50';
        choices(trigger, TRIGGERS.map(([id, en]) => ({ id, name: en, en })));
        choices(action, ACTIONS.map(([id, en]) => ({ id, name: en, en })));
        choices(transition, TRANSITIONS.map(([id, en]) => ({ id, name: en, en })));
        const at = (): number => Number(card.dataset.key);
        const set = (patch: (flow: Flow) => void): void => edit(flowsNow => { const flow = flowsNow[at()]; if (flow) patch(flow); });
        trigger.addEventListener('change', () => { const chosen = trigger.value as Trigger; set(flow => { flow.trigger = chosen; if (chosen === 'delay') flow.delay = flow.delay ?? 1000; else delete flow.delay; }); });
        delay.addEventListener('change', () => { const ms = Math.min(60000, Math.max(0, Math.round(Number(delay.value) || 0))); set(flow => { flow.delay = ms; }); });
        action.addEventListener('change', () => { const chosen = action.value as Action; const first = target.options[0]?.value; const sibling = siblingsOf(nodeId)[0]?.id, board = fresh().target; set(flow => { const was = flow.action; flow.action = chosen; if (chosen === 'swap') flow.target = was === 'swap' ? flow.target : sibling; else if (chosen === 'board' || chosen === 'overlay') flow.target = was === 'swap' ? board : flow.target || first; else delete flow.target; if (!flow.target) delete flow.target; }); });
        target.addEventListener('change', () => { const chosen = target.value; set(flow => { flow.target = chosen; }); });
        transition.addEventListener('change', () => { const chosen = transition.value as Transition; set(flow => { flow.transition = chosen; }); });
        duration.addEventListener('change', () => { const ms = Math.min(5000, Math.max(0, Math.round(Number(duration.value) || 0))); set(flow => { flow.duration = ms; }); });
        const remove = element('button', 'fw-flow-remove');
        remove.type = 'button';
        remove.append(icon('trash'));
        labelAttr(remove, 'title', 'Remove interaction');
        labelAttr(remove, 'aria-label', 'Remove interaction');
        remove.addEventListener('click', () => edit(flowsNow => { flowsNow.splice(at(), 1); }));
        card.append(fieldWith('Trigger', trigger), fieldWith('Delay (ms)', delay), remove, fieldWith('Action', action), fieldWith('Board', target), element('span'), fieldWith('Transition', transition), fieldWith('Duration (ms)', duration));
        return card;
      }, (card, row) => {
        const [trigger, delay, , action, target, , transition, duration] = [...card.children] as HTMLElement[];
        const pick = (wrapper: HTMLElement): HTMLSelectElement | HTMLInputElement => wrapper.lastElementChild as HTMLSelectElement | HTMLInputElement;
        value(pick(trigger), row.flow.trigger);
        delay.hidden = row.flow.trigger !== 'delay';
        value(pick(delay), String(row.flow.delay ?? 1000));
        value(pick(action), row.flow.action);
        const swaps = row.flow.action === 'swap';
        const goes = swaps || row.flow.action === 'board' || row.flow.action === 'overlay';
        target.hidden = !goes;
        label(target.firstElementChild as HTMLElement, swaps ? 'Element' : 'Board');
        choices(pick(target) as HTMLSelectElement, swaps ? swapChoices : boardChoices);
        value(pick(target), row.flow.target ?? '');
        transition.hidden = row.flow.action === 'close';
        duration.hidden = row.flow.action === 'close' || (row.flow.transition ?? 'instant') === 'instant';
        value(pick(transition), row.flow.transition ?? 'instant');
        value(pick(duration), String(row.flow.duration ?? 300));
      });
    }
  };
}
