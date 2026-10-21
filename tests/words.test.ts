import { describe, expect, it } from 'vitest';
import { PUNCTUATION, koreanWordsOf, wordsOf } from '../src/core/words';
import { all } from './sets';

describe('wordsOf', () => {
  it('pairs the stored words with the kana of each word', () => {
    const words = wordsOf('かのじょはほんをよんだ。', 'NnnnXNnXNnVN', '彼女|は|本|を|読ん:読む|だ');
    expect(words?.map((w) => [w.surface, w.reading, w.lemma])).toEqual([
      ['彼女', 'かのじょ', undefined],
      ['は', 'は', undefined],
      ['本', 'ほん', undefined],
      ['を', 'を', undefined],
      ['読ん', 'よん', '読む'],
      ['だ', 'だ', undefined],
    ]);
    expect(wordsOf('かのじょ', 'Nnnn', '彼女|は')).toBeUndefined();
  });

  it('lines up with the marks of every sentence in the bank', () => {
    let withWords = 0;
    let marked = 0;
    for (const [kana, , , marks, stored] of all('ja')) {
      if (!marks) continue;
      marked++;
      const words = wordsOf(kana, marks, stored);
      expect(words, kana).toBeDefined();
      withWords++;
      expect(words?.map((w) => w.reading).join('')).toBe(
        Array.from(kana)
          .filter((c) => !PUNCTUATION.test(c) && c.trim() !== '')
          .join(''),
      );
    }
    expect(withWords).toBe(marked);
  });
});

describe('koreanWordsOf', () => {
  it('reads surface, dictionary form and kind', () => {
    expect(koreanWordsOf('나:나|는:는:p|갔:가다|다:다:v')).toEqual([
      { surface: '나', reading: '나' },
      { surface: '는', reading: '는', kind: 'particle' },
      { surface: '갔', reading: '갔', lemma: '가다' },
      { surface: '다', reading: '다', kind: 'ending' },
    ]);
  });
  it('is undefined without words', () => {
    expect(koreanWordsOf(undefined)).toBeUndefined();
  });
});
