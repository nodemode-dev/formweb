import { describe, expect, it } from 'vitest';
import { aboutRows } from '../../../src/features/third-party-notices';

function open(rows: HTMLElement): HTMLDetailsElement {
  const section = rows.querySelector('details') as HTMLDetailsElement;
  section.open = true;
  section.dispatchEvent(new Event('toggle'));
  return section;
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('Settings > About third-party notices', () => {
  it('stays closed and asks for nothing until it is opened, then shows the text once', async () => {
    let asked = 0;
    const rows = aboutRows(async () => { asked += 1; return 'python: fastapi 0.143.0\nLicence: MIT'; });
    expect(rows.querySelector('summary')?.textContent).toBe('Third-party notices');
    expect((rows.querySelector('details') as HTMLDetailsElement).open).toBe(false);
    expect(asked).toBe(0);
    const section = open(rows);
    await settle();
    expect(section.querySelector('pre')?.textContent).toBe('python: fastapi 0.143.0\nLicence: MIT');
    section.open = false;
    section.dispatchEvent(new Event('toggle'));
    open(rows);
    await settle();
    expect(asked).toBe(1);
  });

  it('says where the same text is when the engine cannot send it, and asks again on the next opening', async () => {
    let asked = 0;
    const rows = aboutRows(async () => { asked += 1; throw new Error('404'); });
    const section = open(rows);
    await settle();
    expect(section.querySelector('pre')?.textContent).toContain('THIRD-PARTY-NOTICES.txt beside the app');
    section.open = false;
    section.dispatchEvent(new Event('toggle'));
    open(rows);
    await settle();
    expect(asked).toBe(2);
  });

  it('names FormWeb\'s own licence and the ledger', () => {
    expect(aboutRows(async () => '').textContent).toContain('Apache License 2.0');
    expect(aboutRows(async () => '').textContent).toContain('LICENSES.md');
  });
});
