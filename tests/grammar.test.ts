import { describe, expect, it } from 'vitest';
import { grammarOf } from '../src/core/grammar';
import { parseHangul } from '../src/core/hangul';
import { pronounceKorean } from '../src/core/korean-sound';
import { Run } from '../src/core/run';
import { parseKana } from '../src/core/romaji';
import { setsOf } from './sets';

describe('grammar marks', () => {
  it('colours particles, endings and the particle read differently', () => {
    const units = parseKana('わたしはたべます。');
    expect(grammarOf(units, 'NnnXNnVvN')).toEqual(['plain', 'plain', 'plain', 'sound', 'plain', 'plain', 'ending', 'ending', 'plain']);
  });

  it('ignores marks that do not fit the kana', () => {
    expect(grammarOf(parseKana('わたしは'), 'Nn')).toBeNull();
    expect(grammarOf(parseKana('わたしは'), undefined)).toBeNull();
  });
});

describe('typing by how it is said', () => {
  const type = (text: string, marks: string | undefined, spoken: boolean, keys: string): { wrong: number; done: boolean } => {
    const run = new Run(() => ({ text, marks }), { type: 'count', amount: 1 }, 'stop', spoken);
    let wrong = 0;
    for (const k of keys) if (run.press(k, 0) === 'wrong') wrong++;
    return { wrong, done: run.finished };
  };

  it('takes wa for the particle は, and still takes ha', () => {
    const marks = 'NnnXNnVvN';
    expect(type('わたしはたべます。', marks, true, 'watashiwatabemasu.')).toEqual({ wrong: 0, done: true });
    expect(type('わたしはたべます。', marks, true, 'watashihatabemasu.')).toEqual({ wrong: 0, done: true });
  });

  it('takes e for the particle へ and o for を', () => {
    expect(type('がっこうへいく。', 'NnnnXNnN', true, 'gakkoueiku.').wrong).toBe(0);
    expect(type('ほんをよむ。', 'NnXNnN', true, 'honoyomu.').wrong).toBe(0);
  });

  it('does not change a は that is not a particle', () => {
    expect(type('はなです。', 'NnVvN', true, 'wanadesu.').wrong).toBeGreaterThan(0);
  });

  it('only takes the spoken spelling when the setting is on', () => {
    expect(type('わたしは。', 'NnnXN', false, 'watashiwa.').wrong).toBeGreaterThan(0);
  });

  it('takes the sound of a Korean syllable that changes', () => {
    expect(type('입니다', undefined, true, 'imnida')).toEqual({ wrong: 0, done: true });
    expect(type('입니다', undefined, true, 'ibnida')).toEqual({ wrong: 0, done: true });
    expect(type('국물', undefined, true, 'gungmul')).toEqual({ wrong: 0, done: true });
    expect(type('좋아', undefined, true, 'joa')).toEqual({ wrong: 0, done: true });
    expect(type('입니다', undefined, false, 'imnida').wrong).toBeGreaterThan(0);
  });
});

describe('bank marks', () => {
  it('fit every sentence that has them', () => {
    const bank = setsOf('ja').n5 ?? [];
    const marked = bank.filter((e) => e[3]);
    expect(marked.length).toBeGreaterThan(bank.length * 0.8);
    for (const e of marked) expect(Array.from(e[3] as string)).toHaveLength(Array.from(e[0]).length);
  });
});

describe('korean bank marks', () => {
  it('fit every sentence that has them', () => {
    for (const [name, bank] of Object.entries(setsOf('ko'))) {
      const marked = bank.filter((e) => e[3]);
      expect(marked.length, name).toBeGreaterThan(bank.length * 0.95);
      for (const e of marked) expect(Array.from(e[3] as string), e[0]).toHaveLength(Array.from(e[0]).length);
    }
  });
});

describe('typing by how it is said, across the whole bank', () => {
  it('never gets in the way of typing every sentence the normal way', () => {
    const failures: string[] = [];
    for (const language of ['ja', 'ko'] as const) {
      for (const [text, , , marks] of Object.values(setsOf(language)).flat()) {
        const run = new Run(() => ({ text, marks: marks || undefined }), { type: 'count', amount: 1 }, 'stop', true);
        const keys = run.units.map((u) => u.opts[0]).join('');
        for (const key of keys) run.press(key, 0);
        if (!run.finished || run.wrongKeystrokes > 0) failures.push(text);
      }
    }
    expect(failures).toEqual([]);
  });
});

describe('typing the spoken form across the Korean bank', () => {
  it('works for every sentence', () => {
    const failures: string[] = [];
    for (const [text] of Object.values(setsOf('ko')).flat()) {
      const run = new Run(() => ({ text }), { type: 'count', amount: 1 }, 'stop', true);
      const keys = parseHangul(pronounceKorean(text).spoken)
        .map((u) => u.opts[0])
        .join('');
      for (const key of keys) run.press(key, 0);
      if (!run.finished || run.wrongKeystrokes > 0) failures.push(text);
    }
    expect(failures, `${failures.length} failures`).toEqual([]);
  });
});

describe('typing particles as they are said across the Japanese bank', () => {
  it('works for every sentence with marks', () => {
    const failures: string[] = [];
    const said: Record<string, string> = { は: 'wa', へ: 'e', を: 'o' };
    for (const [text, , , marks] of Object.values(setsOf('ja')).flat()) {
      if (!marks) continue;
      const run = new Run(() => ({ text, marks }), { type: 'count', amount: 1 }, 'stop', true);
      const kinds = grammarOf(run.units, marks);
      const keys = run.units.map((u, i) => (kinds?.[i] === 'sound' ? said[u.disp] : u.opts[0])).join('');
      for (const key of keys) run.press(key, 0);
      if (!run.finished || run.wrongKeystrokes > 0) failures.push(text);
    }
    expect(failures, `${failures.length} failures`).toEqual([]);
  });
});
