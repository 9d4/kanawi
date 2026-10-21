import { describe, expect, it } from 'vitest';
import { Run } from '../src/core/run';
import { computeStats } from '../src/core/stats';
import type { Limit, OnMistake, Sentence } from '../src/core/types';

function makeRun(texts: string[], limit: Limit = { type: 'count', amount: texts.length }, mode: OnMistake = 'continue') {
  let i = 0;
  return new Run(() => ({ text: texts[i++ % texts.length] }) as Sentence, limit, mode);
}

function type(run: Run, keys: string, startAt = 0, step = 100): number {
  let t = startAt;
  for (const k of keys) run.press(k, (t += step));
  return t;
}

describe('Run', () => {
  it('finishes a count run after the last sentence', () => {
    const run = makeRun(['かな', 'ねこ']);
    type(run, 'kananeko');
    expect(run.finished).toBe(true);
    expect(run.sentencesDone).toBe(2);
    expect(run.wrongKeystrokes).toBe(0);
  });

  it('accepts alternate spellings', () => {
    const run = makeRun(['しつ']);
    type(run, 'shitsu');
    expect(run.finished).toBe(true);
  });

  it('continues past a mistake and marks the kana wrong', () => {
    const run = makeRun(['かな']);
    type(run, 'xna');
    expect(run.finished).toBe(true);
    expect(run.status).toEqual(['wrong', 'correct']);
    expect(run.wrongKeystrokes).toBe(1);
    expect(run.kana.get('か')?.mix).toEqual({ x: 1 });
  });

  it('stops on a mistake until it is typed right', () => {
    const run = makeRun(['かな'], undefined, 'stop');
    type(run, 'x');
    expect(run.idx).toBe(0);
    type(run, 'kana');
    expect(run.finished).toBe(true);
    expect(run.status).toEqual(['wrong', 'correct']);
    expect(run.corrected).toEqual([true, false]);
    expect(run.records[0]?.status).toEqual(['wrong', 'correct']);
  });

  it('treats a lone n as complete when the next key starts the next kana', () => {
    const run = makeRun(['んか']);
    type(run, 'nka');
    expect(run.finished).toBe(true);
    expect(run.wrongKeystrokes).toBe(0);
  });

  it('accepts nn for ん', () => {
    const run = makeRun(['んか']);
    type(run, 'nnka');
    expect(run.finished).toBe(true);
    expect(run.wrongKeystrokes).toBe(0);
  });

  it('ends a timed run when the clock runs out', () => {
    const run = makeRun(['かな'], { type: 'time', amount: 1 });
    run.press('k', 1000);
    expect(run.tick(1500)).toBe(false);
    expect(run.tick(2100)).toBe(true);
    expect(run.finished).toBe(true);
  });
});

describe('backspace', () => {
  it('steps back onto a wrong kana so it can be fixed', () => {
    const run = makeRun(['かな']);
    type(run, 'x'); // か typed wrong, moves on
    expect(run.idx).toBe(1);
    run.backspace();
    expect(run.idx).toBe(0);
    expect(run.status[0]).toBe('pending');
  });

  it('does not step back onto a correct kana', () => {
    const run = makeRun(['かな']);
    type(run, 'ka');
    expect(run.idx).toBe(1);
    run.backspace();
    expect(run.idx).toBe(1);
    expect(run.status[0]).toBe('correct');
  });

  it('still clears half-typed letters', () => {
    const run = makeRun(['かな']);
    type(run, 'k');
    run.backspace();
    expect(run.buf).toBe('');
  });
});

describe('records', () => {
  it('keeps every sentence and how each kana went', () => {
    const run = makeRun(['かな', 'ねこ']);
    type(run, 'xnaneko');
    expect(run.sentences.map((x) => x.text)).toEqual(['かな', 'ねこ']);
    expect(run.records).toHaveLength(2);
    expect(run.records[0]?.status).toEqual(['wrong', 'correct']);
    expect(run.records[1]?.status).toEqual(['correct', 'correct']);
  });

  it('keeps the unfinished sentence when a timed run ends', () => {
    const run = makeRun(['かな'], { type: 'time', amount: 1 });
    run.press('k', 100);
    run.press('a', 200);
    run.tick(1200);
    expect(run.records).toHaveLength(1);
    expect(run.records[0]?.status).toEqual(['correct', 'pending']);
  });

  it('times every counted keystroke', () => {
    const run = makeRun(['んか']);
    type(run, 'nka', 0, 100);
    expect(run.keyTimes).toEqual([0, 100, 200]);
  });
});

describe('computeStats', () => {
  it('computes speed and accuracy', () => {
    const run = makeRun(['かな']);
    const end = type(run, 'kana', 0, 500);
    const s = computeStats(run, end);
    expect(s.accuracy).toBe(100);
    expect(s.kana).toBe(2);
    expect(s.kpm).toBeGreaterThan(0);
    // 4 correct letters (ka + na), 5 letters per word, like Monkeytype.
    expect(s.wpm).toBe(Math.round((4 / 5 / s.seconds) * 60));
    expect(s.rawWpm).toBe(s.wpm);
    expect(s.series.kpm.length).toBeGreaterThan(0);
    expect(s.series.wpm).toHaveLength(s.series.kpm.length);
    expect(s.series.rawWpm).toHaveLength(s.series.kpm.length);
    expect(s.correctKeys).toBe(4);
    expect(s.keystrokes).toBe(4);
  });

  it('lowers accuracy for mistakes', () => {
    const run = makeRun(['かな']);
    const end = type(run, 'xna', 0, 500);
    expect(computeStats(run, end).accuracy).toBeLessThan(100);
  });
});

describe('struggle hint', () => {
  const make = (mode: 'stop' | 'continue') => new Run(() => ({ text: 'あい' }), { type: 'count', amount: 1 }, mode);

  it('appears after two misses on the same kana in stop mode', () => {
    const run = make('stop');
    run.press('x', 0);
    expect(run.struggling).toBeNull();
    run.backspace();
    run.press('x', 1);
    expect(run.struggling?.disp).toBe('あ');
    run.press('a', 2);
    expect(run.struggling).toBeNull();
  });

  it('counts a miss, backspace, miss loop in continue mode', () => {
    const run = make('continue');
    run.press('x', 0);
    run.backspace();
    expect(run.struggling).toBeNull();
    run.press('x', 1);
    expect(run.struggling?.disp).toBe('あ');
    run.backspace();
    expect(run.struggling?.disp).toBe('あ');
    run.press('a', 2);
    expect(run.struggling).toBeNull();
  });
});
