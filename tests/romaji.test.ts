import { describe, expect, it } from 'vitest';
import { parseKana } from '../src/core/romaji';

const opts = (text: string) => parseKana(text).map((u) => u.opts);

describe('parseKana', () => {
  it('splits plain hiragana one unit per kana', () => {
    expect(parseKana('かな').map((u) => u.disp)).toEqual(['か', 'な']);
  });

  it('accepts alternate spellings', () => {
    expect(opts('し')[0]).toEqual(['si', 'shi']);
    expect(opts('つ')[0]).toEqual(['tu', 'tsu']);
  });

  it('merges yoon into one unit', () => {
    const [u] = parseKana('きゃ');
    expect(u?.disp).toBe('きゃ');
    expect(u?.opts).toContain('kya');
    expect(parseKana('しゃ')[0]?.opts).toEqual(expect.arrayContaining(['sha', 'sya']));
    expect(parseKana('じゃ')[0]?.opts).toEqual(expect.arrayContaining(['ja', 'jya', 'zya']));
  });

  it('merges small tsu with the next kana and doubles the consonant', () => {
    const [u] = parseKana('って');
    expect(u?.disp).toBe('って');
    expect(u?.opts).toEqual(['tte']);
    expect(parseKana('ちゃっ')[1]?.opts).toEqual(['xtu', 'ltu', 'xtsu']);
    expect(parseKana('まっち')[1]?.opts).toEqual(expect.arrayContaining(['cchi', 'tchi']));
  });

  it('only allows a single n before a consonant', () => {
    expect(opts('んか')[0]).toContain('n');
    expect(opts('んあ')[0]).not.toContain('n');
    expect(opts('んな')[0]).not.toContain('n');
    expect(opts('ん')[0]).toEqual(['nn', "n'"]);
  });

  it('handles katakana, long vowel marks and loanword sounds', () => {
    expect(opts('ラーメン')[1]).toEqual(['-', 'a']);
    expect(parseKana('ファン')[0]?.opts).toEqual(['fa']);
    expect(parseKana('パッシング').map((u) => u.disp)).toEqual(['パ', 'ッシ', 'ン', 'グ']);
  });

  it('maps punctuation to keyboard keys', () => {
    expect(opts('、。')).toEqual([[','], ['.']]);
  });

  it('lets the long-vowel mark be typed as the vowel before it', () => {
    expect(opts('コーヒー')).toEqual([['ko'], ['-', 'o'], ['hi'], ['-', 'i']]);
    expect(opts('シャー')[1]).toEqual(['-', 'a']);
    expect(opts('ー')[0]).toEqual(['-']);
  });

  it('lets a small vowel that repeats the previous vowel be typed doubled', () => {
    expect(opts('てめぇ')[1]).toEqual(['mexe', 'mee']);
    expect(opts('あぁ')[0]).toEqual(['axa', 'aa']);
    expect(opts('かぃ')[0]).toEqual(['kaxi']);
  });
});
