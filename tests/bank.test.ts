import { describe, expect, it } from 'vitest';
import bank from '../src/data/sentences.json';
import { parseKana } from '../src/core/romaji';
import { Run } from '../src/core/run';
import type { Script } from '../src/core/source';
import { applyScript } from '../src/core/source';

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
  const entries = bank as unknown as Array<[string, string, string]>;

  it('is not empty', () => expect(entries.length).toBeGreaterThan(100));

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
