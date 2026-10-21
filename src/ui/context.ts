import type { BankEntry, Language } from '../core/source';
import type { HistoryStore } from '../store/history';
import type { SetId, SettingsStore } from '../store/settings';

/** Everything pages need from the app, passed explicitly instead of via globals. */
export interface AppContext {
  settings: SettingsStore;
  history: HistoryStore;
  /** The sentences of the active language and set. Always loaded before a page is shown. */
  bank(): readonly BankEntry[];
  /** Loads the language's sentences, then switches to it. Resolves false if they could not be loaded. */
  setLanguage(language: Language): Promise<boolean>;
  /** Loads a sentence set of the active language, then switches to it. Resolves false if it could not be loaded. */
  setSet(id: SetId): Promise<boolean>;
  navigate(path: '/' | '/stats' | '/settings' | '/about'): void;
  openPalette(): void;
  isPaletteOpen(): boolean;
  /** Set by the test page while it is mounted. */
  restartTest: (() => void) | null;
}
