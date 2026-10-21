/**
 * Grammar marks and pronunciation. A sentence from the bank can carry one letter per kana (see
 * scripts/build_sentences.py): n plain, p particle, x particle read differently from how it is written,
 * v verb or adjective ending. An upper-case letter starts a new word.
 */
import { hasHangul, parseHangul } from './hangul';
import { toHiragana } from './kana';
import { pronounceKorean } from './korean-sound';
import type { Unit } from './romaji';

export type Grammar = 'plain' | 'particle' | 'sound' | 'ending';

const CLASS: Record<string, Grammar> = { n: 'plain', p: 'particle', x: 'sound', v: 'ending' };

/** What each particle that is read differently is typed as when it is said. */
const SOUND: Record<string, string> = { は: 'wa', へ: 'e', を: 'o' };

interface Placed {
  grammar: Grammar;
  /** First kana of a word. */
  start: boolean;
}

/** The mark of the first kana of every unit, or null when the marks do not fit the units. */
function place(units: readonly Unit[], marks: string | undefined): Placed[] | null {
  if (!marks) return null;
  const letters = Array.from(marks);
  const out: Placed[] = [];
  let at = 0;
  for (const unit of units) {
    const letter = letters[at];
    if (!letter) return null;
    out.push({ grammar: CLASS[letter.toLowerCase()] ?? 'plain', start: letter !== letter.toLowerCase() });
    at += Array.from(unit.disp).length;
  }
  return at === letters.length ? out : null;
}

/** The grammar of each unit, or null when the sentence has no usable marks. */
export function grammarOf(units: readonly Unit[], marks: string | undefined): Grammar[] | null {
  return place(units, marks)?.map((p) => p.grammar) ?? null;
}

const uniq = (a: string[]): string[] => [...new Set(a)];

/**
 * Lets a unit be typed the way it is said as well as the way it is written, by adding spellings to its options:
 * the particle は also takes "wa", へ "e", を "o" (Japanese), and a syllable whose sound changes also takes the
 * spelling of the sound it makes, so 입니다 can be typed "imnida" as well as "ibnida" (Korean). The written
 * spelling stays first, so hints and statistics are unchanged.
 */
export function allowSpoken(units: Unit[], text: string, marks: string | undefined): void {
  if (hasHangul(text)) {
    const { spoken } = pronounceKorean(text);
    const said = parseHangul(spoken);
    units.forEach((unit, i) => {
      const alt = said[i];
      if (alt && alt.disp !== unit.disp) unit.opts = uniq([...unit.opts, ...alt.opts]);
    });
    return;
  }
  const placed = place(units, marks);
  units.forEach((unit, i) => {
    if (placed?.[i]?.grammar !== 'sound') return;
    const heard = SOUND[toHiragana(unit.disp)];
    if (heard) unit.opts = uniq([...unit.opts, heard]);
  });
}
