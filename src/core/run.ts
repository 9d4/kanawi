/** One typing test: feeds keys through sentences, tracks mistakes and timing. No DOM, no storage. */
import { allowSpoken } from './grammar';
import { hasHangul, parseHangul } from './hangul';
import { parseKana, type Unit } from './romaji';
import type { KanaStat, Limit, OnMistake, Sentence, UnitStatus } from './types';

export interface Completion {
  /** Milliseconds since the run started. */
  t: number;
  kana: number;
  /** Letters typed for this unit (its romaji length). */
  keys: number;
  wrong: boolean;
}

export interface MistakeEvent {
  t: number;
}

/** A sentence as the player left it, kept for the review list on the results screen. */
export interface SentenceRecord {
  sentence: Sentence;
  units: Unit[];
  status: UnitStatus[];
}

export type PressResult = 'ok' | 'wrong' | 'ignored';

export class Run {
  sentence!: Sentence;
  units: Unit[] = [];
  status: UnitStatus[] = [];
  /** Units typed right after a wrong key: still a miss in the statistics, but fine to look at while typing. */
  corrected: boolean[] = [];
  idx = 0;
  buf = '';
  sentencesDone = 0;
  finished = false;
  startedAt: number | null = null;
  endedAt: number | null = null;

  readonly completions: Completion[] = [];
  readonly mistakes: MistakeEvent[] = [];
  readonly kana = new Map<string, KanaStat>();
  /** Every sentence started, in order, so a test can be repeated exactly. */
  readonly sentences: Sentence[] = [];
  /** Sentences finished (or, for a timed run, reached), with how each unit went. */
  readonly records: SentenceRecord[] = [];
  /** Milliseconds since the start of every counted keystroke. */
  readonly keyTimes: number[] = [];
  keystrokes = 0;
  wrongKeystrokes = 0;

  private hadError = false;
  /** The letters typed for each completed unit of this sentence, or '' for one that was wrong. */
  private typed: string[] = [];
  private lastDone = 0;
  /** Wrong keys pressed on each unit of this sentence, kept across backspaces. */
  private misses: number[] = [];

  constructor(
    private readonly next: () => Sentence,
    readonly limit: Limit,
    private readonly onMistake: OnMistake,
    /** Also accept how a sentence is said (は as wa, 입니다 as imnida), not only how it is written. */
    private readonly spoken = false,
  ) {
    this.loadSentence();
  }

  /** Misses on the same unit before a hint is offered. */
  static readonly STRUGGLE = 2;

  /** The unit being typed, once it has been missed repeatedly (including across backspaces). */
  get struggling(): Unit | null {
    if ((this.misses[this.idx] ?? 0) >= Run.STRUGGLE) return this.units[this.idx] ?? null;
    // In continue mode the second miss moves on; the hint stays on that kana for the backspace that returns to it.
    const back = this.idx - 1;
    if (this.onMistake === 'continue' && this.status[back] === 'wrong' && (this.misses[back] ?? 0) >= Run.STRUGGLE) {
      return this.units[back] ?? null;
    }
    return null;
  }

  get started(): boolean {
    return this.startedAt !== null;
  }

  press(key: string, now: number): PressResult {
    if (this.finished) return 'ignored';
    if (this.startedAt === null) {
      this.startedAt = now;
      this.lastDone = 0;
    }
    if (this.limit.type === 'time' && now - this.startedAt >= this.limit.amount * 1000) {
      this.finish(now);
      return 'ignored';
    }
    return this.feed(key, now - this.startedAt, now);
  }

  /**
   * Clears the typed letters, or steps back to the previous kana when nothing is typed (continue mode only).
   * Like Monkeytype, it only steps back onto a kana that was wrong: correct ones are locked in.
   */
  backspace(): void {
    if (this.finished) return;
    if (this.buf) {
      this.buf = '';
    } else if (this.onMistake === 'continue' && this.idx > 0 && this.status[this.idx - 1] === 'wrong') {
      this.idx--;
      this.status[this.idx] = 'pending';
      this.corrected[this.idx] = false;
    }
  }

  /** Ends a timed run when the clock has run out. Returns true if the run finished. */
  tick(now: number): boolean {
    if (this.finished || this.startedAt === null || this.limit.type !== 'time') return this.finished;
    if (now - this.startedAt >= this.limit.amount * 1000) this.finish(now);
    return this.finished;
  }

  elapsedMs(now: number): number {
    if (this.startedAt === null) return 0;
    return (this.endedAt ?? now) - this.startedAt;
  }

  private feed(key: string, t: number, now: number): PressResult {
    const unit = this.units[this.idx];
    if (!unit) return 'ignored';
    this.keystrokes++;
    this.keyTimes.push(t);
    const attempt = this.buf + key;

    if (unit.opts.some((o) => o.startsWith(attempt))) {
      this.buf = attempt;
      const exact = unit.opts.includes(attempt);
      const longer = unit.opts.some((o) => o.length > attempt.length && o.startsWith(attempt));
      if (exact && (!longer || this.isLastUnit())) this.completeUnit(t, now, false);
      return 'ok';
    }

    // A pending unit ("n" while "nn" is also valid) is complete; the key belongs to the next one.
    if (this.buf && unit.opts.includes(this.buf) && !this.isLastUnit()) {
      this.keystrokes--;
      this.keyTimes.pop();
      this.completeUnit(t, now, false);
      return this.feed(key, t, now);
    }

    if (this.resegment(key)) {
      const unit2 = this.units[this.idx] as Unit;
      const exact = unit2.opts.includes(this.buf);
      const longer = unit2.opts.some((o) => o.length > this.buf.length && o.startsWith(this.buf));
      if (exact && (!longer || this.isLastUnit())) this.completeUnit(t, now, false);
      return 'ok';
    }

    this.wrongKeystrokes++;
    this.hadError = true;
    this.misses[this.idx] = (this.misses[this.idx] ?? 0) + 1;
    this.mistakes.push({ t });
    this.recordMiss(unit, attempt);
    if (this.onMistake === 'continue') this.completeUnit(t, now, true);
    return 'wrong';
  }

  /**
   * Some letters fit two readings: "neuj" can end 늦 or start 저 of a sound-changed 늦었. When a key does not fit
   * the current unit, look at the last few units again: if their letters plus this key can be cut up differently so
   * that every unit still gets a spelling it accepts, take that reading instead.
   */
  private resegment(key: string): boolean {
    for (let back = 1; back <= 3 && back <= this.idx; back++) {
      const from = this.idx - back;
      const window = this.typed.slice(from, this.idx);
      if (window.some((w) => !w)) return false;
      const letters = window.join('') + this.buf + key;
      const cut = this.cut(letters, from, this.idx);
      if (!cut) continue;
      for (let j = 0; j < back; j++) {
        const done = this.completions[this.completions.length - back + j];
        if (done) done.keys = (cut[j] as string).length;
        this.typed[from + j] = cut[j] as string;
      }
      this.buf = cut[back] as string;
      return true;
    }
    return false;
  }

  /** Splits letters over units from..to: each unit before the last gets one of its spellings, the last a start of one. */
  private cut(letters: string, from: number, to: number, at = from): string[] | null {
    const unit = this.units[at] as Unit;
    if (at === to) return unit.opts.some((o) => o.startsWith(letters)) ? [letters] : null;
    for (const o of unit.opts) {
      if (!letters.startsWith(o)) continue;
      const rest = this.cut(letters.slice(o.length), from, to, at + 1);
      if (rest) return [o, ...rest];
    }
    return null;
  }

  private isLastUnit(): boolean {
    return this.idx === this.units.length - 1;
  }

  private stat(disp: string): KanaStat {
    let s = this.kana.get(disp);
    if (!s) this.kana.set(disp, (s = { n: 0, e: 0, ms: 0, t: 0 }));
    return s;
  }

  /** Letters that statistics are credited to: the unit's parts, or the unit itself. */
  private keysOf(unit: Unit): string[] {
    return unit.parts?.length ? unit.parts.map((p) => p.key) : [unit.disp];
  }

  /** A mistake belongs to the letter being typed when the wrong key was pressed. */
  private missedKey(unit: Unit, position: number): string {
    if (!unit.parts?.length) return unit.disp;
    let end = 0;
    for (const p of unit.parts) {
      end += p.len;
      if (position < end) return p.key;
    }
    return (unit.parts[unit.parts.length - 1] as { key: string }).key;
  }

  private recordMiss(unit: Unit, attempt: string): void {
    const s = this.stat(this.missedKey(unit, attempt.length - 1));
    s.e++;
    s.mix ??= {};
    s.mix[attempt] = (s.mix[attempt] ?? 0) + 1;
  }

  private completeUnit(t: number, now: number, forcedWrong: boolean): void {
    const unit = this.units[this.idx] as Unit;
    const wrong = forcedWrong || this.hadError;
    for (const key of this.keysOf(unit)) {
      const s = this.stat(key);
      s.n++;
      if (!wrong) {
        s.ms += Math.max(0, t - this.lastDone);
        s.t++;
      }
    }
    this.completions.push({ t, kana: unit.disp.length, keys: this.buf.length, wrong });
    this.status[this.idx] = wrong ? 'wrong' : 'correct';
    this.corrected[this.idx] = wrong && !forcedWrong;
    this.lastDone = t;
    this.hadError = false;
    this.typed[this.idx] = wrong ? '' : this.buf;
    this.buf = '';
    this.idx++;
    if (this.idx >= this.units.length) this.sentenceComplete(now);
  }

  private sentenceComplete(now: number): void {
    this.record();
    this.sentencesDone++;
    if (this.limit.type === 'count' && this.sentencesDone >= this.limit.amount) {
      this.finish(now);
      return;
    }
    this.loadSentence();
  }

  private loadSentence(): void {
    this.sentence = this.next();
    this.sentences.push(this.sentence);
    this.units = hasHangul(this.sentence.text) ? parseHangul(this.sentence.text) : parseKana(this.sentence.text);
    if (this.spoken) allowSpoken(this.units, this.sentence.text, this.sentence.marks);
    this.status = this.units.map(() => 'pending');
    this.corrected = [];
    this.idx = 0;
    this.buf = '';
    this.typed = [];
    this.misses = [];
    this.hadError = false;
  }

  private record(): void {
    this.records.push({ sentence: this.sentence, units: this.units, status: [...this.status] });
  }

  private finish(now: number): void {
    // A timed run stops mid-sentence; a count run already recorded its last sentence.
    if (this.idx > 0 && this.idx < this.units.length) this.record();
    this.finished = true;
    this.endedAt = now;
  }
}
