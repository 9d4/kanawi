/** Pure helpers for combining and presenting per-kana statistics. */
import type { KanaStat } from './types';

const MAX_MIX = 6;

export function mergeKanaStats(
  into: Record<string, KanaStat>,
  from: ReadonlyMap<string, KanaStat> | Record<string, KanaStat>,
): Record<string, KanaStat> {
  const entries: Array<[string, KanaStat]> = from instanceof Map ? [...from.entries()] : Object.entries(from);
  for (const [k, s] of entries) {
    const t = (into[k] ??= { n: 0, e: 0, ms: 0, t: 0 });
    t.n += s.n;
    t.e += s.e;
    t.ms += s.ms;
    t.t += s.t;
    if (s.mix) {
      t.mix ??= {};
      for (const [typed, c] of Object.entries(s.mix)) t.mix[typed] = (t.mix[typed] ?? 0) + c;
      t.mix = Object.fromEntries(
        Object.entries(t.mix)
          .sort((a, b) => b[1] - a[1])
          .slice(0, MAX_MIX),
      );
    }
  }
  return into;
}

export interface KanaRow {
  kana: string;
  attempts: number;
  accuracy: number;
  avgMs: number;
  mix: Array<[string, number]>;
}

export function kanaRows(stats: Record<string, KanaStat>): KanaRow[] {
  return Object.entries(stats).map(([kana, s]) => ({
    kana,
    attempts: s.n,
    accuracy: s.n ? Math.round(((s.n - s.e) / s.n) * 100) : 100,
    avgMs: s.t ? Math.round(s.ms / s.t) : 0,
    mix: Object.entries(s.mix ?? {}).sort((a, b) => b[1] - a[1]),
  }));
}
