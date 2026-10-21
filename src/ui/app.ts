import type { BankEntry, Language } from '../core/source';
import { applyTheme, THEMES, themeById } from '../data/themes';
import { HistoryStore } from '../store/history';
import {
  activeSet,
  CHOICES,
  kanjiLabel,
  languageLabel,
  scriptLabel,
  SettingsStore,
  setKey,
  setLabel,
  setsOf,
  SOURCES,
  type Settings,
} from '../store/settings';
import type { AppContext } from './context';
import { h, type Page } from './dom';
import { loadFont } from './fonts';
import { aboutPage } from './pages/about';
import { settingsPage } from './pages/settings';
import { statsPage } from './pages/stats';
import { testPage } from './pages/test';
import { openPalette, type Command } from './palette';

type Route = '/' | '/stats' | '/settings' | '/about';
const ROUTES: Array<{ path: Route; label: string }> = [
  { path: '/', label: 'type' },
  { path: '/stats', label: 'stats' },
  { path: '/settings', label: 'settings' },
  { path: '/about', label: 'about' },
];

export async function mountApp(
  root: HTMLElement,
  loadBank: (language: Language, set: string) => Promise<readonly BankEntry[]>,
): Promise<void> {
  const settings = new SettingsStore(THEMES.map((t) => t.id));
  const history = new HistoryStore();
  let paletteOpen = false;
  let page: Page | null = null;
  const banks = new Map<string, readonly BankEntry[]>();
  const keyOf = (s: Settings): string => setKey(s.language, activeSet(s));
  const ensureBank = async (language: Language, set: string): Promise<void> => {
    const key = setKey(language, set);
    if (!banks.has(key)) banks.set(key, await loadBank(language, set));
  };
  const ensureCurrent = (): Promise<void> => ensureBank(settings.get().language, activeSet(settings.get()));
  await ensureCurrent();

  const ctx: AppContext = {
    settings,
    history,
    bank: () => banks.get(keyOf(settings.get())) ?? [],
    setLanguage: async (language) => {
      const s = settings.get();
      try {
        await ensureBank(language, language === 'ja' ? s.jaSet : s.koSet);
      } catch {
        alert('Could not load the sentences for that language. Check your connection and try again.');
        return false;
      }
      settings.set('language', language);
      return true;
    },
    setSet: async (id) => {
      const language = settings.get().language;
      try {
        await ensureBank(language, id);
      } catch {
        alert('Could not load that sentence set. Check your connection and try again.');
        return false;
      }
      (settings.set as (k: string, v: unknown) => void)(language === 'ja' ? 'jaSet' : 'koSet', id);
      return true;
    },
    navigate: (path) => {
      location.hash = path;
    },
    openPalette: () => showPalette(),
    isPaletteOpen: () => paletteOpen,
    restartTest: null,
  };

  const nav = h('nav', { 'aria-label': 'main' });
  const main = h('main', { id: 'main' });
  const header = h('header', {}, h('a', { class: 'logo', href: '#/' }, 'kana', h('b', {}, 'wi')), nav);
  const themeBtn = h('button', { type: 'button', class: 'theme-btn', title: 'change theme', onClick: () => showPalette('theme') });
  const footer = h(
    'footer',
    {},
    h('span', { class: 'kb-only' }, h('kbd', {}, 'tab'), ' + ', h('kbd', {}, 'enter'), ' restart'),
    h('span', { class: 'kb-only' }, h('kbd', {}, 'esc'), ' command line'),
    h('button', { type: 'button', class: 'cmd-btn', onClick: () => showPalette() }, 'command line'),
    themeBtn,
    h('span', { class: 'version' }, `v${__APP_VERSION__}`),
  );
  root.replaceChildren(header, main, footer);

  const currentRoute = (): Route => {
    const path = location.hash.replace(/^#/, '') as Route;
    return ROUTES.some((r) => r.path === path) ? path : '/';
  };

  function route(): void {
    page?.destroy();
    const r = currentRoute();
    page = r === '/stats' ? statsPage(ctx) : r === '/settings' ? settingsPage(ctx) : r === '/about' ? aboutPage() : testPage(ctx);
    const title = r === '/' ? 'Typing test' : r.slice(1);
    document.title = r === '/' ? 'kanawi: learn to read hiragana, katakana and hangul by typing' : `${title} | kanawi`;
    main.replaceChildren(h('h1', { class: 'sr-only' }, title), page.el);
    nav.replaceChildren(
      ...ROUTES.map((x) =>
        h('a', { href: `#${x.path}`, class: x.path === r ? 'on' : '', 'aria-current': x.path === r ? 'page' : undefined }, x.label),
      ),
    );
    window.scrollTo(0, 0);
  }

  function applyAppearance(): void {
    const s = settings.get();
    applyTheme(themeById(s.theme));
    themeBtn.textContent = themeById(s.theme).name;
    document.documentElement.dataset.size = s.fontSize;
    document.documentElement.dataset.font = s.font;
    loadFont(s.font, s.language);
  }

  function commands(): Command[] {
    const s = settings.get();
    const setting = <K extends keyof typeof CHOICES>(group: string, key: K, label: (v: (typeof CHOICES)[K][number]) => string): Command[] =>
      (CHOICES[key] as readonly (typeof CHOICES)[K][number][]).map((v) => ({
        group,
        title: label(v),
        run: () => {
          (settings.set as (k: string, v: unknown) => void)(key, v);
          ctx.navigate('/');
        },
      }));
    return [
      { group: 'test', title: 'restart', run: () => (ctx.restartTest ? ctx.restartTest() : ctx.navigate('/')) },
      ...ROUTES.map((r) => ({ group: 'go to', title: r.label, run: () => ctx.navigate(r.path) })),
      ...CHOICES.language.map((l) => ({
        group: 'language',
        title: languageLabel(l),
        run: () => void ctx.setLanguage(l).then((ok) => ok && ctx.navigate('/')),
      })),
      ...SOURCES[s.language].map((v) => ({
        group: 'source',
        title: String(v),
        run: () => {
          settings.set('source', v);
          ctx.navigate('/');
        },
      })),
      ...setsOf(s.language).map((id) => ({
        group: 'set',
        title: s.language === 'ja' ? `${setLabel(id)} sentences` : `length ${id} of ${setsOf(s.language).length}`,
        run: () => void ctx.setSet(id).then((ok) => ok && ctx.navigate('/')),
      })),
      ...(s.language === 'ja' ? setting('script', 'script', scriptLabel) : []),
      ...setting('mode', 'mode', String),
      ...setting('sentences', 'count', String),
      ...setting('seconds', 'seconds', (v) => `${v}s`),
      ...setting('on mistake', 'onMistake', String),
      ...setting('main speed', 'headline', String),
      ...(s.language === 'ja' ? setting('kanji', 'kanji', kanjiLabel) : []),
      ...setting('font', 'font', String),
      { group: 'toggle', title: 'show romaji', run: () => settings.set('showRomaji', !s.showRomaji) },
      { group: 'toggle', title: 'grammar colours', run: () => settings.set('patterns', !s.patterns) },
      { group: 'toggle', title: 'grammar notes', run: () => settings.set('notes', !s.notes) },
      { group: 'toggle', title: 'struggle hints', run: () => settings.set('hints', !s.hints) },
      { group: 'toggle', title: 'pronunciation', run: () => settings.set('pronunciation', !s.pronunciation) },
      ...THEMES.map((t) => ({
        group: 'theme',
        title: t.name,
        preview: () => applyTheme(t),
        run: () => settings.set('theme', t.id),
      })),
    ];
  }

  /** With a group, only that group's commands are listed (the footer theme button opens just the themes). */
  function showPalette(group?: string): void {
    if (paletteOpen) return;
    paletteOpen = true;
    const all = commands();
    const list = group ? all.filter((c) => c.group === group) : all;
    openPalette(
      list,
      () => {
        paletteOpen = false;
        applyAppearance();
      },
      group === 'theme' ? themeById(settings.get().theme).name : undefined,
    );
  }

  window.addEventListener('keydown', (e) => {
    const typingInField = e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
    if ((e.key === 'Escape' && !typingInField) || (e.key.toLowerCase() === 'p' && e.ctrlKey && e.shiftKey)) {
      e.preventDefault();
      showPalette();
    }
  });
  window.addEventListener('hashchange', route);
  settings.subscribe(applyAppearance);
  // An import can switch language; make sure its sentences load, then redraw.
  settings.subscribe((s) => {
    if (!banks.has(keyOf(s))) void ensureCurrent().then(route, () => undefined);
  });
  applyAppearance();
  route();
}
