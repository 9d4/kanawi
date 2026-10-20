import { SINGLE } from '../../core/kana';
import { GOJUON } from '../../data/grid';
import { h, type Page } from '../dom';
import { kanaGrid } from '../kanagrid';

const SHORTCUTS: Array<[string, string]> = [
  ['tab, then enter', 'restart the test'],
  ['esc', 'open the command line (themes, modes, pages)'],
  ['backspace', 'clear the letters you typed, then step back a kana'],
  ['enter', 'next test, when results are showing'],
];

export function aboutPage(): Page {
  const romaji = (kana: string): { sub: string } => ({ sub: SINGLE[kana]?.[0] ?? '' });
  const el = h(
    'section',
    { class: 'about' },
    h('h2', {}, 'what is this'),
    h(
      'p',
      {},
      'kanawi is a typing trainer for reading hiragana and katakana. You see Japanese written in kana and type it as plain romaji, with no Japanese input method needed. Sentences come from real example sentences, so you learn words while you build speed.',
    ),
    h('h2', {}, 'how to play'),
    h(
      'p',
      {},
      'Turn your Japanese input method off, then type the romaji for each kana. For example か is ka, し is shi or si, ん is nn, and a small っ doubles the next consonant (きって is kitte). A long vowel mark ー is the minus key.',
    ),
    h('h2', {}, 'shortcuts'),
    h('dl', {}, ...SHORTCUTS.flatMap(([k, v]) => [h('dt', {}, h('kbd', {}, k)), h('dd', {}, v)])),
    h('h2', {}, 'hiragana and romaji'),
    kanaGrid(GOJUON, 'hiragana', romaji),
    h('h2', {}, 'credits'),
    h(
      'p',
      {},
      'Sentences and translations come from Tatoeba (CC BY 2.0 FR). The design is inspired by Monkeytype. kanawi is free and open source.',
    ),
    h(
      'div',
      { class: 'links' },
      h('a', { href: 'https://tatoeba.org', rel: 'noopener' }, 'Tatoeba, the sentence source'),
      h('a', { href: 'https://monkeytype.com', rel: 'noopener' }, 'Monkeytype, the inspiration'),
    ),
  );
  return { el, destroy() {} };
}
