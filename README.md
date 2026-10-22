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

`npm run data` rebuilds `src/data/sets` and `src/data/gloss` from Tatoeba. Set it up once:

```sh
python3 -m venv scripts/.cache/venv
scripts/.cache/venv/bin/pip install pykakasi sudachipy sudachidict_core kiwipiepy typesafe-sdk
```

Kanji readings come from Sudachi plus a few rules (`READING_OVERRIDES` in `scripts/build_sentences.py` wins over everything). Where the candidates disagree, [Jev](https://docs.typesafe.ai) picks the reading from the whole sentence. Its answers are cached in `scripts/readings-cache.json`, which is committed, so a normal rebuild needs no API key. To ask about new sentences, export `TYPESAFE_API_KEY` (from console.typesafe.ai) before `npm run data` and commit the updated cache. Without a key, unseen words keep the rule-based reading. To see how one sentence is read and what Jev answers (nothing is written): `scripts/.cache/venv/bin/python scripts/build_sentences.py --sentence "君に会いたい。" --english "I want to see you."`.

## Credits and licence

Code: MIT. Practice fonts (Noto, Zen Maru Gothic, Gothic A1, Klee One, Yomogi, Nanum Pen Script, Gaegu, Hi Melody) are SIL OFL 1.1, see `public/fonts/LICENSES.txt`. Sentences and translations: [Tatoeba](https://tatoeba.org), CC BY 2.0 FR. Word meanings in `src/data/gloss`: [JMdict](https://www.edrdg.org/jmdict/edict_doc.html) (EDRDG, CC BY-SA 4.0, via jmdict-simplified) and the English Wiktionary via [kaikki.org](https://kaikki.org) (CC BY-SA 4.0). JLPT levels are worked out from the [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks) word lists (MIT, based on tanos.co.uk) with [Sudachi](https://github.com/WorksApplications/SudachiPy); only the resulting level labels are used, no list text is shipped. Interaction design inspired by [Monkeytype](https://monkeytype.com); no Monkeytype code or assets are used.
