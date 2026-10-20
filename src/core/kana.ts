/** Kana character tables and script helpers. Pure data, no behaviour. */

/** Romaji spellings accepted for each single hiragana, first entry is canonical. */
const ROWS: Array<[string, string]> = [
  ['あいうえお', 'a i u e o'],
  ['かきくけこ', 'ka ki ku ke ko'],
  ['さしすせそ', 'sa si,shi su se so'],
  ['たちつてと', 'ta ti,chi tu,tsu te to'],
  ['なにぬねの', 'na ni nu ne no'],
  ['はひふへほ', 'ha hi fu,hu he ho'],
  ['まみむめも', 'ma mi mu me mo'],
  ['らりるれろ', 'ra ri ru re ro'],
  ['がぎぐげご', 'ga gi gu ge go'],
  ['ざじずぜぞ', 'za zi,ji zu ze zo'],
  ['だぢづでど', 'da ji,di zu,du de do'],
  ['ばびぶべぼ', 'ba bi bu be bo'],
  ['ぱぴぷぺぽ', 'pa pi pu pe po'],
];

export const SINGLE: Readonly<Record<string, readonly string[]>> = (() => {
  const t: Record<string, string[]> = {
    や: ['ya'],
    ゆ: ['yu'],
    よ: ['yo'],
    わ: ['wa'],
    を: ['wo'],
    ゔ: ['vu'],
    ぁ: ['xa', 'la'],
    ぃ: ['xi', 'li'],
    ぅ: ['xu', 'lu'],
    ぇ: ['xe', 'le'],
    ぉ: ['xo', 'lo'],
    ゃ: ['xya', 'lya'],
    ゅ: ['xyu', 'lyu'],
    ょ: ['xyo', 'lyo'],
    ゎ: ['xwa', 'lwa'],
    ー: ['-'],
    '、': [','],
    '。': ['.'],
    '？': ['?'],
    '！': ['!'],
    '・': ['/'],
    '　': [' '],
    ' ': [' '],
  };
  for (const [chars, romaji] of ROWS) {
    const spellings = romaji.split(' ');
    [...chars].forEach((c, i) => (t[c] = (spellings[i] ?? '').split(',')));
  }
  return t;
})();

/** Two-kana combinations with their own spelling (loanword sounds). */
export const COMBOS: Readonly<Record<string, readonly string[]>> = {
  ふぁ: ['fa'],
  ふぃ: ['fi'],
  ふぇ: ['fe'],
  ふぉ: ['fo'],
  てぃ: ['thi'],
  でぃ: ['dhi'],
  でゅ: ['dhu'],
  とぅ: ['twu'],
  どぅ: ['dwu'],
  うぃ: ['wi'],
  うぇ: ['we'],
  うぉ: ['wo'],
  しぇ: ['she', 'sye'],
  じぇ: ['je', 'zye'],
  ちぇ: ['che', 'tye'],
  ゔぁ: ['va'],
  ゔぃ: ['vi'],
  ゔぇ: ['ve'],
  ゔぉ: ['vo'],
};

export const SMALL_Y: Readonly<Record<string, string>> = { ゃ: 'a', ゅ: 'u', ょ: 'o' };
export const SMALL_VOWELS = 'ぁぃぅぇぉ';

export const toHiragana = (s: string): string => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

export const toKatakana = (s: string): string => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

const split = (s: string): string[] => [...s];

const BASE_ROW_CHARS = [
  ...split('あいうえお'),
  ...split('かきくけこ'),
  ...split('さしすせそ'),
  ...split('たちつてと'),
  ...split('なにぬねの'),
  ...split('はひふへほ'),
  ...split('まみむめも'),
  ...split('やゆよ'),
  ...split('らりるれろ'),
  ...split('わをん'),
];

/** Kana groups used to build drills, hiragana form. */
export const KANA_SETS = {
  basic: BASE_ROW_CHARS,
  dakuten: [...split('がぎぐげご'), ...split('ざじずぜぞ'), ...split('だぢづでど'), ...split('ばびぶべぼ'), ...split('ぱぴぷぺぽ')],
  yoon: ['き', 'し', 'ち', 'に', 'ひ', 'み', 'り', 'ぎ', 'じ', 'び', 'ぴ'].flatMap((c) => split('ゃゅょ').map((y) => c + y)),
} as const;

export type KanaSetName = keyof typeof KANA_SETS;
