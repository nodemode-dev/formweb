import { element } from './dom';
import { UI_SCALE_EVENT, UI_SCALE_MAX, UI_SCALE_MIN, UI_SCALE_PRESETS, readScale, setScale, syncScale } from './ui-scale';
import '../styles/interface-size.css';

export function interfaceSizeRows(): HTMLElement[] {
  const group = element('div', 'fw-seg fw-scale-presets');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Interface size');
  const buttons = UI_SCALE_PRESETS.map(scale => {
    const node = element('button', 'fw-seg-btn', `${Math.round(scale * 100)}%`);
    node.type = 'button';
    node.dataset.scale = String(scale);
    node.addEventListener('click', () => void setScale(scale));
    group.append(node);
    return node;
  });
  const custom = element('input', 'fw-scale-custom');
  custom.type = 'number';
  custom.min = String(UI_SCALE_MIN * 100);
  custom.max = String(UI_SCALE_MAX * 100);
  custom.step = '5';
  const row = element('label', 'field fw-scale-row');
  row.append(element('span', 'field-label', 'Custom size (50 to 200%)'), custom);
  const show = (scale: number): void => {
    for (const node of buttons) {
      const on = Number(node.dataset.scale) === scale;
      if (node.classList.contains('is-on') !== on) node.classList.toggle('is-on', on);
      if (node.getAttribute('aria-pressed') !== String(on)) node.setAttribute('aria-pressed', String(on));
    }
    const percent = String(Math.round(scale * 100));
    if (document.activeElement !== custom && custom.value !== percent) custom.value = percent;
  };
  custom.addEventListener('change', () => {
    const percent = Number(custom.value);
    if (Number.isFinite(percent) && custom.value !== '') void setScale(percent / 100);
    else show(readScale());
  });
  custom.addEventListener('blur', () => show(readScale()));
  document.addEventListener(UI_SCALE_EVENT, event => show((event as CustomEvent<{ scale: number }>).detail.scale));
  show(readScale());
  void syncScale().then(show);
  return [group, row];
}
