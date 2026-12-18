export const SVG_INPUT_LIMIT = 2 * 1024 * 1024;

const BLOCKED = new Set(['script', 'foreignobject', 'iframe', 'embed', 'object', 'image', 'feimage', 'audio', 'video', 'canvas', 'handler', 'listener', 'discard', 'a']);
const ANIMATION = new Set(['set', 'animate', 'animatemotion', 'animatetransform', 'animatecolor']);
const LINKED = new Set(['href', 'src', 'action', 'formaction', 'data', 'base', 'externalresourcesrequired']);

function riskyAnimation(node: Element): boolean {
  const target = (node.getAttribute('attributeName') || '').toLowerCase().replace(/^[a-z]+:/, '');
  return LINKED.has(target) || target.startsWith('on') || target === 'style';
}

export interface CleanSvg { svg: string; removed: number; width: number; height: number; viewBox: [number, number, number, number] }

export function unsafeValue(value: string): boolean {
  const lower = value.toLowerCase();
  return lower.includes('javascript:') || lower.includes('vbscript:') || lower.includes('@import') || /url\((?!#)/i.test(value) || /expression\s*\(/i.test(value);
}

const UNITS: Record<string, number> = { '': 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };

export function svgLength(value: string | null): number | null {
  const match = /^\s*([0-9]*\.?[0-9]+(?:e[+-]?\d+)?)\s*(px|pt|pc|mm|cm|in)?\s*$/i.exec(value || '');
  if (!match) return null;
  const n = parseFloat(match[1]) * UNITS[(match[2] || '').toLowerCase()];
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function svgFrame(root: Element): { width: number; height: number; viewBox: [number, number, number, number]; aspect: string } {
  const vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  const box = vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0 ? vb as [number, number, number, number] : null;
  let width = svgLength(root.getAttribute('width')), height = svgLength(root.getAttribute('height'));
  if (box) {
    if (width && !height) height = width * box[3] / box[2];
    else if (height && !width) width = height * box[2] / box[3];
  }
  width ??= box ? box[2] : 300;
  height ??= box ? box[3] : 150;
  return { width, height, viewBox: box ?? [0, 0, width, height], aspect: (root.getAttribute('preserveAspectRatio') || '').trim() };
}

export function sanitizeSvg(input: string): CleanSvg {
  if (input.length > SVG_INPUT_LIMIT) throw new Error('SVG files must be 2 MiB or smaller.');
  const text = input.replace(/^\uFEFF/, '').replace(/<!DOCTYPE[^[>]*>/i, '');
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('SVG may not contain a DOCTYPE or entities.');
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.localName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('Not a valid SVG document.');
  let removed = 0;
  const clean = (el: Element): void => {
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const node = child as Element;
        const name = node.localName.toLowerCase();
        if (BLOCKED.has(name) || (ANIMATION.has(name) && riskyAnimation(node)) || (name === 'style' && unsafeValue(node.textContent || '')) || (node.namespaceURI && node.namespaceURI !== 'http://www.w3.org/2000/svg')) {
          if (name === 'a') node.replaceWith(...Array.from(node.childNodes));
          else node.remove();
          removed++;
          if (name === 'a') return clean(el);
          continue;
        }
        clean(node);
      } else if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) {
        if (unsafeValue(child.textContent || '')) { child.remove(); removed++; }
      } else {
        child.remove();
        if (child.nodeType !== Node.COMMENT_NODE) removed++;
      }
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.localName.toLowerCase();
      const linked = LINKED.has(name) && !attr.value.trim().startsWith('#');
      if (name.startsWith('on') || linked || unsafeValue(attr.value)) { el.removeAttributeNode(attr); removed++; }
    }
  };
  clean(root);
  const frame = svgFrame(root);
  if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return { svg: new XMLSerializer().serializeToString(root), removed, width: frame.width, height: frame.height, viewBox: frame.viewBox };
}

export function looksLikeSvg(text: string): boolean {
  return /^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(text.slice(0, 4096));
}
