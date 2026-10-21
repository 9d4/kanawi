/**
 * Sentences that contain kanji carry their furigana inline: `[私|わたし]の[話|はなし]を聞いた。`
 * Everything outside brackets is plain text; inside, the written form comes first and its reading second.
 */
export interface RubySegment {
  /** Text as written (kanji, or plain kana when there is no reading). */
  base: string;
  /** Kana reading to show above `base`. Absent for plain text. */
  reading?: string;
}

const PATTERN = /\[([^|\]]+)\|([^\]]+)\]/g;

export function parseRuby(annotated: string): RubySegment[] {
  const out: RubySegment[] = [];
  let last = 0;
  for (const m of annotated.matchAll(PATTERN)) {
    if (m.index > last) out.push({ base: annotated.slice(last, m.index) });
    out.push({ base: m[1] as string, reading: m[2] as string });
    last = m.index + m[0].length;
  }
  if (last < annotated.length) out.push({ base: annotated.slice(last) });
  return out;
}

/** The sentence as written, without readings. */
export function stripRuby(annotated: string): string {
  return annotated.replace(PATTERN, '$1');
}

/** The sentence in kana only: readings replace their kanji. */
export function readingOf(annotated: string): string {
  return annotated.replace(PATTERN, '$2');
}

export const hasRuby = (annotated: string): boolean => /\[[^|\]]+\|[^\]]+\]/.test(annotated);

/** Runs `fn` over every reading, for example to turn hiragana readings into katakana. */
export function mapReadings(annotated: string, fn: (reading: string) => string): string {
  return annotated.replace(PATTERN, (_all, base: string, reading: string) => `[${base}|${fn(reading)}]`);
}
