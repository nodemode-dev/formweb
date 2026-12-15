import { request, requestBlob } from '../api';

type Form = 'desktop' | 'tablet' | 'phone';
interface Platform { os: string; form: Form; keyboard?: boolean }
interface Bridge {
  save(token: string, name: string, mime: string, base64: string): void;
  termuxState(): string;
  termuxAllow(token: string): void;
  termuxCheck(token: string): void;
  termuxRun(token: string, id: string): void;
}
export interface TermuxAgent { id: string; program: string; label: string }
export interface TermuxState { installed: boolean; permitted: boolean; answered: boolean; agents: TermuxAgent[]; steps: string[]; note: string }

const FORMS: Form[] = ['desktop', 'tablet', 'phone'];
const waiting = new Map<string, (label: string) => void>();
let serial = 0;

const platform = (): Platform | undefined => (window as unknown as { __FORM_PLATFORM__?: Platform }).__FORM_PLATFORM__;
const bridge = (): Bridge | undefined => (window as unknown as { FormwebAndroid?: Bridge }).FormwebAndroid;
export const onAndroid = (): boolean => platform()?.os === 'android';
export const androidForm = (): Form | '' => (onAndroid() ? platform()?.form ?? 'tablet' : '');

(window as unknown as { __formwebAndroidDone?: (token: string, label: string) => void }).__formwebAndroidDone = (token, label) => {
  const done = waiting.get(token);
  waiting.delete(token);
  done?.(label);
};

function ask(call: (token: string) => void): Promise<string> {
  const token = `t${++serial}`;
  return new Promise(resolve => { waiting.set(token, resolve); call(token); });
}

function applyForm(): void {
  const root = document.documentElement;
  const form = androidForm();
  if (root.classList.contains('fw-android') !== !!form) root.classList.toggle('fw-android', !!form);
  for (const name of FORMS) if (root.classList.contains(`fw-form-${name}`) !== (form === name)) root.classList.toggle(`fw-form-${name}`, form === name);
}

async function base64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let out = '';
  for (let at = 0; at < bytes.length; at += 0x8000) out += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(out);
}

async function saveLink(link: HTMLAnchorElement, say: (message: string, error?: boolean) => void): Promise<void> {
  const shell = bridge();
  if (!shell) return;
  try {
    const blob = await (await fetch(link.href)).blob();
    const name = link.download || 'FormWeb download';
    const data = await base64(blob);
    const saved = await ask(token => shell.save(token, name, blob.type, data));
    say(saved ? `Saved ${saved}.` : 'Nothing was saved.');
  } catch (error) {
    say(error instanceof Error ? error.message : String(error), true);
  }
}

export function startAndroid(open: (file: Blob) => Promise<void>, say: (message: string, error?: boolean) => void): void {
  if (!onAndroid()) return;
  applyForm();
  window.addEventListener('form-platform', applyForm);
  document.addEventListener('click', event => {
    const link = (event.target as Element | null)?.closest?.('a[download]') as HTMLAnchorElement | null;
    if (!link || !/^(blob|data):/.test(link.href)) return;
    event.preventDefault();
    void saveLink(link, say);
  }, true);
  (window as unknown as { __formwebOpen?: (names: string[]) => void }).__formwebOpen = names => {
    void (async () => {
      for (const name of names) {
        try {
          await request<unknown>('/api/system');
          await open((await requestBlob(`/api/android/opened/${encodeURIComponent(name)}`)).blob);
        } catch (error) {
          say(error instanceof Error ? error.message : String(error), true);
        }
      }
    })();
  };
}

export async function termuxCheck(): Promise<TermuxState> {
  const shell = bridge();
  if (!shell) return { installed: false, permitted: false, answered: false, agents: [], steps: [], note: '' };
  const said = await ask(token => shell.termuxCheck(token));
  try { return JSON.parse(said) as TermuxState; } catch { return { installed: true, permitted: false, answered: false, agents: [], steps: [], note: 'Termux did not answer.' }; }
}

export async function termuxAllow(): Promise<boolean> {
  const shell = bridge();
  return shell ? (await ask(token => shell.termuxAllow(token))) === 'yes' : false;
}

export async function termuxRun(id: string): Promise<boolean> {
  const shell = bridge();
  return shell ? (await ask(token => shell.termuxRun(token, id))) === 'ok' : false;
}
