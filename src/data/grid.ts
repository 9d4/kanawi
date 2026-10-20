/** Chart layouts for the kana reference and the stats heatmap. Empty string is a gap. */
export const GOJUON: string[][] = [
  [...'あいうえお'],
  [...'かきくけこ'],
  [...'さしすせそ'],
  [...'たちつてと'],
  [...'なにぬねの'],
  [...'はひふへほ'],
  [...'まみむめも'],
  ['や', '', 'ゆ', '', 'よ'],
  [...'らりるれろ'],
  ['わ', '', '', '', 'を'],
  ['ん', '', '', '', ''],
];

export const DAKUTEN: string[][] = [[...'がぎぐげご'], [...'ざじずぜぞ'], [...'だぢづでど'], [...'ばびぶべぼ'], [...'ぱぴぷぺぽ']];

export const YOON: string[][] = ['き', 'し', 'ち', 'に', 'ひ', 'み', 'り', 'ぎ', 'じ', 'び', 'ぴ'].map((c) =>
  ['ゃ', 'ゅ', 'ょ'].map((y) => c + y),
);
