# kanawi

A free, Monkeytype-style typing trainer for **reading hiragana, katakana and Hangul**. You see Japanese in kana (or Korean in Hangul) and type it as plain romaji. No Japanese or Korean input method needed.

- Real example sentences (with kanji and English shown after each one), kana drills, and a "weak" drill built from your own mistakes, and a Korean mode with Revised Romanization typing (letter drills, batchim drills and 9,985 sentences)
- Continue-on-mistake (default) or stop-on-mistake
- `tab` + `enter` restarts, `esc` opens a command line (themes, modes, pages)
- 16 themes
- Analytics: speed and accuracy charts, personal bests, a per-kana heatmap, and the kana you confuse most
- Everything stays in your browser. Export and import a JSON backup.

## Develop

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests, including "every sentence is typeable"
npm run build      # typecheck + production build into dist/
```

kanawi is an installable PWA and works offline: a service worker (`vite-plugin-pwa`) caches the app, every sentence set and the default font on the first visit. Other fonts are cached when first used, or all at once from settings. A new version waits behind a "reload" toast. App icons are rendered from `design/icon*.svg` with `npm run icons`.

## How it is laid out

```
src/core/     pure logic, no DOM or storage, fully unit-tested
  kana.ts       kana tables and script conversion
  romaji.ts     kana text -> typing units with every accepted spelling
  run.ts        one test: key handling, mistakes, timing
  stats.ts      kana/min, accuracy, consistency, per-second series
  drills.ts     generated practice text, weak-kana weighting
  source.ts     sentence supplier (bank or drills)
  analytics.ts  summaries over saved results
  kanastats.ts  per-kana statistics
src/store/    localStorage persistence (settings, history), never throws
src/data/     sets/ (the sentence sets, one small file each), themes, chart layouts
src/ui/       DOM pages (test, stats, settings, about), command palette, chart
tests/        vitest
scripts/      build-fonts.mjs trims the @fontsource fonts to the slices the app needs (runs before dev and build)
scripts/      build_sentences.py (Japanese, split into JLPT levels) and build_korean.py (split into length bands) regenerate the sentence sets from Tatoeba, with grammar marks, word splits and word meanings (JMdict, and the English Wiktionary through kaikki.org, about 200 MB, both cached in `scripts/.cache`) from Sudachi and Kiwi. `npm run data` runs both (needs the venv in the script header plus `pip install kiwipiepy`)
```

Add a theme: append an entry to `src/data/themes.ts`. Change the sentences: `npm run data` (see the headers of the two scripts), then `npm test` verifies every sentence can be typed.

## Credits and licence

Code: MIT. Practice fonts (Noto, Zen Maru Gothic, Gothic A1, Klee One, Yomogi, Nanum Pen Script, Gaegu, Hi Melody) are SIL OFL 1.1, see `public/fonts/LICENSES.txt`. Sentences and translations: [Tatoeba](https://tatoeba.org), CC BY 2.0 FR. Word meanings in `src/data/gloss`: [JMdict](https://www.edrdg.org/jmdict/edict_doc.html) (EDRDG, CC BY-SA 4.0, via jmdict-simplified) and the English Wiktionary via [kaikki.org](https://kaikki.org) (CC BY-SA 4.0). JLPT levels are worked out from the [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks) word lists (MIT, based on tanos.co.uk) with [Sudachi](https://github.com/WorksApplications/SudachiPy); only the resulting level labels are used, no list text is shipped. Interaction design inspired by [Monkeytype](https://monkeytype.com); no Monkeytype code or assets are used.
