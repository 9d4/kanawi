import { describe, expect, it } from 'vitest';
import { formatDuration, personalBests, summarize, type TestResult } from '../src/core/analytics';
import { kanaRows, mergeKanaStats } from '../src/core/kanastats';
import { weakPool } from '../src/core/drills';
import { consistency } from '../src/core/stats';

const result = (over: Partial<TestResult>): TestResult => ({
  ts: 0,
  mode: 'count',
  amount: 10,
  source: 'sentences',
  script: 'as-is',
  kpm: 100,
  raw: 110,
  accuracy: 95,
  consistency: 80,
  seconds: 30,
  kana: 50,
  errors: 2,
  ...over,
});

describe('summarize', () => {
  it('totals everything and averages the most recent tests', () => {
    const s = summarize([result({ kpm: 50 }), result({ kpm: 150 }), result({ kpm: 100 })], 2);
    expect(s).toMatchObject({ tests: 3, bestKpm: 150, avgKpm: 125, kana: 150, seconds: 90 });
  });
  it('handles no tests', () => {
    expect(summarize([])).toMatchObject({ tests: 0, bestKpm: 0, avgKpm: 0 });
  });
});

describe('personalBests', () => {
  it('keeps the best per test type', () => {
    const bests = personalBests([result({ kpm: 80 }), result({ kpm: 120 }), result({ mode: 'time', amount: 30, kpm: 70 })]);
    expect(bests.map((b) => [b.label, b.kpm])).toEqual([
      ['10 sentences · sentences', 120],
      ['30s · sentences', 70],
    ]);
  });
});

describe('kana stats', () => {
  it('merges counts and keeps the most common wrong answers', () => {
    const into = { か: { n: 2, e: 1, ms: 400, t: 1, mix: { x: 1 } } };
    mergeKanaStats(into, new Map([['か', { n: 3, e: 2, ms: 300, t: 1, mix: { x: 1, ko: 1 } }]]));
    expect(into.か).toMatchObject({ n: 5, e: 3, ms: 700, t: 2, mix: { x: 2, ko: 1 } });
  });
  it('turns stats into rows', () => {
    const [row] = kanaRows({ か: { n: 4, e: 1, ms: 600, t: 3 } });
    expect(row).toMatchObject({ kana: 'か', accuracy: 75, avgMs: 200 });
  });
  it('picks weak kana only with enough attempts', () => {
    const pool = weakPool({ あ: { n: 1, e: 1, ms: 0, t: 0 }, か: { n: 5, e: 3, ms: 0, t: 2 }, き: { n: 5, e: 0, ms: 500, t: 5 } });
    expect(pool).toEqual(['か', 'き']);
  });
});

describe('consistency', () => {
  it('is 100 for perfectly even speed and lower when uneven', () => {
    expect(consistency([300, 300, 300])).toBe(100);
    expect(consistency([60, 600, 120, 540])).toBeLessThan(60);
  });
});

describe('formatDuration', () => {
  it('formats seconds, minutes and hours', () => {
    expect([formatDuration(9), formatDuration(75), formatDuration(7260)]).toEqual(['9s', '1m 15s', '2h 1m']);
  });
});
