/** One word of a sentence, for the word-by-word breakdown. */
export interface Word {
  /** As written in the original sentence, kanji included. */
  surface: string;
  /** Dictionary form, when the word is conjugated (持つ for 持っ). */
  lemma?: string;
  /** A particle, or a verb ending that is a word of its own (ます, た), as the grammar marks say. */
  kind?: 'particle' | 'ending';
  /** How it is typed, in the script of the sentence. */
  reading: string;
}

export interface Sentence {
  /** Kana-only text that is shown and typed. */
  text: string;
  /** Original sentence with kanji, when known. */
  original?: string;
  /** The original with furigana inline (see core/ruby.ts), when it has kanji. Readings follow the script setting. */
  ruby?: string;
  /** English translation, when known. */
  english?: string;
  /** One letter per kana saying which grammar it belongs to (see core/grammar.ts), when known. */
  marks?: string;
  /** The words of the sentence in order, when known. */
  words?: Word[];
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
