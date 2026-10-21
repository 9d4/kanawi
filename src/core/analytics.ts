/** Summaries over saved test results. */

export interface TestResult {
  ts: number;
  mode: 'count' | 'time';
  amount: number;
  source: string;
  script: string;
  /** Missing in results saved before Korean existed, meaning Japanese. */
  language?: string;
  kpm: number;
  /** Missing in results saved before wpm existed. */
  wpm?: number;
  raw: number;
  accuracy: number;
  consistency: number;
  seconds: number;
  kana: number;
  errors: number;
}

export interface Summary {
  tests: number;
  seconds: number;
  kana: number;
  bestKpm: number;
  bestWpm: number;
  avgKpm: number;
  avgAccuracy: number;
}

const avg = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Averages cover the most recent `recent` tests so they track current ability. */
export function summarize(history: readonly TestResult[], recent = 10): Summary {
  const last = history.slice(-recent);
  return {
    tests: history.length,
    seconds: history.reduce((a, r) => a + r.seconds, 0),
    kana: history.reduce((a, r) => a + r.kana, 0),
    bestKpm: history.reduce((m, r) => Math.max(m, r.kpm), 0),
    bestWpm: history.reduce((m, r) => Math.max(m, r.wpm ?? 0), 0),
    avgKpm: Math.round(avg(last.map((r) => r.kpm))),
    avgAccuracy: Math.round(avg(last.map((r) => r.accuracy)) * 10) / 10,
  };
}

export const modeLabel = (r: Pick<TestResult, 'mode' | 'amount' | 'source' | 'language'>): string =>
  `${r.mode === 'time' ? `${r.amount}s` : `${r.amount} ${r.source === 'sentences' ? 'sentences' : 'drills'}`} · ${r.language === 'ko' ? 'ko ' : ''}${r.source}`;

export function personalBests(history: readonly TestResult[]): Array<{ label: string; kpm: number; accuracy: number; ts: number }> {
  const best = new Map<string, TestResult>();
  for (const r of history) {
    const key = modeLabel(r);
    const cur = best.get(key);
    if (!cur || r.kpm > cur.kpm) best.set(key, r);
  }
  return [...best.entries()].map(([label, r]) => ({ label, kpm: r.kpm, accuracy: r.accuracy, ts: r.ts })).sort((a, b) => b.kpm - a.kpm);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

/** What a "kana" is called for each language, so Korean results say syllables per minute. */
export const unitWords = (language: string | undefined): { rate: string; unit: string; perMin: string } =>
  language === 'ko' ? { rate: 'spm', unit: 'syllables', perMin: 'syllables/min' } : { rate: 'kpm', unit: 'kana', perMin: 'kana/min' };
