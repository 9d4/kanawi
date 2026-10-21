import type { Language, Script, Source } from '../core/source';
import type { OnMistake } from '../core/types';
import { readJson, writeJson } from './storage';

export interface Settings {
  language: Language;
  theme: string;
  source: Source;
  script: Script;
  mode: 'count' | 'time';
  count: number;
  seconds: number;
  onMistake: OnMistake;
  showRomaji: boolean;
  meaning: 'off' | 'after' | 'always';
  fontSize: 'small' | 'medium' | 'large';
  /** Typeface of the practice text. 'system' uses whatever the device has. */
  font: 'sans' | 'rounded' | 'serif' | 'handwriting' | 'pen' | 'system';
  /** Which speed is the big number on the results screen. 'native' is kana or syllables per minute. */
  headline: 'wpm' | 'native';
}

export const DEFAULTS: Settings = {
  language: 'ja',
  theme: 'kanawi',
  source: 'sentences',
  script: 'as-is',
  mode: 'count',
  count: 10,
  seconds: 30,
  onMistake: 'continue',
  showRomaji: false,
  meaning: 'after',
  fontSize: 'medium',
  font: 'sans',
  headline: 'wpm',
};

/** The stored value stays 'as-is' so saved settings keep working; this is what people see. */
export const scriptLabel = (v: string): string => (v === 'as-is' ? 'mixed' : v);

export const CHOICES = {
  language: ['ja', 'ko'],
  source: ['sentences', 'hiragana', 'katakana', 'weak', 'basic', 'batchim'],
  script: ['as-is', 'hiragana', 'katakana'],
  mode: ['count', 'time'],
  count: [5, 10, 25, 50],
  seconds: [15, 30, 60, 120],
  onMistake: ['continue', 'stop'],
  meaning: ['off', 'after', 'always'],
  fontSize: ['small', 'medium', 'large'],
  font: ['sans', 'rounded', 'serif', 'handwriting', 'pen', 'system'],
  headline: ['wpm', 'native'],
} as const;

/** Which sources make sense for each language. */
export const SOURCES: Record<Language, readonly Source[]> = {
  ja: ['sentences', 'hiragana', 'katakana', 'weak'],
  ko: ['sentences', 'basic', 'batchim', 'weak'],
};

export const languageLabel = (v: string): string => (v === 'ja' ? 'japanese' : 'korean');

/** Keeps only values that are valid for their key, so stale or edited storage can't break the app. */
function sanitize(raw: Partial<Record<keyof Settings, unknown>>, themeIds: readonly string[]): Settings {
  const out: Settings = { ...DEFAULTS };
  const choice = <K extends keyof typeof CHOICES>(k: K): void => {
    const allowed = CHOICES[k] as readonly unknown[];
    if (allowed.includes(raw[k])) (out as unknown as Record<string, unknown>)[k] = raw[k];
  };
  (Object.keys(CHOICES) as Array<keyof typeof CHOICES>).forEach(choice);
  if (!SOURCES[out.language].includes(out.source)) out.source = 'sentences';
  if (typeof raw.theme === 'string' && themeIds.includes(raw.theme)) out.theme = raw.theme;
  if (typeof raw.showRomaji === 'boolean') out.showRomaji = raw.showRomaji;
  return out;
}

const KEY = 'kanawi:settings:v1';
type Listener = (s: Settings, changed: keyof Settings) => void;

export class SettingsStore {
  private value: Settings;
  private listeners = new Set<Listener>();

  constructor(private readonly themeIds: readonly string[]) {
    this.value = sanitize(readJson<Record<string, unknown>>(KEY, {}), themeIds);
  }

  get(): Readonly<Settings> {
    return this.value;
  }

  set<K extends keyof Settings>(key: K, v: Settings[K]): void {
    if (this.value[key] === v) return;
    this.value = sanitize({ ...this.value, [key]: v }, this.themeIds);
    writeJson(KEY, this.value);
    this.listeners.forEach((l) => l(this.value, key));
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  /** Replaces everything, used by import. */
  replace(raw: Record<string, unknown>): void {
    this.value = sanitize(raw, this.themeIds);
    writeJson(KEY, this.value);
    this.listeners.forEach((l) => l(this.value, 'theme'));
  }
}
