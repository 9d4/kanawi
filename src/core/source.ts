/** Chooses where test sentences come from: the sentence bank or generated drills. */
import { batchimDrill, hangulDrill, hiraganaDrill, katakanaDrill, weakDrill, weakHangulDrill, type Rng } from './drills';
import { toHiragana, toKatakana } from './kana';
import { PUNCTUATION, koreanWordsOf, wordsOf } from './words';
import { hasRuby, mapReadings, stripRuby } from './ruby';
import type { KanaStat, Sentence } from './types';

export type Language = 'ja' | 'ko';
export type Source = 'sentences' | 'hiragana' | 'katakana' | 'weak' | 'basic' | 'batchim';
export type Script = 'as-is' | 'hiragana' | 'katakana';

/** Compact bank entry: [kana, original with kanji and inline furigana (see ruby.ts), english, grammar marks (see grammar.ts), words (see words.ts)]. */
export type BankEntry = readonly [string, string, string, string?, string?];

/** The sentence without punctuation (and without trailing spaces), keeping its grammar marks lined up with the text. */
export function withoutPunctuation(
  kana: string,
  annotated: string,
  marks: string | undefined,
): { kana: string; annotated: string; marks?: string } {
  const chars = Array.from(kana);
  const letters = marks !== undefined && Array.from(marks).length === chars.length ? Array.from(marks) : null;
  let keep = chars.map((c) => !PUNCTUATION.test(c));
  let end = chars.length;
  while (end > 0 && (!keep[end - 1] || chars[end - 1] === ' ')) end--;
  keep = keep.map((k, i) => k && i < end);
  return {
    kana: chars.filter((_, i) => keep[i]).join(''),
    annotated: Array.from(annotated)
      .filter((c) => !PUNCTUATION.test(c))
      .join('')
      .trimEnd(),
    marks: letters ? letters.filter((_, i) => keep[i]).join('') : undefined,
  };
}

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

export function applyScript(text: string, script: Script): string {
  if (script === 'hiragana') return toHiragana(text);
  if (script === 'katakana') return toKatakana(text);
  return text;
}

export interface SourceOptions {
  language?: Language;
  source: Source;
  script: Script;
  bank: readonly BankEntry[];
  stats: () => Record<string, KanaStat>;
  rng?: Rng;
}

/** Returns a function that yields the next sentence forever, never repeating until the bank is used up. */
export function createSupplier({ language = 'ja', source, script, bank, stats, rng = Math.random }: SourceOptions): () => Sentence {
  const korean = language === 'ko';
  // An empty bank means the sentences are still loading (for example after an import); drill meanwhile.
  if (source === 'sentences' && bank.length === 0) return korean ? () => hangulDrill(rng) : () => hiraganaDrill(rng);
  if (source === 'basic') return () => hangulDrill(rng);
  if (source === 'batchim') return () => batchimDrill(rng);
  if (source === 'weak' && korean) return () => weakHangulDrill(stats(), rng);
  if (source === 'hiragana') return () => hiraganaDrill(rng);
  if (source === 'katakana') return () => katakanaDrill(rng);
  if (source === 'weak') return () => weakDrill(stats(), rng);

  let deck: BankEntry[] = [];
  return () => {
    if (deck.length === 0) deck = shuffle(bank, rng);
    const [rawKana, rawAnnotated, english, rawMarks, rawWords] = deck.pop() as BankEntry;
    const { kana, annotated, marks } = withoutPunctuation(rawKana, rawAnnotated, rawMarks);
    const original = stripRuby(annotated);
    return {
      text: korean ? kana : applyScript(kana, script),
      original: original || undefined,
      ruby: hasRuby(annotated) ? mapReadings(annotated, (r) => applyScript(r, script)) : undefined,
      english,
      marks: marks || undefined,
      words: korean ? koreanWordsOf(rawWords) : wordsOf(rawKana, rawMarks, rawWords, (r) => applyScript(r, script)),
    };
  };
}
