import { describe, expect, it } from 'vitest';
import { batchimDrill, hangulDrill, weakHangulDrill } from '../src/core/drills';
import { compose, decompose, parseHangul } from '../src/core/hangul';
import { Run } from '../src/core/run';
import { createSupplier } from '../src/core/source';
import koBank from '../src/data/sentences-ko.json';

const canonical = (text: string): string =>
  parseHangul(text)
    .map((u) => u.opts[0])
    .join('');

const typeAll = (text: string, pick: (opts: string[]) => string): Run => {
  const run = new Run(() => ({ text }), { type: 'count', amount: 1 }, 'stop');
  let t = 0;
  for (const key of parseHangul(text)
    .map((u) => pick(u.opts))
    .join(''))
    run.press(key, (t += 100));
  return run;
};

describe('hangul decomposition', () => {
  it('splits syllables into letters and back', () => {
    expect(decompose('한')).toEqual({ initial: 'ㅎ', vowel: 'ㅏ', final: 'ㄴ' });
    expect(decompose('의')).toEqual({ initial: 'ㅇ', vowel: 'ㅢ', final: '' });
    expect(decompose('a')).toBeNull();
    for (const c of ['가', '힣', '닭', '뷁', '한', '국', '어']) expect(compose(decompose(c)!)).toBe(c);
  });
});

describe('hangul romanization', () => {
  it('uses Revised Romanization first', () => {
    expect(canonical('한국어')).toBe('hanguk' + 'eo');
    expect(canonical('안녕하세요')).toBe('annyeonghaseyo');
    expect(canonical('의')).toBe('ui');
    expect(canonical('좋아요')).toBe('jotayo');
  });

  it('accepts the letter name for a final consonant', () => {
    const [u] = parseHangul('학');
    expect(u?.opts).toContain('hak');
    expect(u?.opts).toContain('hag');
    const [s] = parseHangul('앗');
    expect(s?.opts).toEqual(expect.arrayContaining(['at', 'as']));
  });

  it('accepts r or l for ㄹ', () => {
    expect(parseHangul('라')[0]?.opts).toEqual(['ra', 'la']);
  });

  it('types spaces and punctuation as themselves', () => {
    expect(
      parseHangul('네. 좋아요?')
        .map((u) => u.disp)
        .join(''),
    ).toBe('네. 좋아요?');
    expect(canonical('네. ')).toBe('ne. ');
  });
});

describe('hangul spelling ambiguity', () => {
  it('no accepted spelling is a prefix of another, for every syllable', () => {
    const bad: string[] = [];
    for (let code = 0xac00; code <= 0xd7a3; code++) {
      const [unit] = parseHangul(String.fromCodePoint(code));
      const opts = unit?.opts ?? [];
      if (opts.some((a) => opts.some((b) => a !== b && b.startsWith(a)))) bad.push(String.fromCodePoint(code));
    }
    expect(bad).toEqual([]);
  });
});

describe('hangul runs', () => {
  it('credits statistics to letters, not syllables', () => {
    const run = new Run(() => ({ text: '한' }), { type: 'count', amount: 1 }, 'continue');
    for (const [i, k] of [...'han'].entries()) run.press(k, 100 * (i + 1));
    expect([...run.kana.keys()].sort()).toEqual(['ㄴ', 'ㅎ', 'ㅏ'].sort());
    expect(run.kana.get('ㅎ')?.n).toBe(1);
  });

  it('blames the letter that was being typed when the key was wrong', () => {
    const run = new Run(() => ({ text: '한' }), { type: 'count', amount: 1 }, 'stop');
    run.press('h', 100);
    run.press('o', 200); // wrong vowel
    expect(run.kana.get('ㅏ')?.e).toBe(1);
    expect(run.kana.get('ㅎ')?.e ?? 0).toBe(0);
    run.press('a', 300);
    run.press('x', 400); // wrong final
    expect(run.kana.get('ㄴ')?.e).toBe(1);
  });
});

describe('hangul drills', () => {
  const stats = { ㄱ: { n: 10, e: 8, ms: 9000, t: 2 }, ㅓ: { n: 10, e: 6, ms: 8000, t: 4 }, ㅂ: { n: 10, e: 5, ms: 7000, t: 5 } };
  it('produce Hangul that can be typed', () => {
    for (const make of [hangulDrill, batchimDrill, (r?: () => number) => weakHangulDrill(stats, r)]) {
      for (let i = 0; i < 50; i++) {
        const { text } = make();
        expect(text).toMatch(/^[가-힣 ]+$/);
        expect(typeAll(text, (o) => o[0] as string).wrongKeystrokes).toBe(0);
      }
    }
  });

  it('basic drills use no final consonants', () => {
    for (let i = 0; i < 50; i++) for (const c of hangulDrill().text.replace(/ /g, '')) expect(decompose(c)?.final).toBe('');
  });

  it('weak drills favour the weak letters', () => {
    const text = Array.from({ length: 200 }, () => weakHangulDrill(stats).text).join('');
    const hits = [...text].filter((c) =>
      ['ㄱ', 'ㅓ', 'ㅂ'].some((j) => {
        const d = decompose(c);
        return d && [d.initial, d.vowel, d.final].includes(j);
      }),
    );
    expect(hits.length / text.replace(/ /g, '').length).toBeGreaterThan(0.5);
  });

  it('createSupplier serves Korean sources', () => {
    for (const source of ['basic', 'batchim', 'weak'] as const) {
      const next = createSupplier({ language: 'ko', source, script: 'as-is', bank: [], stats: () => stats });
      expect(next().text).toMatch(/[가-힣]/);
    }
  });
});

describe('korean sentence bank', () => {
  const entries = koBank as unknown as Array<[string, string, string]>;
  it('is not empty', () => expect(entries.length).toBeGreaterThan(1000));
  it('every sentence can be typed completely with canonical and shortest spellings', () => {
    const failures: string[] = [];
    for (const [text] of entries) {
      for (const pick of [(o: string[]) => o[0] as string, (o: string[]) => [...o].sort((a, b) => a.length - b.length)[0] as string]) {
        const run = typeAll(text, pick);
        if (!run.finished || run.wrongKeystrokes > 0) failures.push(text);
      }
    }
    expect(failures).toEqual([]);
  });
});
