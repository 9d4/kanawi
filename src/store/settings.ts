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
  /** Tint the untyped kana by grammar: particles, endings, and particles read differently from their spelling. */
  patterns: boolean;
  /** Show how the sentence sounds after each sentence. */
  pronunciation: boolean;
  hints: boolean;
  notes: boolean;
  meaning: 'off' | 'after' | 'always';
  fontSize: 'small' | 'medium' | 'large';
  /** How kanji are shown: with furigana above (the kana you type), as small text above the kana, or not at all. */
  kanji: 'furigana' | 'small' | 'off';
  /** Typeface of the practice text. 'system' uses whatever the device has. */
  font: 'sans' | 'rounded' | 'serif' | 'handwriting' | 'pen' | 'system';
  /** Which sentence set to practise, per language: JLPT levels for Japanese, length bands (short to long) for Korean. */
  jaSet: 'n5' | 'n4' | 'n3' | 'n2' | 'n1';
  koSet: '1' | '2' | '3' | '4' | '5';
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
  patterns: true,
  pronunciation: true,
  hints: true,
  notes: true,
  meaning: 'after',
  fontSize: 'medium',
  font: 'sans',
  kanji: 'furigana',
  headline: 'wpm',
  jaSet: 'n5',
  koSet: '1',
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
  kanji: ['furigana', 'small', 'off'],
  font: ['sans', 'rounded', 'serif', 'handwriting', 'pen', 'system'],
  headline: ['wpm', 'native'],
  jaSet: ['n5', 'n4', 'n3', 'n2', 'n1'],
  koSet: ['1', '2', '3', '4', '5'],
} as const;

export type SetId = Settings['jaSet'] | Settings['koSet'];

/** The sentence set in use for the current language. */
export const activeSet = (s: Settings): SetId => (s.language === 'ja' ? s.jaSet : s.koSet);

export const setsOf = (language: Language): readonly SetId[] => (language === 'ja' ? CHOICES.jaSet : CHOICES.koSet);

export const setLabel = (id: string): string => (id.startsWith('n') ? id.toUpperCase() : id);

export const setKey = (language: Language, id: string): string => `${language}-${id}`;

/** Which sources make sense for each language. */
export const SOURCES: Record<Language, readonly Source[]> = {
  ja: ['sentences', 'hiragana', 'katakana', 'weak'],
  ko: ['sentences', 'basic', 'batchim', 'weak'],
};

export const kanjiLabel = (v: string): string => (v === 'small' ? 'small kanji' : v === 'off' ? 'kana only' : v);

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
  if (typeof raw.patterns === 'boolean') out.patterns = raw.patterns;
  if (typeof raw.pronunciation === 'boolean') out.pronunciation = raw.pronunciation;
  if (typeof raw.hints === 'boolean') out.hints = raw.hints;
  if (typeof raw.notes === 'boolean') out.notes = raw.notes;
  return out;
}

/** A `?l=ko` style link picks the language on arrival, so shared links open in the right one. */
function linkedLanguage(): Language | undefined {
  const raw = new URLSearchParams(location.search).get('l')?.toLowerCase();
  return CHOICES.language.find((l) => l === raw);
}

const KEY = 'kanawi:settings:v1';
type Listener = (s: Settings, changed: keyof Settings) => void;

export class SettingsStore {
  private value: Settings;
  private listeners = new Set<Listener>();

  constructor(private readonly themeIds: readonly string[]) {
    const stored = readJson<Record<string, unknown>>(KEY, {});
    const linked = linkedLanguage();
    this.value = sanitize(linked ? { ...stored, language: linked } : stored, themeIds);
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
