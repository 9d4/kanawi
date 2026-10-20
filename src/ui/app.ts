import type { BankEntry } from '../core/source';
import { applyTheme, THEMES, themeById } from '../data/themes';
import { HistoryStore } from '../store/history';
import { CHOICES, scriptLabel, SettingsStore } from '../store/settings';
import type { AppContext } from './context';
import { h, type Page } from './dom';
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

export function mountApp(root: HTMLElement, bank: readonly BankEntry[]): void {
  const settings = new SettingsStore(THEMES.map((t) => t.id));
  const history = new HistoryStore();
  let paletteOpen = false;
  let page: Page | null = null;

  const ctx: AppContext = {
    settings,
    history,
    bank,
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
  const footer = h(
    'footer',
    {},
    h('span', { class: 'kb-only' }, h('kbd', {}, 'tab'), ' + ', h('kbd', {}, 'enter'), ' restart'),
    h('span', { class: 'kb-only' }, h('kbd', {}, 'esc'), ' command line'),
    h('button', { type: 'button', class: 'cmd-btn', onClick: () => showPalette() }, 'command line'),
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
    document.title = r === '/' ? 'kanawi' : `${title} | kanawi`;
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
    document.documentElement.dataset.size = s.fontSize;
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
      ...setting('source', 'source', String),
      ...setting('script', 'script', scriptLabel),
      ...setting('mode', 'mode', String),
      ...setting('sentences', 'count', String),
      ...setting('seconds', 'seconds', (v) => `${v}s`),
      ...setting('on mistake', 'onMistake', String),
      { group: 'toggle', title: 'show romaji', run: () => settings.set('showRomaji', !s.showRomaji) },
      ...THEMES.map((t) => ({
        group: 'theme',
        title: t.name,
        preview: () => applyTheme(t),
        run: () => settings.set('theme', t.id),
      })),
    ];
  }

  function showPalette(): void {
    if (paletteOpen) return;
    paletteOpen = true;
    openPalette(commands(), () => {
      paletteOpen = false;
      applyAppearance();
    });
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
  applyAppearance();
  route();
}
