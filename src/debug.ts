import type { BankEntry } from './core/source';
import { stripRuby } from './core/ruby';

/**
 * Dev server only: `?find=君` limits the sentence bank to sentences containing that text, in the kanji form,
 * the kana or the English, so a reading can be checked without waiting for it to come up. Not part of production builds.
 */
export function debugFilter(bank: readonly BankEntry[]): readonly BankEntry[] {
  if (!import.meta.env.DEV) return bank;
  const term = new URLSearchParams(location.search).get('find')?.trim().toLowerCase();
  if (!term) return bank;
  const found = bank.filter(([kana, annotated, english]) =>
    [kana, stripRuby(annotated), english].some((t) => t.toLowerCase().includes(term)),
  );
  console.info(`[debug] find=${term}: ${found.length} sentences`);
  return found.length ? found : bank;
}
