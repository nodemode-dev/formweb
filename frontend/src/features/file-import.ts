import { upload } from '../api';
import { t } from '../i18n';
import { SVG_INPUT_LIMIT, sanitizeSvg, type CleanSvg } from '../vector/sanitize';
import { importSvg } from '../vector/svg';

export type ImportKind = 'svg' | 'image' | 'convert' | 'font' | 'other-font' | 'project' | 'fig' | 'html';
export interface PendingSvg { name: string; clean: CleanSvg; shapes: number }
export interface ImportedImage { url: string; name: string; width: number; height: number }
export interface FontFace { family: string; weight: string; style: 'normal' | 'italic' }

export interface ImportHooks {
  ready(): boolean;
  run(action: () => unknown): void;
  status(message: string, error?: boolean): void;
  over(on: boolean): void;
  chooseSvg(files: PendingSvg[]): void;
  insertImage(image: ImportedImage): Promise<void>;
  addFont(url: string, face: FontFace): Promise<void>;
  openProject(file: File): Promise<void>;
  openFig(file: File): void;
}

export const IMPORT_ACCEPT = '.svg,image/svg+xml,image/png,image/jpeg,image/webp,image/gif,.avif,image/avif,.bmp,image/bmp,.ico,image/x-icon,image/vnd.microsoft.icon,.woff2,font/woff2';
const STORED = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const PHOTO = /\.(avif|heic|heif|jxl)$/i;
const MAX_FILES = 20;
const IMAGE_BYTES = 8 * 1024 * 1024;

export function importKind(file: File): ImportKind | null {
  const name = file.name.toLowerCase(), type = file.type.toLowerCase();
  if (type === 'image/svg+xml' || name.endsWith('.svg')) return 'svg';
  if (STORED.has(type)) return 'image';
  if (type.startsWith('image/') || /\.(avif|bmp|ico|tiff?|heic|heif|jxl)$/.test(name)) return 'convert';
  if (type === 'font/woff2' || name.endsWith('.woff2')) return 'font';
  if (/\.(ttf|otf|woff)$/.test(name) || type.startsWith('font/')) return 'other-font';
  if (/\.(fweb|fpub)$/.test(name)) return 'project';
  if (name.endsWith('.fig')) return 'fig';
  if (/\.(html?|zip)$/.test(name)) return 'html';
  return null;
}

const baseName = (name: string): string => name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Imported file';

const WEIGHTS: [RegExp, string][] = [
  [/hairline|thin/i, '100'], [/(extra|ultra)-?light/i, '200'], [/semi-?bold|demi-?bold/i, '600'], [/(extra|ultra)-?bold/i, '800'],
  [/black|heavy/i, '900'], [/light/i, '300'], [/bold/i, '700'], [/medium/i, '500']
];
const STYLE_WORD = /^(?:regular|normal|book|italic|oblique|variable|vf|thin|hairline|[1-9]00|(?:extra|ultra|semi|demi)?-?(?:light|bold)|medium|black|heavy)+$/i;

export function fontFace(fileName: string): FontFace {
  const base = fileName.replace(/\.woff2$/i, '').replace(/\[[^\]]*\]/g, '').trim();
  const cut = Math.max(base.lastIndexOf('-'), base.lastIndexOf('_'));
  const tail = cut > 0 && STYLE_WORD.test(base.slice(cut + 1)) ? base.slice(cut + 1) : '';
  const family = (tail ? base.slice(0, cut) : base).replace(/[_]+/g, ' ').replace(/["'{};\\]/g, '').trim().slice(0, 64) || 'Imported font';
  const variable = /variable|\bvf\b|\[/i.test(fileName);
  const weight = /[1-9]00/.exec(tail)?.[0] ?? WEIGHTS.find(([pattern]) => pattern.test(tail))?.[1] ?? (variable ? '100 900' : '400');
  return { family, weight, style: /italic|oblique/i.test(tail) ? 'italic' : 'normal' };
}

function encode(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

export async function storableImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error(t('This browser cannot read the image {0}.', [file.name])); }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
    const want = PHOTO.test(file.name) || /avif|heic|heif|jxl/.test(file.type) ? 'image/webp' : 'image/png';
    let blob = await encode(canvas, want, 0.92);
    if (!blob || blob.type !== want) blob = await encode(canvas, 'image/png');
    if (blob && blob.size > IMAGE_BYTES) { const smaller = await encode(canvas, 'image/webp', 0.85); if (smaller?.type === 'image/webp' && smaller.size < blob.size) blob = smaller; }
    if (!blob) throw new Error(t('This browser cannot read the image {0}.', [file.name]));
    return new File([blob], `${baseName(file.name)}.${blob.type === 'image/webp' ? 'webp' : 'png'}`, { type: blob.type });
  } finally {
    bitmap.close();
  }
}

export class FileImport {
  private overTimer = 0;

  constructor(private hooks: ImportHooks) {}

  watch(doc: Document): void {
    const carries = (event: DragEvent): boolean => Array.from(event.dataTransfer?.types || []).includes('Files');
    doc.addEventListener('dragover', event => {
      if (!carries(event)) return;
      event.preventDefault();
      const ready = this.hooks.ready();
      if (event.dataTransfer) event.dataTransfer.dropEffect = ready ? 'copy' : 'none';
      if (!ready) return;
      this.hooks.over(true);
      window.clearTimeout(this.overTimer);
      this.overTimer = window.setTimeout(() => this.hooks.over(false), 200);
    });
    doc.addEventListener('drop', event => {
      if (!carries(event)) return;
      event.preventDefault();
      window.clearTimeout(this.overTimer);
      this.hooks.over(false);
      const files = Array.from(event.dataTransfer?.files || []);
      if (files.length && this.hooks.ready()) this.hooks.run(() => this.files(files));
    });
  }

  async files(list: File[]): Promise<void> {
    if (list.length > MAX_FILES) this.hooks.status(t('Only the first {0} files are imported at once.', [MAX_FILES]), true);
    const files = list.slice(0, MAX_FILES);
    const svgs: PendingSvg[] = [];
    let done = 0;
    for (const file of files) {
      const kind = importKind(file);
      if (kind === 'svg') {
        if (file.size > SVG_INPUT_LIMIT) throw new Error(t('SVG files must be 2 MiB or smaller.'));
        svgs.push(this.pending(await file.text(), baseName(file.name)));
      } else if (kind === 'image' || kind === 'convert') {
        await this.image(kind === 'image' ? file : await storableImage(file));
        done++;
      } else if (kind === 'font') {
        const asset = await upload(file);
        await this.hooks.addFont(asset.url, fontFace(file.name));
        done++;
      } else if (kind === 'project' || kind === 'fig') {
        if (files.length > 1) { this.hooks.status(t('Open {0} on its own: a project or .fig file is imported alone.', [file.name]), true); continue; }
        if (kind === 'project') await this.hooks.openProject(file);
        else this.hooks.openFig(file);
        return;
      } else if (kind === 'other-font') throw new Error(t('{0} is not a WOFF2 font. Convert TTF, OTF and WOFF fonts to WOFF2 first.', [file.name]));
      else if (kind === 'html') throw new Error(t('Use File > Import HTML files... or Import site from zip... for {0}.', [file.name]));
      else throw new Error(t('FormWeb cannot import {0}. It takes SVG, PNG, JPEG, WebP, GIF, AVIF, BMP and ICO images, WOFF2 fonts and .fweb, .fpub and .fig files.', [file.name]));
    }
    if (svgs.length) this.hooks.chooseSvg(svgs);
    else if (done > 1) this.hooks.status(t('{0} files imported.', [done]));
  }

  svgText(text: string, name: string): void {
    this.hooks.chooseSvg([this.pending(text, name)]);
  }

  private pending(text: string, name: string): PendingSvg {
    const clean = sanitizeSvg(text);
    let shapes = 0;
    try { shapes = importSvg(clean.svg).paths.length; } catch { shapes = 0; }
    return { name, clean, shapes };
  }

  private async image(file: File): Promise<void> {
    const bitmap = await createImageBitmap(file).catch(() => null);
    const size = bitmap ? { width: bitmap.width, height: bitmap.height } : { width: 0, height: 0 };
    bitmap?.close();
    if (!bitmap) throw new Error(t('This browser cannot read the image {0}.', [file.name]));
    const asset = await upload(file);
    await this.hooks.insertImage({ url: asset.url, name: baseName(file.name), ...size });
  }

  async svgAsImage(svg: PendingSvg): Promise<void> {
    const file = new File([svg.clean.svg], `${svg.name}.svg`, { type: 'image/svg+xml' });
    const asset = await upload(file);
    await this.hooks.insertImage({ url: asset.url, name: svg.name, width: Math.round(svg.clean.width), height: Math.round(svg.clean.height) });
  }
}
