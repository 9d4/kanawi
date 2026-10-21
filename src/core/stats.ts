/** Turns a finished run into the numbers shown on the results screen. */
import type { Run } from './run';

export interface Series {
  /** Cumulative correct kana per minute, one value per elapsed second. */
  kpm: number[];
  /** Kana per minute completed during each second, correct or not. */
  raw: number[];
  /** Cumulative Monkeytype-style wpm (correct letters / 5), one value per elapsed second. */
  wpm: number[];
  /** Letters typed during each second, right or wrong, as wpm. */
  rawWpm: number[];
  /** Mistakes made during each second. */
  errors: number[];
}

export interface RunStats {
  kpm: number;
  /** Monkeytype-equivalent: correct letters typed, 5 letters per word. */
  wpm: number;
  rawWpm: number;
  raw: number;
  accuracy: number;
  consistency: number;
  seconds: number;
  kana: number;
  errors: number;
  /** Letters typed correctly and in total, for the "letters" figure. */
  correctKeys: number;
  keystrokes: number;
  series: Series;
}

/** Monkeytype-style consistency: 100 means perfectly even speed. */
export function consistency(values: number[]): number {
  if (values.length < 2) return 100;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return 0;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
  const cv = sd / mean;
  return Math.max(0, Math.round(100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5))));
}

export function computeStats(run: Run, now: number): RunStats {
  const ms = Math.max(run.elapsedMs(now), 1);
  const seconds = ms / 1000;
  const buckets = Math.max(1, Math.ceil(seconds));
  const rawPerSec = new Array<number>(buckets).fill(0);
  const correctPerSec = new Array<number>(buckets).fill(0);
  const errors = new Array<number>(buckets).fill(0);
  const correctKeysPerSec = new Array<number>(buckets).fill(0);
  const keysPerSec = new Array<number>(buckets).fill(0);

  let correct = 0;
  let all = 0;
  let correctKeys = 0;
  for (const c of run.completions) {
    const b = Math.min(buckets - 1, Math.floor(c.t / 1000));
    rawPerSec[b] = (rawPerSec[b] ?? 0) + c.kana;
    all += c.kana;
    if (!c.wrong) {
      correctKeys += c.keys;
      correctKeysPerSec[b] = (correctKeysPerSec[b] ?? 0) + c.keys;
      correctPerSec[b] = (correctPerSec[b] ?? 0) + c.kana;
      correct += c.kana;
    }
  }
  for (const t of run.keyTimes) {
    const b = Math.min(buckets - 1, Math.floor(t / 1000));
    keysPerSec[b] = (keysPerSec[b] ?? 0) + 1;
  }
  for (const m of run.mistakes) {
    const b = Math.min(buckets - 1, Math.floor(m.t / 1000));
    errors[b] = (errors[b] ?? 0) + 1;
  }

  // The last bucket is usually a partial second; divide by its real length so it doesn't look like a slowdown.
  const span = (i: number): number => Math.min(1, seconds - i);
  let acc = 0;
  const kpmSeries = correctPerSec.map((v, i) => {
    acc += v;
    return Math.round((acc / Math.min(i + 1, seconds)) * 60);
  });
  let keyAcc = 0;
  const wpmSeries = correctKeysPerSec.map((v, i) => {
    keyAcc += v;
    return Math.round((keyAcc / 5 / Math.min(i + 1, seconds)) * 60);
  });
  const rawWpmSeries = keysPerSec.map((v, i) => Math.round((v / 5 / span(i)) * 60));
  const rawSeries = rawPerSec.map((v, i) => Math.round((v / span(i)) * 60));

  return {
    kpm: Math.round((correct / seconds) * 60),
    wpm: Math.round((correctKeys / 5 / seconds) * 60),
    rawWpm: Math.round((run.keystrokes / 5 / seconds) * 60),
    raw: Math.round((all / seconds) * 60),
    accuracy: run.keystrokes === 0 ? 100 : Math.round(((run.keystrokes - run.wrongKeystrokes) / run.keystrokes) * 1000) / 10,
    consistency: consistency(rawSeries),
    seconds: Math.round(seconds * 10) / 10,
    kana: correct,
    errors: run.wrongKeystrokes,
    correctKeys,
    keystrokes: run.keystrokes,
    series: { kpm: kpmSeries, raw: rawSeries, wpm: wpmSeries, rawWpm: rawWpmSeries, errors },
  };
}
