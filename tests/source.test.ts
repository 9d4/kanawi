import { describe, expect, it } from 'vitest';
import { hiraganaDrill, katakanaDrill } from '../src/core/drills';
import { parseKana } from '../src/core/romaji';
import { withoutPunctuation, applyScript, createSupplier, type BankEntry } from '../src/core/source';

const bank: BankEntry[] = [
  ['かな。', '仮名。', 'kana.'],
  ['ねこ。', '猫。', 'cat.'],
  ['いぬ。', '犬。', 'dog.'],
];

describe('createSupplier', () => {
  it('serves every sentence once before repeating', () => {
    const next = createSupplier({ source: 'sentences', script: 'as-is', bank, stats: () => ({}) });
    const first = new Set([next().text, next().text, next().text]);
    expect(first.size).toBe(3);
    expect(next().text).toBeTruthy();
  });
  it('keeps the furigana and converts its script', () => {
    const ruby: BankEntry[] = [['ほんをよむ。', '[本|ほん]を[読|よ]む。', 'Read a book.']];
    const s = createSupplier({ source: 'sentences', script: 'katakana', bank: ruby, stats: () => ({}) })();
    expect(s.text).toBe('ホンヲヨム');
    expect(s.original).toBe('本を読む');
    expect(s.ruby).toBe('[本|ホン]を[読|ヨ]む');
  });
  it('leaves out punctuation and keeps the grammar marks lined up', () => {
    const out = withoutPunctuation('きょう、ほんをよむ。', '今日、[本|ほん]を[読|よ]む。', 'NnnnNnXNnn');
    expect(out.kana).toBe('きょうほんをよむ');
    expect(out.annotated).toBe('今日[本|ほん]を[読|よ]む');
    expect(out.marks).toBe('NnnNnXNn');
    const ko = withoutPunctuation('너무 좋아!', '', 'nnnnvn');
    expect(ko.kana).toBe('너무 좋아');
    expect(ko.marks).toBe('nnnnv');
    expect(withoutPunctuation('ながーい', 'ながーい', undefined).kana).toBe('ながーい');
  });
  it('converts script', () => {
    expect(applyScript('かな。', 'katakana')).toBe('カナ。');
    expect(applyScript('カナ。', 'hiragana')).toBe('かな。');
  });
});

describe('drills', () => {
  it('only use kana the typing engine can parse', () => {
    for (let i = 0; i < 200; i++) {
      for (const drill of [hiraganaDrill(), katakanaDrill()]) {
        for (const u of parseKana(drill.text)) expect(u.opts.every((o) => /^[a-z'\-, ]+$/.test(o))).toBe(true);
      }
    }
  });
});
