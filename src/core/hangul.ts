/** Splits Hangul syllables into letters (jamo) and gives every accepted romanization, Revised Romanization first. */
import type { Unit } from './romaji';

const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const VOWELS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
/** Index 0 is "no final letter". */
const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

const BASE = 0xac00;
const LAST = 0xd7a3;

/** Spellings of a letter at the start of a syllable. The first is the Revised Romanization. */
const INITIAL_ROMAN: Record<string, string[]> = {
  ㄱ: ['g'],
  ㄲ: ['kk'],
  ㄴ: ['n'],
  ㄷ: ['d'],
  ㄸ: ['tt'],
  ㄹ: ['r', 'l'],
  ㅁ: ['m'],
  ㅂ: ['b'],
  ㅃ: ['pp'],
  ㅅ: ['s'],
  ㅆ: ['ss'],
  ㅇ: [''],
  ㅈ: ['j'],
  ㅉ: ['jj'],
  ㅊ: ['ch'],
  ㅋ: ['k'],
  ㅌ: ['t'],
  ㅍ: ['p'],
  ㅎ: ['h'],
};

const VOWEL_ROMAN: Record<string, string[]> = {
  ㅏ: ['a'],
  ㅐ: ['ae'],
  ㅑ: ['ya'],
  ㅒ: ['yae'],
  ㅓ: ['eo'],
  ㅔ: ['e'],
  ㅕ: ['yeo'],
  ㅖ: ['ye'],
  ㅗ: ['o'],
  ㅘ: ['wa'],
  ㅙ: ['wae'],
  ㅚ: ['oe'],
  ㅛ: ['yo'],
  ㅜ: ['u'],
  ㅝ: ['wo'],
  ㅞ: ['we'],
  ㅟ: ['wi'],
  ㅠ: ['yu'],
  ㅡ: ['eu'],
  ㅢ: ['ui'],
  ㅣ: ['i'],
};

/**
 * Spellings of a letter at the end of a syllable: how it sounds first, then the letter's own name.
 * No spelling may be a prefix of another for the same letter, or "anja" could mean 앉+아 or 안+자.
 */
const FINAL_ROMAN: Record<string, string[]> = {
  '': [''],
  ㄱ: ['k', 'g'],
  ㄲ: ['k'],
  ㄳ: ['k', 'gs'],
  ㄴ: ['n'],
  ㄵ: ['n'],
  ㄶ: ['n'],
  ㄷ: ['t', 'd'],
  ㄹ: ['l', 'r'],
  ㄺ: ['k', 'lg'],
  ㄻ: ['m', 'lm'],
  ㄼ: ['l'],
  ㄽ: ['l'],
  ㄾ: ['l'],
  ㄿ: ['p', 'lp'],
  ㅀ: ['l'],
  ㅁ: ['m'],
  ㅂ: ['p', 'b'],
  ㅄ: ['p', 'bs'],
  ㅅ: ['t', 's'],
  ㅆ: ['t', 'ss'],
  ㅇ: ['ng'],
  ㅈ: ['t', 'j'],
  ㅊ: ['t', 'ch'],
  ㅋ: ['k'],
  ㅌ: ['t'],
  ㅍ: ['p'],
  ㅎ: ['t', 'h'],
};

export interface Syllable {
  initial: string;
  vowel: string;
  final: string;
}

export const isSyllable = (c: string): boolean => {
  const code = c.codePointAt(0) ?? 0;
  return code >= BASE && code <= LAST;
};

export const hasHangul = (text: string): boolean => /[가-힣]/.test(text);

export function decompose(c: string): Syllable | null {
  if (!isSyllable(c)) return null;
  const n = (c.codePointAt(0) as number) - BASE;
  return {
    initial: INITIALS[Math.floor(n / 588)] as string,
    vowel: VOWELS[Math.floor((n % 588) / 28)] as string,
    final: FINALS[n % 28] as string,
  };
}

export function compose({ initial, vowel, final }: Syllable): string {
  return String.fromCodePoint(BASE + INITIALS.indexOf(initial) * 588 + VOWELS.indexOf(vowel) * 28 + FINALS.indexOf(final));
}

const uniq = <T>(a: T[]): T[] => [...new Set(a)];

function syllableUnit(c: string, s: Syllable): Unit {
  const ini = INITIAL_ROMAN[s.initial] as string[];
  const vow = VOWEL_ROMAN[s.vowel] as string[];
  const fin = FINAL_ROMAN[s.final] as string[];
  const opts = uniq(ini.flatMap((i) => vow.flatMap((v) => fin.map((f) => i + v + f))));
  const parts = [
    ...(s.initial === 'ㅇ' ? [] : [{ key: s.initial, len: (ini[0] as string).length }]),
    { key: s.vowel, len: (vow[0] as string).length },
    ...(s.final ? [{ key: s.final, len: (fin[0] as string).length }] : []),
  ];
  return { disp: c, opts, parts };
}

/** One unit per syllable. Anything that is not a syllable (space, punctuation) is typed as itself. */
export function parseHangul(text: string): Unit[] {
  return [...text].map((c) => {
    const s = decompose(c);
    return s ? syllableUnit(c, s) : { disp: c, opts: [c.toLowerCase()] };
  });
}

/** Letters used for drills and the stats heatmap. */
export const HANGUL_SETS = {
  consonants: [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'],
  tense: [...'ㄲㄸㅃㅆㅉ'],
  basicVowels: [...'ㅏㅓㅗㅜㅡㅣ'],
  vowels: VOWELS,
  /** Final letters that make up most batchim in everyday words. */
  finals: [...'ㄱㄴㄷㄹㅁㅂㅇ'],
};

export const jamoRoman = (jamo: string): string => (INITIAL_ROMAN[jamo] ?? VOWEL_ROMAN[jamo] ?? [''])[0] || jamo;
