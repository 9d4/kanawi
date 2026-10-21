export interface Sentence {
  /** Kana-only text that is shown and typed. */
  text: string;
  /** Original sentence with kanji, when known. */
  original?: string;
  /** The original with furigana inline (see core/ruby.ts), when it has kanji. Readings follow the script setting. */
  ruby?: string;
  /** English translation, when known. */
  english?: string;
}

export type OnMistake = 'continue' | 'stop';

export type Limit = { type: 'count'; amount: number } | { type: 'time'; amount: number };

export type UnitStatus = 'pending' | 'correct' | 'wrong';

/** Aggregated numbers for a single kana across one or many runs. */
export interface KanaStat {
  /** Times the kana was attempted (completed or missed). */
  n: number;
  /** Times it was typed wrong. */
  e: number;
  /** Summed milliseconds for timed attempts. */
  ms: number;
  /** Number of timed attempts. */
  t: number;
  /** What was typed instead, by count. */
  mix?: Record<string, number>;
}
