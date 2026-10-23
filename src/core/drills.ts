/** Generates practice text for kana drills, including drills weighted toward the user's weak kana. */
import { compose, HANGUL_SETS } from './hangul';
import { KANA_SETS, toKatakana } from './kana';
import type { KanaStat, Sentence } from './types';

export type Rng = () => number;

const decks = new WeakMap<readonly unknown[], unknown[]>();

/** Draws from a shuffled deck of the pool and reshuffles once it runs out, so every item shows up before any repeats. */
function pick<T>(pool: readonly T[], rng: Rng): T {
  let deck = decks.get(pool) as T[] | undefined;
  if (!deck || deck.length === 0) {
    deck = pool.slice();
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j] as T, deck[i] as T];
    }
    decks.set(pool, deck);
  }
  return deck.pop() as T;
}

const ALL_HIRAGANA = [...KANA_SETS.basic, ...KANA_SETS.dakuten, ...KANA_SETS.yoon];

/** Four "words" of two to four kana, separated by spaces. */
function makeDrill(pool: readonly string[], rng: Rng): string {
  const words = Array.from({ length: 4 }, () => Array.from({ length: 2 + Math.floor(rng() * 3) }, () => pick(pool, rng)).join(''));
  return words.join(' ');
}

export function hiraganaDrill(rng: Rng = Math.random): Sentence {
  return { text: makeDrill(ALL_HIRAGANA, rng) };
}

export function katakanaDrill(rng: Rng = Math.random): Sentence {
  return { text: toKatakana(makeDrill(ALL_HIRAGANA, rng)) };
}

const HANGUL_RE = /^[ㄱ-ㅣ]$/;
const CONSONANTS = [...HANGUL_SETS.consonants, ...HANGUL_SETS.tense];
const isVowel = (j: string): boolean => HANGUL_SETS.vowels.includes(j);

/** A random syllable. `forced` makes it contain that letter, `finals` lets it end in a consonant. */
function syllable(rng: Rng, opts: { consonants: readonly string[]; vowels: readonly string[]; finals: boolean; forced?: string }): string {
  let initial = pick(opts.consonants, rng);
  let vowel = pick(opts.vowels, rng);
  let final = opts.finals && rng() < 0.6 ? pick(HANGUL_SETS.finals, rng) : '';
  if (opts.forced) {
    if (isVowel(opts.forced)) vowel = opts.forced;
    else if (rng() < 0.5 || !opts.finals) initial = opts.forced;
    else final = HANGUL_SETS.finals.includes(opts.forced) ? opts.forced : final;
  }
  return compose({ initial, vowel, final });
}

function makeHangulDrill(
  rng: Rng,
  opts: { consonants: readonly string[]; vowels: readonly string[]; finals: boolean; focus?: readonly string[] },
): string {
  const words = Array.from({ length: 4 }, () =>
    Array.from({ length: 1 + Math.floor(rng() * 3) }, () =>
      syllable(rng, { ...opts, forced: opts.focus && rng() < 0.7 ? pick(opts.focus, rng) : undefined }),
    ).join(''),
  );
  return words.join(' ');
}

/** Basic syllables: every consonant with the six basic vowels, no final consonants. */
export function hangulDrill(rng: Rng = Math.random): Sentence {
  return { text: makeHangulDrill(rng, { consonants: HANGUL_SETS.consonants, vowels: HANGUL_SETS.basicVowels, finals: false }) };
}

/** All vowels, with final consonants (batchim). */
export function batchimDrill(rng: Rng = Math.random): Sentence {
  return { text: makeHangulDrill(rng, { consonants: CONSONANTS, vowels: HANGUL_SETS.vowels, finals: true }) };
}

/** Higher means the kana deserves more practice. */
export function weakness(s: KanaStat): number {
  const errorRate = s.n ? s.e / s.n : 0;
  const avg = s.t ? s.ms / s.t : 0;
  return errorRate * 100 + Math.min(avg / 40, 50);
}

const MIN_ATTEMPTS = 3;
const POOL_SIZE = 15;

/** The kana (or Hangul letters) with the most mistakes and slowest answers. `hangul` picks which writing system. */
export function weakPool(stats: Record<string, KanaStat>, hangul = false): string[] {
  return Object.entries(stats)
    .filter(([k, s]) => s.n >= MIN_ATTEMPTS && (hangul ? HANGUL_RE.test(k) : /^[ぁ-ヺ]+$/.test(k)))
    .sort(([, a], [, b]) => weakness(b) - weakness(a))
    .slice(0, POOL_SIZE)
    .map(([k]) => k);
}

export function weakDrill(stats: Record<string, KanaStat>, rng: Rng = Math.random): Sentence {
  const pool = weakPool(stats);
  return pool.length >= 4 ? { text: makeDrill(pool, rng) } : hiraganaDrill(rng);
}

export function weakHangulDrill(stats: Record<string, KanaStat>, rng: Rng = Math.random): Sentence {
  const pool = weakPool(stats, true);
  return pool.length >= 3
    ? { text: makeHangulDrill(rng, { consonants: CONSONANTS, vowels: HANGUL_SETS.vowels, finals: true, focus: pool }) }
    : hangulDrill(rng);
}
