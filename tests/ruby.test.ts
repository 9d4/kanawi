import { describe, expect, it } from 'vitest';
import { hasRuby, mapReadings, parseRuby, readingOf, stripRuby } from '../src/core/ruby';
import { all } from './sets';

describe('ruby', () => {
  const text = '[私|わたし]は[本|ほん]を読んだ。';
  it('splits into written forms and readings', () => {
    expect(parseRuby(text)).toEqual([
      { base: '私', reading: 'わたし' },
      { base: 'は' },
      { base: '本', reading: 'ほん' },
      { base: 'を読んだ。' },
    ]);
  });
  it('gives back the original and the kana', () => {
    expect(stripRuby(text)).toBe('私は本を読んだ。');
    expect(readingOf(text)).toBe('わたしはほんを読んだ。');
    expect(mapReadings(text, (r) => `<${r}>`)).toBe('[私|<わたし>]は[本|<ほん>]を読んだ。');
  });
  it('knows when there is nothing to show', () => {
    expect(hasRuby('かな。')).toBe(false);
    expect(hasRuby(text)).toBe(true);
  });
  it('matches the kana text in every Japanese sentence', () => {
    const failures = all('ja').filter(([kana, annotated]) => readingOf(annotated) !== kana);
    expect(failures).toEqual([]);
  });
});
