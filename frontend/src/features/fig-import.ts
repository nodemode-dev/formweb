import { libraryMutate, request } from '../api';
import { element, keyed, text } from '../ui/dom';
import { label, t } from '../i18n';
import '../styles/fig-import.css';

/**
 * Import .fig file (issue #52). The person picks a .fig file; the service reads it and lists its pages with their
 * boards and layers, the variables and the pictures; the ticked pages come in as design board pages in one undo step.
 * FormWeb reads .fig files and never writes them. Everything is mounted once: the page rows are keyed and the summary
 * and note lines are fixed-height, so a review or an import changes text and ticks in place.
 */
export interface FigPage { id: string; name: string; boards: number; layers: number }
export interface FigReview { name: string; pages: FigPage[]; variables: number; collections: number; images: number; revision: number }
export interface FigResult { pages: string[]; assets: number; warnings: string[] }

type Hooks = { notify: (message: string, error?: boolean) => void; opened: (pages: string[]) => void };

const LIMIT = 60000;

export class FigImport {
  readonly element = element('div', 'fw-fig');
  private input = element('input');
  private summary = element('p', 'fw-fig-summary');
  private list = element('div', 'fw-fig-pages');
  private note = element('p', 'micro fw-fig-note');
  private file: File | null = null;
  private plan: FigReview | null = null;
  private picked = new Set<string>();
  private busy = false;

  constructor(private hooks: Hooks) {
    this.input.type = 'file';
    this.input.accept = '.fig';
    const pick = element('label', 'field full');
    const caption = element('span', 'field-label');
    label(caption, '.fig file');
    pick.append(caption, this.input);
    this.input.addEventListener('change', () => void this.choose(this.input.files?.[0] ?? null));
    this.element.append(pick, this.summary, this.list, this.note);
    this.reset();
  }

  reset(): void {
    this.file = null;
    this.plan = null;
    this.picked.clear();
    this.busy = false;
    this.input.value = '';
    this.input.disabled = false;
    text(this.summary, '');
    keyed(this.list, [], (page: FigPage) => page.id, () => element('label'), () => undefined);
    text(this.note, t('Pages, frames, shapes, text, images, vectors, variables and prototype links come in as design board pages. FormWeb does not write .fig files.'));
  }

  ready(): boolean {
    return !this.busy && !!this.plan && this.picked.size > 0;
  }

  private async choose(file: File | null): Promise<void> {
    this.plan = null;
    this.picked.clear();
    this.file = file;
    if (!file) return this.reset();
    this.busy = true;
    text(this.note, t('Reading {0}...', [file.name]));
    try {
      const plan = await request<FigReview>('/api/library/import-fig/review', file);
      if (this.file !== file) return;
      this.plan = plan;
      plan.pages.forEach(page => this.picked.add(page.id));
      this.paint();
    } catch (error) {
      if (this.file !== file) return;
      text(this.summary, '');
      keyed(this.list, [], (page: FigPage) => page.id, () => element('label'), () => undefined);
      text(this.note, error instanceof Error ? error.message : String(error));
    } finally {
      if (this.file === file) this.busy = false;
    }
  }

  private paint(): void {
    const plan = this.plan;
    if (!plan) return;
    text(this.summary, t('{0} variables in {1} collections, {2} images.', [plan.variables, plan.collections, plan.images]));
    keyed(this.list, plan.pages, page => page.id, page => {
      const row = element('label', 'fw-fig-page');
      const box = element('input');
      box.type = 'checkbox';
      box.addEventListener('change', () => { if (box.checked) this.picked.add(page.id); else this.picked.delete(page.id); this.count(); });
      row.append(box, element('span', 'fw-fig-name'), element('span', 'fw-fig-meta'));
      return row;
    }, (row, page) => {
      const box = row.children[0] as HTMLInputElement;
      if (box.checked !== this.picked.has(page.id)) box.checked = this.picked.has(page.id);
      text(row.children[1] as HTMLElement, page.name);
      text(row.children[2] as HTMLElement, t('{0} boards, {1} layers', [page.boards, page.layers]));
    });
    this.count();
  }

  private count(): void {
    const plan = this.plan;
    if (!plan) return;
    const layers = plan.pages.filter(page => this.picked.has(page.id)).reduce((sum, page) => sum + page.layers, 0);
    text(this.note, !this.picked.size ? t('Tick at least one page to import.')
      : layers > LIMIT ? t('The ticked pages hold {0} layers; one import brings at most 4,000, so the last ones will be left out. Tick fewer pages to bring them all.', [layers])
        : t('Each ticked page becomes a design board page. Import is one undo step.'));
  }

  async submit(): Promise<void> {
    const plan = this.plan, file = this.file;
    if (!this.ready() || !plan || !file) throw new Error(t('Choose a .fig file and tick at least one page first.'));
    this.busy = true;
    this.input.disabled = true;
    text(this.note, t('Importing...'));
    try {
      const query = `?pages=${encodeURIComponent([...this.picked].join(','))}&revision=${encodeURIComponent(String(plan.revision))}`;
      const result = await libraryMutate<FigResult>('/api/library/import-fig' + query, file);
      const made = result.pages || [];
      const message = made.length === 1 ? t('1 page imported from {0}.', [file.name]) : t('{0} pages imported from {1}.', [made.length, file.name]);
      this.hooks.notify([message, ...(result.warnings || []).slice(0, 3)].join(' '));
      this.hooks.opened(made);
    } finally {
      this.busy = false;
      this.input.disabled = false;
    }
  }
}
