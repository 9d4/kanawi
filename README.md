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
npm run data       # regenerate the sentence sets (see below)
```

In `npm run dev`, `?find=君` practises only sentences containing that text (kanji, kana or English), handy for checking a reading. It is stripped from production builds.

kanawi is an installable PWA and works offline: a service worker (`vite-plugin-pwa`) caches the app, every sentence set and the default font on the first visit. Other fonts are cached when first used, or all at once from settings. A new version waits behind a "reload" toast. App icons are rendered from `design/icon*.svg` with `npm run icons`.

### Sentence data

`npm run data` rebuilds `src/data/sets` and `src/data/gloss` from Tatoeba.

```sh
# one-time setup
python3 -m venv scripts/.cache/venv
scripts/.cache/venv/bin/pip install pykakasi sudachipy sudachidict_core kiwipiepy typesafe-sdk

# rebuild (no API key needed)
npm run data

# add readings for new sentences: Jev needs a key from console.typesafe.ai
# (without one, unseen words keep the rule-based reading)
export TYPESAFE_API_KEY=...
npm run data          # then commit scripts/readings-cache.json

# check how one sentence is read and what Jev answers (writes nothing)
scripts/.cache/venv/bin/python scripts/build_sentences.py \
  --sentence "君に会いたい。" --english "I want to see you."
```

How a kanji reading is chosen, first match wins:

1. `READING_OVERRIDES` in `scripts/build_sentences.py`
2. [Jev](https://docs.typesafe.ai), when the candidates disagree, using the whole sentence (answers are cached in `scripts/readings-cache.json`)
3. Sudachi plus a few rules

## Credits and licence

- Code: MIT
- Practice fonts (Noto, Zen Maru Gothic, Gothic A1, Klee One, Yomogi, Nanum Pen Script, Gaegu, Hi Melody): SIL OFL 1.1, see `public/fonts/LICENSES.txt`
- Sentences and translations: [Tatoeba](https://tatoeba.org), CC BY 2.0 FR
- Word meanings in `src/data/gloss`: [JMdict](https://www.edrdg.org/jmdict/edict_doc.html) (EDRDG, via jmdict-simplified) and English Wiktionary via [kaikki.org](https://kaikki.org), both CC BY-SA 4.0
- JLPT levels: worked out from the [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks) word lists (MIT, based on tanos.co.uk) with [Sudachi](https://github.com/WorksApplications/SudachiPy). Only the level labels are used, no list text is shipped
- Interaction design inspired by [Monkeytype](https://monkeytype.com). No Monkeytype code or assets are used
