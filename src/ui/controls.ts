import { h } from './dom';

/** A row of mutually exclusive buttons, like Monkeytype's config pills. */
export function segmented<T extends string | number>(
  values: readonly T[],
  current: T,
  onPick: (v: T) => void,
  label: (v: T) => string = String,
  name?: string,
): HTMLElement {
  const group = h('div', { class: 'seg', role: 'group', 'aria-label': name, title: name });
  for (const v of values) {
    group.append(
      h(
        'button',
        { type: 'button', class: v === current ? 'on' : '', 'aria-pressed': String(v === current), onClick: () => onPick(v) },
        label(v),
      ),
    );
  }
  return group;
}

export function field(title: string, hint: string | undefined, control: HTMLElement): HTMLElement {
  return h(
    'div',
    { class: 'field' },
    h('div', { class: 'field-text' }, h('strong', {}, title), hint ? h('span', {}, hint) : null),
    control,
  );
}
