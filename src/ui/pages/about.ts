import { jamoRoman } from '../../core/hangul';
import { SINGLE } from '../../core/kana';
import { GOJUON, HANGUL_CONSONANTS, HANGUL_VOWELS } from '../../data/grid';
import { h, type Page } from '../dom';
import { kanaGrid } from '../kanagrid';

const SHORTCUTS: Array<[string, string]> = [
  ['tab, then enter', 'restart the test'],
  ['esc', 'open the command line (themes, modes, pages)'],
  ['backspace', 'clear the letters you typed, then step back to a kana you got wrong (correct ones stay)'],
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
      'kanawi is a typing trainer for reading hiragana, katakana and Hangul. You see Japanese written in kana and type it as plain romaji, with no Japanese input method needed. Sentences come from real example sentences, so you learn words while you build speed.',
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
    h('h2', {}, 'korean (hangul)'),
    h(
      'p',
      {},
      'Pick korean in the options bar. Each syllable block is typed as its romanization (Revised Romanization). 한 is han, 국 is guk, 어 is eo, 으 is eu, 의 is ui. A letter at the start of a syllable and at the end can sound different, so ㄱ is g at the start and k at the end. The letter name is also accepted at the end, so 학 can be hak or hag, and 앗 can be at or as.',
    ),
    h('h3', {}, 'consonants'),
    kanaGrid(HANGUL_CONSONANTS, 'hiragana', (j) => ({ sub: jamoRoman(j) })),
    h('h3', {}, 'vowels'),
    kanaGrid(HANGUL_VOWELS, 'hiragana', (j) => ({ sub: jamoRoman(j) })),
    h('h2', {}, 'credits'),
    h(
      'p',
      {},
      'Sentences and translations come from Tatoeba (CC BY 2.0 FR). Japanese word meanings come from JMdict (EDRDG, CC BY-SA 4.0) and Korean ones from the English Wiktionary (CC BY-SA 4.0). The practice fonts are open source (SIL Open Font License). The design is inspired by Monkeytype. kanawi is free and open source.',
    ),
    h(
      'div',
      { class: 'links' },
      h('a', { href: 'https://tatoeba.org', rel: 'noopener' }, 'Tatoeba, the sentence source'),
      h('a', { href: 'https://www.edrdg.org/jmdict/edict_doc.html', rel: 'noopener' }, 'JMdict, Japanese word meanings'),
      h('a', { href: 'https://kaikki.org/dictionary/Korean/', rel: 'noopener' }, 'Wiktionary via kaikki.org, Korean word meanings'),
      h('a', { href: './fonts/LICENSES.txt', rel: 'noopener' }, 'Font credits and licence'),
      h('a', { href: 'https://monkeytype.com', rel: 'noopener' }, 'Monkeytype, the inspiration'),
    ),
  );
  return { el, destroy() {} };
}
