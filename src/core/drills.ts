/** Generates practice text for kana drills, including drills weighted toward the user's weak kana. */
import { KANA_SETS, toKatakana } from './kana';
import type { KanaStat, Sentence } from './types';

export type Rng = () => number;

const pick = <T>(a: readonly T[], rng: Rng): T => a[Math.floor(rng() * a.length)] as T;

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

/** Higher means the kana deserves more practice. */
export function weakness(s: KanaStat): number {
  const errorRate = s.n ? s.e / s.n : 0;
  const avg = s.t ? s.ms / s.t : 0;
  return errorRate * 100 + Math.min(avg / 40, 50);
}

const MIN_ATTEMPTS = 3;
const POOL_SIZE = 15;

/** The kana with the most mistakes and slowest answers, in either script. */
export function weakPool(stats: Record<string, KanaStat>): string[] {
  return Object.entries(stats)
    .filter(([k, s]) => s.n >= MIN_ATTEMPTS && /^[ぁ-ヺ]+$/.test(k))
    .sort(([, a], [, b]) => weakness(b) - weakness(a))
    .slice(0, POOL_SIZE)
    .map(([k]) => k);
}

export function weakDrill(stats: Record<string, KanaStat>, rng: Rng = Math.random): Sentence {
  const pool = weakPool(stats);
  return pool.length >= 4 ? { text: makeDrill(pool, rng) } : hiraganaDrill(rng);
}
