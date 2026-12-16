import type { DockAppTab } from './dock/adapter';
import { element, keyed, text } from './ui/dom';
import { termuxAllow, termuxCheck, termuxRun } from './ui/android';

const ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M7 10l3 2-3 2M12 15h5"/></svg>';

function plain(label: string): HTMLButtonElement {
  const node = element('button', 'fw-dock-btn', label);
  node.type = 'button';
  return node;
}

export function termuxTab(): DockAppTab {
  return {
    id: 'termux',
    label: 'Termux agents',
    icon: ICON,
    mount(host) {
      const root = element('div', 'fw-dock-sessions');
      const say = element('p', 'fw-dock-note', 'Asking Termux which agents it has.');
      say.setAttribute('aria-live', 'polite');
      const steps = element('ol', 'fw-termux-steps');
      steps.hidden = true;
      const agents = element('div', 'fw-dock-sessions-row');
      const allow = plain('Allow');
      allow.hidden = true;
      const again = plain('Check again');
      const foot = element('div', 'fw-dock-sessions-row');
      foot.append(allow, again);
      root.append(say, steps, agents, foot);
      host.append(root);
      const check = async (): Promise<void> => {
        text(say, 'Asking Termux which agents it has.');
        const state = await termuxCheck();
        if (allow.hidden !== (!state.installed || state.permitted)) allow.hidden = !state.installed || state.permitted;
        if (steps.hidden !== !state.steps.length) steps.hidden = !state.steps.length;
        keyed(steps, state.steps, step => step, () => element('li'), (node, step) => text(node, step));
        keyed(agents, state.agents, agent => agent.id, agent => {
          const start = plain('');
          start.addEventListener('click', () => void termuxRun(agent.id).then(ok => { if (!ok) text(say, `${agent.label} could not be started in Termux.`); }));
          return start;
        }, (node, agent) => text(node, `Start ${agent.label}`));
        if (!state.installed) text(say, 'Claude Code, Codex, OpenCode and Grok Build run on this device inside Termux. Install Termux from F-Droid or GitHub, then check again.');
        else if (!state.answered) text(say, state.note || 'Termux did not answer. Two steps let FormWeb start agents in it:');
        else if (!state.agents.length) text(say, 'Termux has none of Claude Code, Codex, OpenCode or Grok Build yet. Install one in Termux, then check again.');
        else text(say, 'Each agent starts in a new Termux session and asks you to sign in the first time. To give it FormWeb\'s tools, add FormWeb\'s MCP address from Agent Connect to the agent.');
      };
      allow.addEventListener('click', () => void termuxAllow().then(() => check()));
      again.addEventListener('click', () => void check());
      void check();
      return () => root.remove();
    },
  };
}
