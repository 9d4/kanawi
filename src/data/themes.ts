export interface Theme {
  id: string;
  name: string;
  /** Page background. */
  bg: string;
  /** Raised surfaces: inputs, cards, palette. */
  bgAlt: string;
  /** Accent: caret, headings, active controls. */
  main: string;
  /** Untyped text and secondary labels. */
  sub: string;
  /** Typed text. */
  text: string;
  /** Mistakes. */
  error: string;
}

export const THEMES: readonly Theme[] = [
  { id: 'kanawi', name: 'kanawi', bg: '#1c1f2a', bgAlt: '#151821', main: '#f2a65a', sub: '#828897', text: '#d7dae0', error: '#e55961' },
  { id: 'sumi', name: 'sumi (ink)', bg: '#161616', bgAlt: '#0f0f0f', main: '#f0f0f0', sub: '#818181', text: '#b9b9b9', error: '#d35a5a' },
  { id: 'sakura', name: 'sakura', bg: '#fbeff0', bgAlt: '#f3dde0', main: '#87364d', sub: '#735e63', text: '#594247', error: '#b3261e' },
  { id: 'matcha', name: 'matcha', bg: '#1f2a22', bgAlt: '#18211b', main: '#a3d66b', sub: '#849589', text: '#dbe6d5', error: '#e07a5f' },
  { id: 'fuji', name: 'fuji', bg: '#eef2f7', bgAlt: '#dfe6ef', main: '#2d558c', sub: '#5e6672', text: '#2c3a4f', error: '#ae3f3f' },
  { id: 'paper', name: 'paper', bg: '#f4f1ea', bgAlt: '#e8e3d8', main: '#275c4e', sub: '#686358', text: '#3a362f', error: '#a84336' },
  { id: 'nord', name: 'nord', bg: '#2e3440', bgAlt: '#272c36', main: '#95c7d5', sub: '#959eaf', text: '#d8dee9', error: '#d08c92' },
  { id: 'dracula', name: 'dracula', bg: '#282a36', bgAlt: '#21222c', main: '#c49ffa', sub: '#8692b9', text: '#f8f8f2', error: '#ff5858' },
  { id: 'gruvbox', name: 'gruvbox', bg: '#282828', bgAlt: '#1d2021', main: '#fabd2f', sub: '#998f86', text: '#ebdbb2', error: '#fb5844' },
  {
    id: 'solarized-dark',
    name: 'solarized dark',
    bg: '#002b36',
    bgAlt: '#00212b',
    main: '#c5a236',
    sub: '#829298',
    text: '#a9b4b4',
    error: '#e56765',
  },
  {
    id: 'solarized-light',
    name: 'solarized light',
    bg: '#fdf6e3',
    bgAlt: '#eee8d5',
    main: '#185986',
    sub: '#606969',
    text: '#3e4e53',
    error: '#c22c29',
  },
  {
    id: 'tokyo-night',
    name: 'tokyo night',
    bg: '#1a1b26',
    bgAlt: '#16161e',
    main: '#7aa2f7',
    sub: '#7d84a4',
    text: '#c0caf5',
    error: '#f7768e',
  },
  {
    id: 'rose-pine',
    name: 'rosé pine',
    bg: '#191724',
    bgAlt: '#1f1d2e',
    main: '#ebbcba',
    sub: '#88859c',
    text: '#e0def4',
    error: '#eb6f92',
  },
  { id: 'mocha', name: 'mocha', bg: '#1e1e2e', bgAlt: '#181825', main: '#cba6f7', sub: '#848799', text: '#cdd6f4', error: '#f38ba8' },
  { id: 'deep-sea', name: 'deep sea', bg: '#0f1c2b', bgAlt: '#0a141f', main: '#4fd1c5', sub: '#778898', text: '#cfe3ee', error: '#ff6b6b' },
  {
    id: 'high-contrast',
    name: 'high contrast',
    bg: '#000000',
    bgAlt: '#111111',
    main: '#ffe600',
    sub: '#8a8a8a',
    text: '#ffffff',
    error: '#ff4d4d',
  },
];

/** Largest share of --error mixed into a stats heatmap tile. Capped so tile text keeps AA contrast in every theme. */
export const HEAT_MAX = 0.25;

export const THEME_IDS = THEMES.map((t) => t.id);

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  const s = root.style;
  s.setProperty('--bg', theme.bg);
  s.setProperty('--bg-alt', theme.bgAlt);
  s.setProperty('--main', theme.main);
  s.setProperty('--sub', theme.sub);
  s.setProperty('--text', theme.text);
  s.setProperty('--error', theme.error);
}

export const themeById = (id: string): Theme => THEMES.find((t) => t.id === id) ?? (THEMES[0] as Theme);
