import { modeLabel, personalBests, unitWords, type TestResult } from '../../core/analytics';
import { Run } from '../../core/run';
import { parseRuby } from '../../core/ruby';
import { createSupplier } from '../../core/source';
import { computeStats, type RunStats } from '../../core/stats';
import type { Sentence } from '../../core/types';
import { activeSet, CHOICES, languageLabel, scriptLabel, setLabel, setsOf, SOURCES, type SetId } from '../../store/settings';
import type { AppContext } from '../context';
import { segmented } from '../controls';
import { lineChart } from '../chart';
import { h, type Page } from '../dom';

const setHint = (language: string): string => (language === 'ja' ? 'JLPT level of the sentences' : 'sentence length, short to long');

const RESTART_KEYS = ['language', 'source', 'jaSet', 'koSet', 'script', 'mode', 'count', 'seconds', 'onMistake'];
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
  const tapHint = h('p', { class: 'tap-hint' }, 'tap here to open the keyboard');
  // Focus from the click, not pointerdown: iOS only opens the keyboard from a click, and a focus set during
  // pointerdown is undone by the browser's own tap handling, which closed the keyboard at once. Skipping the
  // default on pointerdown keeps that handling from stealing the focus.
  play.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' && !(e.target as HTMLElement).closest('button')) e.preventDefault();
  });
  play.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    capture.focus({ preventScroll: true });
  });
  const keyboardState = (): void => {
    el.classList.toggle('kbd-on', document.activeElement === capture);
  };
  capture.addEventListener('focus', keyboardState);
  capture.addEventListener('blur', keyboardState);
  const noHover = window.matchMedia('(hover: none)');
  const sheet = h('div', { class: 'sheet', hidden: true });
  const summary = h('button', { type: 'button', class: 'config-summary', 'aria-haspopup': 'dialog', onClick: () => openSheet() });
  const el = h('section', { class: 'test' }, configBar, summary, play, results, sheet, capture);
  play.append(tapHint);

  /** Compact screens trade the pill rows for one summary line that opens the same choices in a sheet. */
  function openSheet(): void {
    sheet.hidden = false;
    document.body.classList.add('sheet-open');
    (sheet.querySelector('.sheet-done') as HTMLElement | null)?.focus({ preventScroll: true });
  }
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeSheet();
    }
  });
  function closeSheet(): void {
    sheet.hidden = true;
    document.body.classList.remove('sheet-open');
    summary.focus({ preventScroll: true });
  }

  function buildConfig(): void {
    const s = settings.get();
    const sentences = s.source === 'sentences';
    const timed = s.mode === 'time';
    const groups: Array<[string, HTMLElement | null]> = [
      ['language', segmented(CHOICES.language, s.language, (v) => void ctx.setLanguage(v), languageLabel)],
      ['source', segmented(SOURCES[s.language], s.source, (v) => settings.set('source', v))],
      [
        'level',
        sentences ? segmented(setsOf(s.language), activeSet(s), (v: SetId) => void ctx.setSet(v), setLabel, setHint(s.language)) : null,
      ],
      [
        'script',
        s.language === 'ja' && sentences ? segmented(CHOICES.script, s.script, (v) => settings.set('script', v), scriptLabel) : null,
      ],
      ['mode', segmented(CHOICES.mode, s.mode, (v) => settings.set('mode', v))],
      [
        timed ? 'seconds' : 'sentences',
        timed
          ? segmented(
              CHOICES.seconds,
              s.seconds,
              (v) => settings.set('seconds', v),
              (v) => `${v}s`,
            )
          : segmented(CHOICES.count, s.count, (v) => settings.set('count', v)),
      ],
    ];
    configBar.replaceChildren(...groups.map(([, g]) => g ?? ''));
    // The sheet needs its own controls: an element can only live in one place.
    const rows = groups.filter(([, g]) => g).map(([label]) => label);
    const again = [
      segmented(CHOICES.language, s.language, (v) => void ctx.setLanguage(v), languageLabel),
      segmented(SOURCES[s.language], s.source, (v) => settings.set('source', v)),
      sentences ? segmented(setsOf(s.language), activeSet(s), (v: SetId) => void ctx.setSet(v), setLabel, setHint(s.language)) : null,
      s.language === 'ja' && sentences ? segmented(CHOICES.script, s.script, (v) => settings.set('script', v), scriptLabel) : null,
      segmented(CHOICES.mode, s.mode, (v) => settings.set('mode', v)),
      timed
        ? segmented(
            CHOICES.seconds,
            s.seconds,
            (v) => settings.set('seconds', v),
            (v) => `${v}s`,
          )
        : segmented(CHOICES.count, s.count, (v) => settings.set('count', v)),
    ].filter((g): g is HTMLElement => g !== null);
    sheet.replaceChildren(
      h('div', { class: 'sheet-backdrop', onClick: closeSheet }),
      h(
        'div',
        { class: 'sheet-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'test options' },
        ...again.map((g, i) => h('div', { class: 'sheet-row' }, h('span', {}, rows[i] ?? ''), g)),
        h('button', { type: 'button', class: 'btn sheet-done', onClick: closeSheet }, 'done'),
      ),
    );
    const parts = [languageLabel(s.language), s.source];
    if (sentences) parts.push(setLabel(activeSet(s)));
    if (s.language === 'ja' && sentences) parts.push(scriptLabel(s.script));
    parts.push(timed ? `${s.seconds}s` : `${s.count} sentences`);
    summary.textContent = parts.join(' · ');
    summary.setAttribute('aria-label', `test options: ${parts.join(', ')}`);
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

  /** Elements showing each typing unit (a unit can sit in two places when it crosses a kanji boundary). */
  let unitEls: HTMLElement[][] = [];
  /** Kanji shown over the units that read them, coloured by how those units went. */
  let kanjiEls: Array<{ el: HTMLElement; units: number[] }> = [];

  /** Kana only, or kanji with the kana you type above it. */
  function buildWords(): HTMLElement[] {
    const s = settings.get();
    const sentence = run.sentence;
    const unit = (i: number, text: string, first: boolean): HTMLElement => {
      const el = h('span', { class: 'u', ...(first ? { 'data-r': run.units[i]?.opts[0] } : {}) }, text);
      (unitEls[i] ??= []).push(el);
      return el;
    };
    unitEls = [];
    kanjiEls = [];
    // Furigana needs the room under the kana for itself, so it gives way to the romaji hint; small kanji does not.
    const furigana = s.kanji === 'furigana' && !s.showRomaji;
    const small = s.kanji === 'small';
    words.classList.toggle('furi', furigana && !!sentence.ruby);
    if ((!furigana && !small) || !sentence.ruby || s.language !== 'ja') {
      words.classList.remove('furi');
      return run.units.map((u, i) => unit(i, u.disp, true));
    }
    // Walk the sentence by character, working out which unit each character belongs to.
    const unitAt: number[] = [];
    run.units.forEach((u, i) => unitAt.push(...Array.from(u.disp, () => i)));
    const seen = new Set<number>();
    const piece = (from: number, to: number): HTMLElement[] => {
      const out: HTMLElement[] = [];
      let i = from;
      while (i < to) {
        const u = unitAt[i] as number;
        let j = i;
        while (j < to && unitAt[j] === u) j++;
        out.push(unit(u, [...run.sentence.text].slice(i, j).join(''), !seen.has(u)));
        seen.add(u);
        i = j;
      }
      return out;
    };
    const chars = [...sentence.text];
    let pos = 0;
    return parseRuby(sentence.ruby)
      .map((seg) => {
        if (!seg.reading) {
          const len = [...seg.base].length;
          const els = piece(pos, pos + len);
          pos += len;
          return h('span', { class: 'fseg' }, h('span', { class: 'rt' }), h('span', { class: 'rb' }, ...els));
        }
        const len = [...seg.reading].length;
        const els = piece(pos, pos + len);
        const base = h('span', { class: 'kb' }, seg.base);
        kanjiEls.push({ el: base, units: [...new Set(unitAt.slice(pos, pos + len))] });
        pos += len;
        // Furigana: the kana you type above the kanji. Small kanji: the kana as usual with the kanji above it.
        return furigana
          ? h('span', { class: 'fseg' }, h('span', { class: 'rt' }, ...els), base)
          : h('span', { class: 'fseg' }, h('span', { class: 'rt' }, base), h('span', { class: 'rb' }, ...els));
      })
      .concat(
        chars.length > pos
          ? [h('span', { class: 'fseg' }, h('span', { class: 'rt' }), h('span', { class: 'rb' }, ...piece(pos, chars.length)))]
          : [],
      );
  }

  function buildSentence(): void {
    words.lang = settings.get().language;
    words.replaceChildren(...buildWords());
    paint();
    const next = run.sentence;
    meaning.textContent =
      settings.get().meaning === 'always' ? describe(next) : previous && settings.get().meaning === 'after' ? describe(previous) : '';
  }

  const describe = (s: Sentence): string => (s.english ? (s.original ? `${s.original}  |  ${s.english}` : s.english) : '');

  function paint(wrong = false): void {
    words.classList.toggle('romaji', settings.get().showRomaji);
    unitEls.forEach((els, i) => {
      const status = run.status[i];
      const cls =
        'u' + (status === 'wrong' ? ' wrong' : status === 'correct' ? ' ok' : '') + (i === run.idx ? ` cur${wrong ? ' bad' : ''}` : '');
      for (const el of els) el.className = cls;
    });
    for (const { el, units } of kanjiEls) {
      const wrongOne = units.some((u) => run.status[u] === 'wrong');
      const done = units.every((u) => run.status[u] === 'correct' || run.status[u] === 'wrong');
      el.className = 'kb' + (wrongOne ? ' wrong' : done ? ' ok' : units.includes(run.idx) ? ' cur' : '');
    }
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

  // On touch the emulated mouse move after a tap would bring the header back mid-sentence and shift the layout.
  const onMouseMove = (): void => {
    if (!noHover.matches) document.body.classList.remove('typing');
  };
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
      document.body.classList.remove('typing', 'sheet-open');
      ctx.restartTest = null;
      unsubscribe();
    },
  };
}
