#!/usr/bin/env node
/**
 * Builds src/styles/fonts/*.css and copies only the font slices the app can show.
 *
 * The @fontsource packages (SIL OFL 1.1) split each CJK font into ~100 slices that the browser fetches on
 * demand by unicode-range. Shipping all of them (and the .woff twins) would bloat every deploy, so this keeps
 * woff2 slices that hold a glyph we use: the kana, every Hangul syllable, and the characters in the sentence banks.
 *
 * Run by predev and prebuild. Output is generated and git-ignored.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src', 'styles', 'fonts');

/** [package, weights]. Handwriting fonts only come in one weight; the browser fakes bold for them. */
const FONTS = [
  ['noto-sans-jp', [400, 700]],
  ['zen-maru-gothic', [400, 700]],
  ['noto-serif-jp', [400, 700]],
  ['klee-one', [400, 600]],
  ['yomogi', [400]],
  ['noto-sans-kr', [400, 700]],
  ['gothic-a1', [400, 700]],
  ['noto-serif-kr', [400, 700]],
  ['gaegu', [400, 700]],
  ['nanum-pen-script', [400]],
  ['hi-melody', [400]],
];

const KOREAN = new Set(['noto-sans-kr', 'gothic-a1', 'noto-serif-kr', 'gaegu', 'nanum-pen-script', 'hi-melody']);

/** Every character in the sentence sets of one language (their file names start with ja- or ko-). */
function bankChars(language) {
  const set = new Set();
  const dir = join(root, 'src', 'data', 'sets');
  for (const file of readdirSync(dir).filter((f) => f.startsWith(`${language}-`))) {
    for (const entry of JSON.parse(readFileSync(join(dir, file), 'utf8'))) {
      for (const text of entry.slice(0, 2)) for (const ch of text) set.add(ch.codePointAt(0));
    }
  }
  return set;
}

function needed(korean) {
  const set = bankChars(korean ? 'ko' : 'ja');
  const add = (from, to) => {
    for (let c = from; c <= to; c++) set.add(c);
  };
  add(0x20, 0x7e); // basic latin: digits, punctuation, the romaji hint
  if (korean) {
    add(0x1100, 0x11ff); // jamo
    add(0x3130, 0x318f); // compatibility jamo
    add(0xac00, 0xd7a3); // every syllable: the batchim drill can make any of them
  } else {
    add(0x3000, 0x30ff); // punctuation, hiragana, katakana
    add(0xff00, 0xffef); // full-width forms
  }
  return set;
}

function parseRange(text) {
  return text.split(',').map((part) => {
    const [a, b] = part.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });
}

const wantedDir = (name) => join(root, 'node_modules', '@fontsource', name);

function build() {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'files'), { recursive: true });

  let kept = 0;
  for (const [name, weights] of FONTS) {
    const dir = wantedDir(name);
    if (!existsSync(dir)) {
      console.error(`missing @fontsource/${name}: run npm install`);
      process.exit(1);
    }
    const need = needed(KOREAN.has(name));
    let css = '';
    for (const weight of weights) {
      const source = readFileSync(join(dir, `${weight}.css`), 'utf8');
      for (const [block] of source.matchAll(/@font-face\s*{[^}]*}/g)) {
        const file = /url\(\.\/files\/([^)]+?\.woff2)\)/.exec(block)?.[1];
        const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
        if (!file || !range) continue;
        const ranges = parseRange(range);
        if (![...need].some((c) => ranges.some(([a, b]) => c >= a && c <= b))) continue;
        copyFileSync(join(dir, 'files', file), join(out, 'files', file));
        css += block.replace(/src:[^;]+;/, `src: url(./files/${file}) format('woff2');`) + '\n';
        kept++;
      }
    }
    writeFileSync(join(out, `${name}.css`), css);
  }

  const size = readdirSync(join(out, 'files')).length;
  console.log(`fonts: kept ${kept} slices (${size} files) from ${FONTS.length} families`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
