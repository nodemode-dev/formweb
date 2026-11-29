import { requestBlob } from '../api';
import { element } from '../ui/dom';
import '../styles/third-party-notices.css';

const FAILED = 'The notices could not be loaded. THIRD-PARTY-NOTICES.txt beside the app holds the same text.';
type Fetch = () => Promise<string>;

async function noticesText(): Promise<string> {
  const { blob } = await requestBlob('/api/notices');
  return blob.text();
}

/** Settings > About: FormWeb's own licence line and a closed "Third-party notices" list that loads the full licence
 * texts of everything the build ships from /api/notices the first time it is opened. */
export function aboutRows(load: Fetch = noticesText): HTMLElement {
  const rows = element('div', 'fw-about');
  rows.append(element('p', 'micro', 'FormWeb is licensed under the Apache License 2.0. Copyright 2026 NodeAgentc, Inc. LICENSES.md beside the app lists every third-party component and why it is there.'));
  const text = element('pre', 'fw-about-notices-text', 'Loading the notices...');
  text.tabIndex = 0;
  text.dataset.noI18n = '';
  const section = element('details', 'fw-about-notices');
  section.append(element('summary', '', 'Third-party notices'), text);
  let asked = false;
  section.addEventListener('toggle', () => {
    if (!section.open || asked) return;
    asked = true;
    load()
      .then(body => { text.textContent = body; })
      .catch(() => { asked = false; text.textContent = FAILED; });
  });
  rows.append(section);
  return rows;
}
