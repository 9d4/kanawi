import { formatDuration, modeLabel, personalBests, summarize, unitWords } from '../../core/analytics';
import { kanaRows } from '../../core/kanastats';
import { weakness } from '../../core/drills';
import type { KanaStat } from '../../core/types';
import { HEAT_MAX } from '../../data/themes';
import { DAKUTEN, GOJUON, HANGUL_CONSONANTS, HANGUL_VOWELS, YOON } from '../../data/grid';
import type { AppContext } from '../context';
import { segmented } from '../controls';
import { lineChart } from '../chart';
import { h, type Page } from '../dom';
import { kanaGrid } from '../kanagrid';

type Metric = 'accuracy' | 'speed';

export function statsPage(ctx: AppContext): Page {
  let metric: Metric = 'accuracy';
  const el = h('section', { class: 'stats' });

  function render(): void {
    const language = ctx.settings.get().language;
    const words = unitWords(language);
    const results = ctx.history.results().filter((r) => (r.language ?? 'ja') === language);
    if (results.length === 0) {
      el.replaceChildren(
        h(
          'div',
          { class: 'empty-state' },
          h('h2', {}, 'No tests yet'),
          h('p', {}, 'Finish a test and your numbers show up here.'),
          h('button', { class: 'btn primary', type: 'button', onClick: () => ctx.navigate('/') }, 'start typing'),
        ),
      );
      return;
    }
    const sum = summarize(results);
    const card = (label: string, value: string): HTMLElement => h('div', { class: 'card' }, h('span', {}, label), h('strong', {}, value));
    const recent = results.slice(-50);
    const labels = recent.map((_, i) => String(results.length - recent.length + i + 1));
    const pointTitle = (i: number): string =>
      `test ${labels[i]}, ${new Date(recent[i]?.ts ?? 0).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;

    el.replaceChildren(
      h(
        'div',
        { class: 'cards' },
        card('tests', String(sum.tests)),
        card('time typing', formatDuration(sum.seconds)),
        card(`${words.unit} typed`, String(sum.kana)),
        card(`best ${words.rate}`, String(sum.bestKpm)),
        card('best wpm', sum.bestWpm ? String(sum.bestWpm) : '-'),
        card(`avg ${words.rate} (last 10)`, String(sum.avgKpm)),
        card('avg accuracy (last 10)', `${sum.avgAccuracy}%`),
      ),
      h('h2', {}, 'speed'),
      h(
        'div',
        { class: 'chart-wrap' },
        lineChart({
          series: [{ label: 'kpm', values: recent.map((r) => r.kpm), color: 'var(--main)' }],
          labels,
          pointTitle,
          yLabel: words.perMin,
          summary: `${words.perMin} over your last ${recent.length} ${recent.length === 1 ? 'test' : 'tests'}, newest on the right. Latest ${recent[recent.length - 1]?.kpm ?? 0}.`,
        }),
      ),
      h('h2', {}, 'accuracy'),
      h(
        'div',
        { class: 'chart-wrap' },
        lineChart({
          series: [{ label: 'accuracy', values: recent.map((r) => r.accuracy), color: 'var(--text)' }],
          labels,
          pointTitle,
          yLabel: 'accuracy %',
          summary: `Accuracy percent over your last ${recent.length} ${recent.length === 1 ? 'test' : 'tests'}, newest on the right. Latest ${recent[recent.length - 1]?.accuracy ?? 0}%.`,
        }),
      ),
      h('h2', {}, 'personal bests'),
      table(
        ['test', words.rate, 'accuracy'],
        personalBests(results).map((b) => [b.label, String(b.kpm), `${b.accuracy}%`]),
      ),
      h('h2', {}, language === 'ko' ? 'letters' : 'kana'),
      h(
        'div',
        { class: 'row' },
        segmented(['accuracy', 'speed'] as const, metric, (m) => {
          metric = m;
          render();
        }),
        h('span', { class: 'muted' }, metric === 'accuracy' ? 'redder means more mistakes' : 'redder means slower'),
      ),
      heatmap(ctx.history.kanaStats(), metric, ctx.settings.get().language),
      weakList(ctx.history.kanaStats(), language),
      h('h2', {}, 'recent tests'),
      table(
        ['when', 'test', words.rate, 'wpm', 'accuracy', 'consistency'],
        results
          .slice(-15)
          .reverse()
          .map((r) => [
            new Date(r.ts).toLocaleString(),
            modeLabel(r),
            String(r.kpm),
            r.wpm === undefined ? '-' : String(r.wpm),
            `${r.accuracy}%`,
            `${r.consistency}%`,
          ]),
      ),
    );
  }

  render();
  return { el, destroy() {} };
}

function table(head: string[], rows: string[][]): HTMLElement {
  return h(
    'div',
    { class: 'table-wrap' },
    h(
      'table',
      {},
      h('thead', {}, h('tr', {}, ...head.map((c) => h('th', {}, c)))),
      h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c) => h('td', {}, c))))),
    ),
  );
}

function heatmap(stats: Record<string, KanaStat>, metric: Metric, language: string): HTMLElement {
  const rows = new Map(kanaRows(stats).map((r) => [r.kana, r]));
  const slowest = Math.max(1, ...[...rows.values()].map((r) => r.avgMs));
  const cell = (kana: string) => {
    const r = rows.get(kana);
    if (!r || r.attempts === 0) return { sub: '', cls: 'idle', title: `${kana}: not practised yet` };
    const bad = metric === 'accuracy' ? (100 - r.accuracy) / 100 : r.avgMs / slowest;
    const pct = Math.round(Math.min(1, bad) * HEAT_MAX * 100);
    return {
      sub: metric === 'accuracy' ? `${r.accuracy}%` : `${r.avgMs}ms`,
      style: `background:color-mix(in srgb, var(--error) ${pct}%, var(--bg-alt))`,
      title: `${kana}: ${r.accuracy}% accurate, ${r.avgMs} ms average, ${r.attempts} tries`,
    };
  };
  const block = (name: string, script: 'hiragana' | 'katakana'): HTMLElement =>
    h(
      'div',
      { class: 'heat-block' },
      h('h3', {}, name),
      kanaGrid(GOJUON, script, cell),
      kanaGrid(DAKUTEN, script, cell),
      kanaGrid(
        YOON.map((r) => r),
        script,
        cell,
      ),
    );
  if (language === 'ko') {
    return h(
      'div',
      { class: 'heat' },
      h('div', { class: 'heat-block' }, h('h3', {}, 'consonants'), kanaGrid(HANGUL_CONSONANTS, 'hiragana', cell)),
      h('div', { class: 'heat-block' }, h('h3', {}, 'vowels'), kanaGrid(HANGUL_VOWELS, 'hiragana', cell)),
    );
  }
  return h('div', { class: 'heat' }, block('hiragana', 'hiragana'), block('katakana', 'katakana'));
}

function weakList(stats: Record<string, KanaStat>, language: string): HTMLElement {
  const own = language === 'ko' ? /^[ㄱ-ㅣ]$/ : /^[ぁ-ヺー]+$/;
  const worst = Object.entries(stats)
    .filter(([k, s]) => own.test(k) && s.n >= 3 && s.e > 0)
    .sort(([, a], [, b]) => weakness(b) - weakness(a))
    .slice(0, 8);
  if (worst.length === 0)
    return h('p', { class: 'muted' }, 'Keep typing: once a kana has a few mistakes, your weak spots are listed here.');
  return h(
    'div',
    {},
    h('h3', {}, language === 'ko' ? 'weakest letters' : 'weakest kana'),
    table(
      [language === 'ko' ? 'letter' : 'kana', 'accuracy', 'avg speed', 'you often typed'],
      worst.map(([k, s]) => [
        k,
        `${Math.round(((s.n - s.e) / s.n) * 100)}%`,
        s.t ? `${Math.round(s.ms / s.t)} ms` : '-',
        Object.entries(s.mix ?? {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([t, c]) => `${t} (${c})`)
          .join('  ') || '-',
      ]),
    ),
  );
}
