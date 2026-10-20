import { toKatakana } from '../core/kana';
import { h } from './dom';

/** Renders a kana chart. `cell` customises each tile (heatmap colors, romaji labels). */
export function kanaGrid(
  rows: readonly string[][],
  script: 'hiragana' | 'katakana',
  cell: (kana: string) => { sub?: string; style?: string; title?: string; cls?: string },
): HTMLElement {
  const grid = h('div', { class: 'kgrid', style: `--cols:${rows[0]?.length ?? 5}` });
  for (const row of rows) {
    for (const hira of row) {
      if (!hira) {
        grid.append(h('div', { class: 'kcell empty' }));
        continue;
      }
      const kana = script === 'katakana' ? toKatakana(hira) : hira;
      const { sub, style, title, cls } = cell(kana);
      grid.append(
        h(
          'div',
          { class: cls ? `kcell ${cls}` : 'kcell', style, title },
          h('span', { class: 'k' }, kana),
          sub ? h('span', { class: 's' }, sub) : null,
        ),
      );
    }
  }
  return grid;
}
