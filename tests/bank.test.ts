import { describe, expect, it } from 'vitest';
import { parseKana } from '../src/core/romaji';
import { Run } from '../src/core/run';
import type { Script } from '../src/core/source';
import { applyScript } from '../src/core/source';
import { CHOICES } from '../src/store/settings';
import { all, setsOf } from './sets';

const typeAll = (text: string, pick: (opts: string[]) => string): Run => {
  const run = new Run(() => ({ text }), { type: 'count', amount: 1 }, 'stop');
  let t = 0;
  for (const key of parseKana(text)
    .map((u) => pick(u.opts))
    .join(''))
    run.press(key, (t += 100));
  return run;
};

describe('sentence bank', () => {
  const entries = all('ja');

  it('is not empty', () => expect(entries.length).toBeGreaterThan(100));

  it('reads common words the way they are said, not one kanji at a time', () => {
    const readings = (word: string): Set<string> =>
      new Set(entries.flatMap((e) => [...e[1].matchAll(new RegExp(`\\[${word}\\|([^\\]]*)\\]`, 'g'))].map((m) => m[1] as string)));
    expect(readings('彼')).toEqual(new Set(['かれ']));
    expect(readings('私')).toEqual(new Set(['わたし']));
    expect(readings('君').has('きみ')).toBe(true);
    expect(readings('入').has('いっ')).toBe(false);
  });

  it('reads 今日は as きょう plus the particle, not as the greeting', () => {
    expect(entries.filter((e) => e[1].includes('[今日|こんにち]'))).toEqual([]);
  });

  for (const script of ['as-is', 'hiragana', 'katakana'] as Script[]) {
    it(`every sentence can be typed completely in ${script}, canonical and shortest spellings`, () => {
      const failures: string[] = [];
      for (const [kana] of entries) {
        const text = applyScript(kana, script);
        for (const pick of [(o: string[]) => o[0] as string, (o: string[]) => [...o].sort((a, b) => a.length - b.length)[0] as string]) {
          const run = typeAll(text, pick);
          if (!run.finished || run.wrongKeystrokes > 0) failures.push(text);
        }
      }
      expect(failures).toEqual([]);
    });
  }
});

describe('sentence sets', () => {
  it('has a file for every choice, in both languages', () => {
    expect(Object.keys(setsOf('ja')).sort()).toEqual([...CHOICES.jaSet].sort());
    expect(Object.keys(setsOf('ko')).sort()).toEqual([...CHOICES.koSet].sort());
  });

  it.each(['ja', 'ko'] as const)('keeps every %s set small and free of repeats', (language) => {
    const seen = new Set<string>();
    for (const [id, entries] of Object.entries(setsOf(language))) {
      expect(entries.length, `${language}-${id}`).toBeGreaterThanOrEqual(500);
      expect(entries.length, `${language}-${id}`).toBeLessThanOrEqual(1500);
      for (const [text, , english] of entries) {
        expect(english).toBeTruthy();
        expect(seen.has(text), text).toBe(false);
        seen.add(text);
      }
    }
  });
});
