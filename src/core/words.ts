/**
 * The words of a sentence for the breakdown. The bank stores them as "surface:dictionary form" pairs joined with |
 * (see scripts/build_sentences.py), in the order of the words the grammar marks start with an upper-case letter.
 */
import type { Word } from './types';

/** Punctuation is not a word. Kept in step with the pattern in source.ts and the build script. */
export const PUNCTUATION = /[。、，．！？!?.,「」『』（）()・…~〜:;：；"“”‘’]/u;

/** Splits the kana text at the upper-case marks, one piece per word, including punctuation. */
function spans(kana: string, marks: string): Array<{ text: string; letter: string }> | null {
  const chars = Array.from(kana);
  const letters = Array.from(marks);
  if (chars.length !== letters.length) return null;
  const out: Array<{ text: string; letter: string }> = [];
  chars.forEach((c, i) => {
    const start = letters[i] !== (letters[i] as string).toLowerCase();
    if (start || out.length === 0) out.push({ text: c, letter: (letters[i] as string).toLowerCase() });
    else (out[out.length - 1] as { text: string }).text += c;
  });
  return out;
}

/** The words of a sentence, or undefined when the stored words do not line up with the marks. */
export function wordsOf(
  kana: string,
  marks: string | undefined,
  stored: string | undefined,
  convert: (s: string) => string = (s) => s,
): Word[] | undefined {
  if (!marks || !stored) return undefined;
  const pieces = spans(kana, marks)?.filter((p) => !Array.from(p.text).every((c) => PUNCTUATION.test(c) || c.trim() === ''));
  const pairs = stored.split('|');
  if (!pieces || pieces.length !== pairs.length) return undefined;
  return pairs.map((pair, i) => {
    const at = pair.indexOf(':');
    const surface = at < 0 ? pair : pair.slice(0, at);
    const lemma = at < 0 ? undefined : pair.slice(at + 1);
    const piece = pieces[i] as { text: string; letter: string };
    const kind = piece.letter === 'p' || piece.letter === 'x' ? 'particle' : piece.letter === 'v' ? 'ending' : undefined;
    return {
      surface,
      ...(lemma ? { lemma } : {}),
      ...(kind ? { kind } : {}),
      reading: convert(
        Array.from(piece.text)
          .filter((c) => !PUNCTUATION.test(c))
          .join(''),
      ),
    };
  });
}

/**
 * The words of a Korean sentence: "surface:dictionary form" pairs joined with |, a third part p or v marking a
 * particle or an ending (see scripts/build_korean.py). Korean has no kana, so the surface is also the reading.
 */
export function koreanWordsOf(stored: string | undefined): Word[] | undefined {
  if (!stored) return undefined;
  return stored.split('|').map((pair) => {
    const [surface = '', lemma = '', kind = ''] = pair.split(':');
    return {
      surface,
      reading: surface,
      ...(lemma && lemma !== surface ? { lemma } : {}),
      ...(kind === 'p' ? { kind: 'particle' as const } : kind === 'v' ? { kind: 'ending' as const } : {}),
    };
  });
}
