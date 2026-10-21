/** Chooses where test sentences come from: the sentence bank or generated drills. */
import { batchimDrill, hangulDrill, hiraganaDrill, katakanaDrill, weakDrill, weakHangulDrill, type Rng } from './drills';
import { toHiragana, toKatakana } from './kana';
import { hasRuby, mapReadings, stripRuby } from './ruby';
import type { KanaStat, Sentence } from './types';

export type Language = 'ja' | 'ko';
export type Source = 'sentences' | 'hiragana' | 'katakana' | 'weak' | 'basic' | 'batchim';
export type Script = 'as-is' | 'hiragana' | 'katakana';

/** Compact bank entry: [kana, original with kanji and inline furigana (see ruby.ts), english]. */
export type BankEntry = readonly [string, string, string];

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
    const [kana, annotated, english] = deck.pop() as BankEntry;
    const original = stripRuby(annotated);
    return {
      text: korean ? kana : applyScript(kana, script),
      original: original || undefined,
      ruby: hasRuby(annotated) ? mapReadings(annotated, (r) => applyScript(r, script)) : undefined,
      english,
    };
  };
}
