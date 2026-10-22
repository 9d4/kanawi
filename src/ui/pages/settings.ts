import { THEMES } from '../../data/themes';
import { CHOICES, kanjiLabel, languageLabel, scriptLabel } from '../../store/settings';
import type { AppContext } from '../context';
import { field, segmented } from '../controls';
import { h, type Page } from '../dom';
import type { Language } from '../../core/source';
import { FONT_NOTES, loadFont } from '../fonts';
import { offlineReady, offlineSupported, planFontDownload } from '../../pwa';

export function settingsPage(ctx: AppContext): Page {
  const { settings, history } = ctx;
  const el = h('section', { class: 'settings' });
  // Which language the font preview shows; separate from the practice language so either can be compared.
  let previewLang: Language = settings.get().language;
  const message = h('p', { class: 'muted', role: 'status' });

  function render(): void {
    const s = settings.get();
    loadFont(s.font, previewLang);
    const themes = h(
      'div',
      { class: 'themes' },
      ...THEMES.map((t) =>
        h(
          'button',
          {
            type: 'button',
            class: 'theme' + (t.id === s.theme ? ' on' : ''),
            'aria-pressed': String(t.id === s.theme),
            style: `background:${t.bg};color:${t.text};--c-main:${t.main};--c-sub:${t.sub};--c-err:${t.error}`,
            onClick: () => settings.set('theme', t.id),
          },
          h('span', { class: 'name' }, t.name),
          h(
            'span',
            { class: 'dots' },
            h('i', { style: `background:${t.main}` }),
            h('i', { style: `background:${t.sub}` }),
            h('i', { style: `background:${t.error}` }),
          ),
        ),
      ),
    );

    el.replaceChildren(
      h('h2', {}, 'theme'),
      themes,
      h('h2', {}, 'behaviour'),
      field(
        'language',
        'what you practise. each language keeps its own sentences and drills.',
        segmented(CHOICES.language, s.language, (v) => void ctx.setLanguage(v), languageLabel),
      ),
      field(
        'on mistake',
        'continue moves on to the next kana (like Monkeytype). stop waits until you type it right.',
        segmented(CHOICES.onMistake, s.onMistake, (v) => settings.set('onMistake', v)),
      ),
      ...(s.language === 'ja'
        ? [
            field(
              'sentence script',
              'mixed keeps each sentence as written (hiragana, plus katakana for foreign words). hiragana or katakana converts everything to one script.',
              segmented(CHOICES.script, s.script, (v) => settings.set('script', v), scriptLabel),
            ),
          ]
        : []),
      field(
        'show romaji',
        'prints the expected romaji under each kana or Hangul syllable. good while learning.',
        segmented(['off', 'on'] as const, s.showRomaji ? 'on' : 'off', (v) => settings.set('showRomaji', v === 'on')),
      ),
      field(
        'grammar colours',
        s.language === 'ja'
          ? 'tints the kana you have not typed yet: particles, verb and adjective endings, and particles read differently from how they are written (は wa, へ e, を o).'
          : 'tints the syllables you have not typed yet: particles, verb and adjective endings, and syllables that are said differently from how they are written, in a colour for each kind of change (밥을 is said 바블).',
        h(
          'div',
          { class: 'legend-wrap' },
          segmented(['off', 'on'] as const, s.patterns ? 'on' : 'off', (v) => settings.set('patterns', v === 'on')),
          h(
            'p',
            { class: 'legend', lang: s.language },
            h('span', { class: 'g-particle' }, 'particle'),
            ...(s.language === 'ja'
              ? [h('span', { class: 'g-sound' }, 'read differently')]
              : [
                  h('span', { class: 'g-sound s-link' }, 'batchim moves on'),
                  h('span', { class: 'g-sound s-harden' }, 'harder'),
                  h('span', { class: 'g-sound s-nasal' }, 'nasal, ㄹ'),
                  h('span', { class: 'g-sound s-final' }, 'batchim changes'),
                ]),
            h('span', { class: 'g-ending' }, 'ending'),
          ),
        ),
      ),
      field(
        'pronunciation',
        s.language === 'ja'
          ? 'also accepts how a sentence is said, not only how it is written: the particles は, へ and を can be typed wa, e and o.'
          : 'also accepts how a sentence is said, not only how it is written: 입니다 can be typed imnida as well as ibnida.',
        segmented(['off', 'on'] as const, s.pronunciation ? 'on' : 'off', (v) => settings.set('pronunciation', v === 'on')),
      ),
      field(
        'grammar notes',
        'hover a tinted particle or ending to see what it does, how to use it and examples. After each sentence, chips for its particles and endings let you read them again, and tap works on touch screens.',
        segmented(['off', 'on'] as const, s.notes ? 'on' : 'off', (v) => settings.set('notes', v === 'on')),
      ),
      field(
        'struggle hints',
        'after you miss the same syllable twice (backspace included), shows what to type for it. The miss still counts.',
        segmented(['off', 'on'] as const, s.hints ? 'on' : 'off', (v) => settings.set('hints', v === 'on')),
      ),
      field(
        'meaning',
        'show the kanji version and English translation of sentences.',
        segmented(
          CHOICES.meaning,
          s.meaning,
          (v) => settings.set('meaning', v),
          (v) => (v === 'after' ? 'after finishing' : v),
        ),
      ),
      field(
        'main speed',
        'the big number on the results screen. wpm counts letters like Monkeytype (5 letters per word), so you can compare with it. native counts kana or syllables per minute.',
        segmented(CHOICES.headline, s.headline, (v) => settings.set('headline', v)),
      ),
      field(
        'kanji',
        'how sentences with kanji look. furigana shows the kanji big with the kana you type above it (not while romaji hints are on). small kanji shows the kana big with the kanji small above it. kana only shows just kana.',
        segmented(CHOICES.kanji, s.kanji, (v) => settings.set('kanji', v), kanjiLabel),
      ),
      field(
        'font',
        'the typeface of the practice text. The handwriting ones draw some letters the way people write them by hand: さ with its lower stroke joined or apart, ㅎ with a tick instead of a flat bar. Seeing both helps you read real handwriting.',
        segmented(CHOICES.font, s.font, (v) => settings.set('font', v)),
      ),
      h(
        'div',
        { class: 'font-sample' },
        h(
          'div',
          { class: 'font-sample-head' },
          h('p', { class: 'muted' }, FONT_NOTES[s.font]),
          segmented(
            CHOICES.language,
            previewLang,
            (v) => {
              previewLang = v;
              render();
            },
            languageLabel,
          ),
        ),
        h('p', { class: 'font-preview', lang: previewLang }, previewLang === 'ko' ? '하호히해 허흐 한국어' : 'さきらりふ ねわれめ きょう'),
      ),
      field(
        'text size',
        undefined,
        segmented(CHOICES.fontSize, s.fontSize, (v) => settings.set('fontSize', v)),
      ),
      ...(offlineSupported
        ? [
            h('h2', {}, 'offline'),
            h(
              'p',
              { class: 'muted' },
              'kanawi works without a connection, and can be installed from your browser menu. Every sentence set and the default font are saved on your first visit. Other fonts are saved the first time you use them.',
            ),
            h('div', { class: 'row' }, fontsButton),
            offlineMessage,
          ]
        : []),
      h('h2', {}, 'your data'),
      h('p', { class: 'muted' }, 'Everything stays in this browser. Export a backup to move it to another device.'),
      h(
        'div',
        { class: 'row' },
        h('button', { type: 'button', class: 'btn', onClick: exportData }, 'export'),
        h('button', { type: 'button', class: 'btn', onClick: () => file.click() }, 'import'),
        h('button', { type: 'button', class: 'btn danger', onClick: clearData }, 'delete all history'),
      ),
      message,
      file,
    );
  }

  const offlineMessage = h('p', { class: 'muted', role: 'status' });
  const fontsButton = h('button', { type: 'button', class: 'btn', onClick: () => void saveFonts() }, 'save all fonts for offline');
  if (offlineSupported) {
    void offlineReady.then((ready) => {
      offlineMessage.textContent = ready ? 'Ready to use offline.' : 'Not saved for offline use yet. Reload once online.';
    });
  }

  async function saveFonts(): Promise<void> {
    fontsButton.disabled = true;
    try {
      const plan = await planFontDownload();
      if (!plan.total) {
        offlineMessage.textContent = 'All fonts are already saved.';
        return;
      }
      const mb = Math.max(1, Math.round(plan.bytes / 1e6));
      if (!confirm(`Save ${plan.total} font files (about ${mb} MB) for offline use?`)) return;
      const { failed } = await plan.run((done) => (offlineMessage.textContent = `Saving fonts ${done} of ${plan.total}`));
      offlineMessage.textContent = failed ? `${failed} files could not be saved. Check your connection and try again.` : 'All fonts saved.';
    } catch {
      offlineMessage.textContent = 'Could not reach the font list. Check your connection and try again.';
    } finally {
      fontsButton.disabled = false;
    }
  }

  const file = h('input', { type: 'file', accept: 'application/json', hidden: true, onChange: importData });

  function exportData(): void {
    const blob = new Blob([JSON.stringify(history.export(settings.get()), null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `kanawi-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importData(): Promise<void> {
    const f = file.files?.[0];
    if (!f) return;
    try {
      const data = history.import(JSON.parse(await f.text()));
      if (data.settings) settings.replace(data.settings);
      message.textContent = `Imported ${data.history.length} ${data.history.length === 1 ? 'test' : 'tests'}.`;
    } catch (e) {
      message.textContent = e instanceof SyntaxError || !(e instanceof Error) ? 'That file is not a kanawi backup.' : e.message;
    }
    file.value = '';
  }

  function clearData(): void {
    if (!confirm('Delete all saved tests and kana statistics? This cannot be undone.')) return;
    history.clear();
    message.textContent = 'History deleted.';
  }

  const unsubscribe = settings.subscribe(render);
  render();
  return { el, destroy: unsubscribe };
}
