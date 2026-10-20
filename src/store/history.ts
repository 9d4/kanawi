import type { TestResult } from '../core/analytics';
import { mergeKanaStats } from '../core/kanastats';
import type { KanaStat } from '../core/types';
import { readJson, removeKey, writeJson } from './storage';

const HISTORY_KEY = 'kanawi:history:v1';
const KANA_KEY = 'kanawi:kana:v1';
const MAX_HISTORY = 1000;

export interface ExportData {
  version: 1;
  history: TestResult[];
  kana: Record<string, KanaStat>;
  settings?: Record<string, unknown>;
}

const isResult = (r: unknown): r is TestResult =>
  typeof r === 'object' && r !== null && typeof (r as TestResult).ts === 'number' && typeof (r as TestResult).kpm === 'number';

export class HistoryStore {
  private history: TestResult[] = readJson<unknown[]>(HISTORY_KEY, []).filter(isResult);
  private kana: Record<string, KanaStat> = readJson(KANA_KEY, {});

  results(): readonly TestResult[] {
    return this.history;
  }

  kanaStats(): Record<string, KanaStat> {
    return this.kana;
  }

  add(result: TestResult, kana: ReadonlyMap<string, KanaStat>): void {
    this.history = [...this.history, result].slice(-MAX_HISTORY);
    mergeKanaStats(this.kana, kana);
    this.save();
  }

  clear(): void {
    this.history = [];
    this.kana = {};
    removeKey(HISTORY_KEY);
    removeKey(KANA_KEY);
  }

  export(settings: unknown): ExportData {
    return { version: 1, history: this.history, kana: this.kana, settings: settings as Record<string, unknown> };
  }

  /** Throws on a file that is not a kanawi export. */
  import(data: unknown): ExportData {
    const d = data as Partial<ExportData>;
    if (d?.version !== 1 || !Array.isArray(d.history) || typeof d.kana !== 'object' || d.kana === null) {
      throw new Error('This is not a kanawi export file.');
    }
    this.history = d.history.filter(isResult).slice(-MAX_HISTORY);
    this.kana = d.kana;
    this.save();
    return d as ExportData;
  }

  private save(): void {
    writeJson(HISTORY_KEY, this.history);
    writeJson(KANA_KEY, this.kana);
  }
}
