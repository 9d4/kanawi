/** Chooses where test sentences come from: the sentence bank or generated drills. */
import { hiraganaDrill, katakanaDrill, weakDrill, type Rng } from './drills';
import { toHiragana, toKatakana } from './kana';
import type { KanaStat, Sentence } from './types';

export type Source = 'sentences' | 'hiragana' | 'katakana' | 'weak';
export type Script = 'as-is' | 'hiragana' | 'katakana';

/** Compact bank entry: [kana, original with kanji, english]. */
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
  source: Source;
  script: Script;
  bank: readonly BankEntry[];
  stats: () => Record<string, KanaStat>;
  rng?: Rng;
}

/** Returns a function that yields the next sentence forever, never repeating until the bank is used up. */
export function createSupplier({ source, script, bank, stats, rng = Math.random }: SourceOptions): () => Sentence {
  if (source === 'hiragana') return () => hiraganaDrill(rng);
  if (source === 'katakana') return () => katakanaDrill(rng);
  if (source === 'weak') return () => weakDrill(stats(), rng);

  let deck: BankEntry[] = [];
  return () => {
    if (deck.length === 0) deck = shuffle(bank, rng);
    const [kana, original, english] = deck.pop() as BankEntry;
    return { text: applyScript(kana, script), original, english };
  };
}
