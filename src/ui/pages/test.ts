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

  /** Plays the same sentences again, in order, and starts over from the first if a timed run needs more. */
  function replaySupplier(list: readonly Sentence[]): () => Sentence {
    let i = 0;
    return () => list[i++ % list.length] as Sentence;
  }

  function start(replay?: readonly Sentence[]): void {
    const s = settings.get();
    window.clearInterval(ticker);
    run = new Run(
      replay?.length
        ? replaySupplier(replay)
        : createSupplier({ source: s.source, script: s.script, language: s.language, bank: ctx.bank(), stats: () => history.kanaStats() }),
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
    const native = unitWords(result.language);
    const useWpm = settings.get().headline === 'wpm';
    const main = useWpm
      ? { rate: 'wpm', value: stats.wpm, raw: stats.rawWpm, line: stats.series.wpm, rawLine: stats.series.rawWpm, axis: 'words per minute' }
      : { rate: native.rate, value: stats.kpm, raw: stats.raw, line: stats.series.kpm, rawLine: stats.series.raw, axis: native.perMin };
    const other = useWpm ? { rate: native.rate, value: stats.kpm } : { rate: 'wpm', value: stats.wpm };
    const chart = lineChart({
      series: [
        { label: main.rate, values: main.line, color: 'var(--main)' },
        { label: 'raw', values: main.rawLine, color: 'var(--sub)', dashed: true },
      ],
      errors: { label: 'mistakes', values: stats.series.errors },
      yLabel: main.axis,
      labels: main.line.map((_, i) => String(i + 1)),
      pointTitle: (i) => `second ${i + 1}`,
      summary: `${main.axis} for each second of the test. Final speed ${main.value}, raw ${main.raw}, ${stats.errors} mistakes. Use the left and right arrow keys to read each second.`,
    });
    const stat = (label: string, value: string, big = false, hint?: string): HTMLElement =>
      h('div', { class: big ? 'stat big' : 'stat', title: hint }, h('span', {}, label), h('strong', {}, value));
    const weakBtn = stats.errors
      ? h(
          'button',
          { type: 'button', class: 'btn', onClick: () => settings.set('source', 'weak') },
          `drill weak ${result.language === 'ko' ? 'letters' : 'kana'}`,
        )
      : null;
    const again = h('button', { type: 'button', class: 'btn primary', id: 'again', onClick: () => start() }, 'next test  (enter)');
    const repeat = h('button', { type: 'button', class: 'btn', onClick: () => start(run.sentences.slice()) }, 'repeat test');
    const lang = result.language ?? 'ja';
    const review = h(
      'div',
      { class: 'review', id: 'review', hidden: true },
      ...run.records.map((r) =>
        h(
          'div',
          { class: 'review-item' },
          h(
            'div',
            { class: 'review-text', lang },
            ...r.units.map((u, i) =>
              h('span', { class: r.status[i] === 'wrong' ? 'wrong' : r.status[i] === 'correct' ? 'ok' : '' }, u.disp),
            ),
          ),
          h('div', { class: 'review-meaning' }, describe(r.sentence)),
        ),
      ),
    );
    const reviewBtn = run.records.length
      ? h(
          'button',
          {
            type: 'button',
            class: 'btn',
            'aria-expanded': 'false',
            'aria-controls': 'review',
            onClick: () => {
              review.hidden = !review.hidden;
              reviewBtn?.setAttribute('aria-expanded', String(!review.hidden));
              if (reviewBtn) reviewBtn.textContent = review.hidden ? 'show sentences' : 'hide sentences';
            },
          },
          'show sentences',
        )
      : null;
    results.replaceChildren(
      h(
        'div',
        { class: 'result-top' },
        h(
          'div',
          { class: 'result-main' },
          stat(main.rate, String(main.value), true),
          stat('acc', `${stats.accuracy}%`, true),
          isBest ? h('div', { class: 'badge' }, 'new personal best') : null,
        ),
        h(
          'div',
          { class: 'chart-wrap' },
          chart,
          h(
            'div',
            { class: 'legend' },
            h('span', { class: 'k main' }, main.rate),
            h('span', { class: 'k sub' }, 'raw'),
            h('span', { class: 'k miss' }, '× mistake'),
          ),
        ),
      ),
      h(
        'div',
        { class: 'result-row' },
        stat('test', modeLabel(result)),
        stat(other.rate, String(other.value)),
        stat('raw', String(main.raw)),
        stat('letters', `${stats.correctKeys}/${stats.errors}`, false, 'correct letters / mistakes'),
        stat('consistency', `${stats.consistency}%`),
        stat('time', `${stats.seconds}s`),
      ),
      h('div', { class: 'result-actions' }, again, repeat, reviewBtn, weakBtn),
      review,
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
