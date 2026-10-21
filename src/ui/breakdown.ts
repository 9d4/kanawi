/** Word-by-word breakdown of a sentence: each word with its reading and meaning, or what a particle or ending does. */
import { findNote, type NoteLanguage } from '../core/grammar-notes';
import type { Sentence, Word } from '../core/types';
import { h } from './dom';

export type Gloss = Record<string, string>;

const loaded = new Map<NoteLanguage, Promise<Gloss>>();

/** The word meanings of a language, fetched the first time a breakdown is opened. */
export function loadGloss(language: NoteLanguage): Promise<Gloss> {
  let promise = loaded.get(language);
  if (!promise) {
    promise = (language === 'ja' ? import('../data/gloss/ja.json') : import('../data/gloss/ko.json')).then((m) => m.default as Gloss);
    promise.catch(() => loaded.delete(language));
    loaded.set(language, promise);
  }
  return promise;
}

function meaningOf(word: Word, language: NoteLanguage, gloss: Gloss): string {
  if (word.kind) {
    // A particle or auxiliary is explained by its grammar note (ました by ます), never by a dictionary meaning of a look-alike noun.
    for (const text of [word.surface, word.lemma]) {
      const note = text ? findNote(language, { text, kind: word.kind, at: 0, len: 0 }) : null;
      if (note) return note.name;
    }
    return word.kind === 'particle' ? 'particle' : 'verb ending';
  }
  return gloss[word.lemma ?? word.surface] ?? '';
}

export function breakdown(sentence: Sentence, language: NoteLanguage, gloss: Gloss): HTMLElement | null {
  if (!sentence.words?.length) return null;
  return h(
    'ul',
    { class: 'breakdown', lang: language },
    ...sentence.words.map((word) => {
      const meaning = meaningOf(word, language, gloss);
      const kana = word.reading !== word.surface ? word.reading : '';
      return h(
        'li',
        { class: word.kind ? `bd-word kind-${word.kind}` : 'bd-word' },
        h('span', { class: 'bd-surface' }, word.surface),
        kana ? h('span', { class: 'bd-reading' }, kana) : null,
        word.lemma ? h('span', { class: 'bd-lemma' }, `form of ${word.lemma}`) : null,
        meaning ? h('span', { class: 'bd-meaning', lang: 'en' }, meaning) : null,
      );
    }),
  );
}
