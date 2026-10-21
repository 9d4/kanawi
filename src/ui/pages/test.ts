import { modeLabel, personalBests, unitWords, type TestResult } from '../../core/analytics';
import { Run } from '../../core/run';
import { createSupplier } from '../../core/source';
import { computeStats, type RunStats } from '../../core/stats';
import type { Sentence } from '../../core/types';
import { CHOICES, languageLabel, scriptLabel, SOURCES } from '../../store/settings';
import type { AppContext } from '../context';
import { segmented } from '../controls';
import { lineChart } from '../chart';
import { h, type Page } from '../dom';

const RESTART_KEYS = ['language', 'source', 'script', 'mode', 'count', 'seconds', 'onMistake'];
const isTextField = (t: EventTarget | null): boolean => t instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);

export function testPage(ctx: AppContext): Page {
  const { settings, history } = ctx;
  let run: Run;
  let previous: Sentence | null = null;
  let ticker = 0;

  const configBar = h('div', { class: 'config' });
  const live = h('div', { class: 'live', 'aria-live': 'off' });
  const words = h('div', { class: 'words', lang: 'ja' });
  const typed = h('div', { class: 'typed', 'aria-hidden': 'true' });
  const meaning = h('div', { class: 'meaning' });
  const notice = h('div', { class: 'notice', role: 'status' });
  const restartBtn = h(
    'button',
    { type: 'button', class: 'restart', title: 'restart test (tab + enter)', 'aria-label': 'restart test', onClick: () => start() },
    '↻',
  );
  const play = h(
    'div',
    { class: 'play' },
    live,
    words,
    typed,
    meaning,
    notice,
    h('div', { class: 'restart-row' }, restartBtn),
    h('p', { class: 'hint' }, 'tab + enter: restart · esc: command line'),
  );
  const results = h('div', { class: 'results', hidden: true });
  // Soft keyboards need a focused text field. It always holds one sentinel character so that
  // a delete key still produces an input event, and it is invisible to everyone else.
  const SENTINEL = '.';
  const capture = h('input', {
    class: 'capture',
    type: 'text',
    value: SENTINEL,
    'aria-label': 'type here',
    autocomplete: 'off',
    autocapitalize: 'none',
    autocorrect: 'off',
    spellcheck: false,
    inputmode: 'text',
    enterkeyhint: 'done',
  });
  capture.addEventListener('input', () => {
    const typedNow = capture.value;
    capture.value = SENTINEL;
    if (typedNow.length === 0) {
      backspace();
      return;
    }
    if (!typedNow.startsWith(SENTINEL)) return;
    for (const ch of typedNow.slice(1)) pressChar(ch);
  });
  const tapHint = h('p', { class: 'tap-hint' }, 'tap the sentence to open the keyboard');
  words.addEventListener('pointerdown', () => capture.focus());
  const el = h('section', { class: 'test' }, configBar, play, results, capture);
  play.append(tapHint);

  function buildConfig(): void {
    const s = settings.get();
    configBar.replaceChildren(
      segmented(CHOICES.language, s.language, (v) => void ctx.setLanguage(v), languageLabel),
      segmented(SOURCES[s.language], s.source, (v) => settings.set('source', v)),
      s.language === 'ja' && s.source === 'sentences'
        ? segmented(CHOICES.script, s.script, (v) => settings.set('script', v), scriptLabel)
        : '',
      segmented(
        CHOICES.mode,
        s.mode,
        (v) => settings.set('mode', v),
        (v) => (v === 'count' ? 'count' : 'time'),
      ),
      s.mode === 'count'
        ? segmented(CHOICES.count, s.count, (v) => settings.set('count', v))
        : segmented(
            CHOICES.seconds,
            s.seconds,
            (v) => settings.set('seconds', v),
            (v) => `${v}s`,
          ),
    );
  }

  function start(): void {
    const s = settings.get();
    window.clearInterval(ticker);
    run = new Run(
      createSupplier({ source: s.source, script: s.script, language: s.language, bank: ctx.bank(), stats: () => history.kanaStats() }),
      s.mode === 'time' ? { type: 'time', amount: s.seconds } : { type: 'count', amount: s.count },
      s.onMistake,
    );
    previous = null;
    results.hidden = true;
    play.hidden = false;
    document.body.classList.remove('typing');
    notice.textContent = '';
    buildSentence();
    paintLive();
  }

  function buildSentence(): void {
    words.lang = settings.get().language;
    words.replaceChildren(...run.units.map((u) => h('span', { class: 'u', 'data-r': u.opts[0] }, u.disp)));
    paint();
    const next = run.sentence;
    meaning.textContent =
      settings.get().meaning === 'always' ? describe(next) : previous && settings.get().meaning === 'after' ? describe(previous) : '';
  }

  const describe = (s: Sentence): string => (s.english ? (s.original ? `${s.original}  |  ${s.english}` : s.english) : '');

  function paint(wrong = false): void {
    words.classList.toggle('romaji', settings.get().showRomaji);
    [...words.children].forEach((node, i) => {
      const status = run.status[i];
      node.className =
        'u' + (status === 'wrong' ? ' wrong' : status === 'correct' ? ' ok' : '') + (i === run.idx ? ` cur${wrong ? ' bad' : ''}` : '');
    });
    typed.textContent = run.buf;
  }

  const clock = (seconds: number): string => {
    const s = Math.max(0, Math.floor(seconds));
    return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
  };

  /** Timed runs count down; count runs count up, like Monkeytype. */
  function paintLive(): void {
    const now = performance.now();
    const elapsed = run.elapsedMs(now) / 1000;
    const timed = run.limit.type === 'time';
    const timer = timed ? clock(Math.ceil(run.limit.amount - elapsed)) : clock(elapsed);
    const parts: HTMLElement[] = [h('span', { class: 'timer' }, run.started || timed ? timer : '0')];
    if (!timed) parts.push(h('span', { class: 'progress' }, `${run.sentencesDone}/${run.limit.amount}`));
    live.replaceChildren(...parts);
  }

  function finish(): void {
    window.clearInterval(ticker);
    const now = performance.now();
    const stats = computeStats(run, now);
    document.body.classList.remove('typing');
    const s = settings.get();
    const result: TestResult = {
      ts: Date.now(),
      mode: s.mode,
      amount: s.mode === 'time' ? s.seconds : s.count,
      language: s.language,
      source: s.source,
      script: s.script,
      kpm: stats.kpm,
      wpm: stats.wpm,
      raw: stats.raw,
      accuracy: stats.accuracy,
      consistency: stats.consistency,
      seconds: stats.seconds,
      kana: stats.kana,
      errors: stats.errors,
    };
    const counted = run.completions.length > 0;
    const best = personalBests(history.results()).find((b) => b.label === modeLabel(result));
    const isBest = counted && (!best || stats.kpm > best.kpm);
    if (counted) history.add(result, run.kana);
    showResults(result, stats, isBest && history.results().length > 1);
  }

  function showResults(result: TestResult, stats: RunStats, isBest: boolean): void {
    play.hidden = true;
    results.hidden = false;
    const chart = lineChart({
      series: [
        { label: 'kpm', values: stats.series.kpm, color: 'var(--main)' },
        { label: 'raw', values: stats.series.raw, color: 'var(--sub)', dashed: true },
      ],
      labels: stats.series.kpm.map((_, i) => String(i + 1)),
      summary: `${unitWords(result.language).perMin} for each second of the test. Final speed ${stats.kpm}, raw ${stats.raw}, ${stats.errors} mistakes.`,
      markers: stats.series.errors.flatMap((n, i) => Array<number>(Math.min(n, 3)).fill(i)),
    });
    const stat = (label: string, value: string, big = false): HTMLElement =>
      h('div', { class: big ? 'stat big' : 'stat' }, h('span', {}, label), h('strong', {}, value));
    const weakBtn = stats.errors
      ? h(
          'button',
          {
            type: 'button',
            class: 'btn',
            onClick: () => {
              settings.set('source', 'weak');
            },
          },
          'drill weak kana',
        )
      : null;
    const again = h('button', { type: 'button', class: 'btn primary', id: 'again', onClick: () => start() }, 'next test  (enter)');
    results.replaceChildren(
      h(
        'div',
        { class: 'result-top' },
        h(
          'div',
          { class: 'result-main' },
          stat(unitWords(result.language).rate, String(stats.kpm), true),
          stat('wpm', String(stats.wpm), true),
          stat('accuracy', `${stats.accuracy}%`, true),
          isBest ? h('div', { class: 'badge' }, 'new personal best') : null,
        ),
        h(
          'div',
          { class: 'chart-wrap' },
          chart,
          h(
            'div',
            { class: 'legend' },
            h('span', { class: 'k main' }, unitWords(result.language).perMin),
            h('span', { class: 'k sub' }, 'raw'),
            h('span', { class: 'k miss' }, '× mistake'),
          ),
        ),
      ),
      h(
        'div',
        { class: 'result-row' },
        stat('test', modeLabel(result)),
        stat('raw', String(stats.raw)),
        stat('raw wpm', String(stats.rawWpm)),
        stat('consistency', `${stats.consistency}%`),
        stat('time', `${stats.seconds}s`),
        stat(unitWords(result.language).unit, String(stats.kana)),
        stat('mistakes', String(stats.errors)),
      ),
      h('div', { class: 'result-actions' }, again, weakBtn),
    );
    again.focus({ preventScroll: true });
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (ctx.isPaletteOpen() || (isTextField(e.target) && e.target !== capture)) return;
    // A button the user reached with the keyboard keeps its normal behaviour: space and enter activate it.
    const focused = document.activeElement;
    const keyboardFocus = focused instanceof HTMLElement && focused !== document.body && focused.matches(':focus-visible');
    if (keyboardFocus && (e.key === ' ' || e.key === 'Enter') && focused.matches('button, a')) return;
    if (e.key === 'Tab') {
      // First tab jumps to restart (tab + enter); once something is focused, tab moves on as usual.
      if (e.shiftKey || keyboardFocus) return;
      e.preventDefault();
      (results.hidden ? restartBtn : (results.querySelector('#again') as HTMLElement | null))?.focus();
      return;
    }
    if (!results.hidden) {
      if (e.key === 'Enter' && focused?.tagName !== 'BUTTON') start();
      return;
    }
    if (e.key === 'Process' || e.isComposing) {
      notice.textContent = 'Your Japanese input method is on. Switch it to English letters and type romaji.';
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      backspace();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    e.preventDefault();
    if (document.activeElement !== capture) (document.activeElement as HTMLElement | null)?.blur();
    pressChar(e.key);
  }

  function backspace(): void {
    if (!results.hidden) return;
    run.backspace();
    paint();
  }

  /** One typed character, from a physical key or from the touch input. */
  function pressChar(key: string): void {
    if (!results.hidden) return;
    notice.textContent = '';
    const wasStarted = run.started;
    const sentencesBefore = run.sentencesDone;
    const before = run.sentence;
    const outcome = run.press(key.toLowerCase(), performance.now());
    if (!wasStarted && run.started) {
      document.body.classList.add('typing');
      ticker = window.setInterval(() => {
        if (run.tick(performance.now())) finish();
        else paintLive();
      }, 200);
    }
    if (run.finished) return finish();
    if (run.sentencesDone > sentencesBefore) {
      previous = before;
      buildSentence();
    } else {
      paint(outcome === 'wrong' && settings.get().onMistake === 'stop');
    }
    paintLive();
  }

  const onMouseMove = (): void => document.body.classList.remove('typing');
  const unsubscribe = settings.subscribe((_, key) => {
    if (RESTART_KEYS.includes(key)) {
      buildConfig();
      start();
    } else if (!run.finished) {
      buildSentence();
      paintLive();
    }
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('mousemove', onMouseMove);
  ctx.restartTest = start;
  buildConfig();
  start();

  return {
    el,
    destroy() {
      window.clearInterval(ticker);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousemove', onMouseMove);
      document.body.classList.remove('typing');
      ctx.restartTest = null;
      unsubscribe();
    },
  };
}
