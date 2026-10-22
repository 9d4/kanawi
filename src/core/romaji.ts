/** Turns kana text into typing units: each unit is one thing the user types, with every accepted romaji spelling. */
import { COMBOS, SINGLE, SMALL_VOWELS, SMALL_Y, toHiragana } from './kana';

export interface Unit {
  /** Kana as displayed (1 or 2 characters, or っ plus the following kana). */
  disp: string;
  /** Accepted romaji spellings, canonical first. */
  opts: string[];
  /**
   * Letters this unit is made of, with the length of each in the canonical spelling. Used to credit
   * statistics to letters instead of whole syllables. Defaults to the unit itself.
   */
  parts?: Array<{ key: string; len: number }>;
}

const uniq = <T>(a: T[]): T[] => [...new Set(a)];
const startsWithVowelLike = (o: string): boolean => /^[aiueoyn]/.test(o);
const isConsonantStart = (o: string): boolean => /^[bcdfghjklmnpqrstvwxyz]/.test(o);

function yoonOptions(first: readonly string[], small: string): string[] {
  const v = SMALL_Y[small] as string;
  const out: string[] = [];
  for (const o of first) {
    const palatal = /(shi|chi|ji)$/.test(o);
    out.push(palatal ? o.slice(0, -1) + v : `${o.slice(0, -1)}y${v}`);
    if (o === 'ji') out.push(`jy${v}`);
    out.push(`${o}xy${v}`);
  }
  return uniq(out);
}

function parseAt(hira: string, disp: string, i: number): Unit & { len: number } {
  const c = hira[i] as string;
  const n = hira[i + 1];
  const next = (): (Unit & { len: number }) | null => (i + 1 < hira.length ? parseAt(hira, disp, i + 1) : null);

  if (c === 'ん') {
    const nx = next();
    const opts = ['nn', "n'"];
    // A lone "n" is only unambiguous before a consonant.
    if (nx && /^[a-z]/.test(nx.opts[0] ?? '') && !nx.opts.some(startsWithVowelLike)) opts.push('n');
    return { len: 1, disp: disp[i] as string, opts };
  }

  if (c === 'っ') {
    const nx = next();
    const nextKana = hira[i + 1];
    if (nx && nextKana !== 'ん' && nextKana !== 'っ' && nx.opts.every(isConsonantStart)) {
      const opts = nx.opts.flatMap((o) => (o.startsWith('ch') ? [o[0] + o, 't' + o] : [o[0] + o]));
      return { len: 1 + nx.len, disp: disp.slice(i, i + 1 + nx.len), opts: uniq(opts) };
    }
    return { len: 1, disp: disp[i] as string, opts: ['xtu', 'ltu', 'xtsu'] };
  }

  const pair = n ? c + n : '';
  const combo = COMBOS[pair];
  if (combo) return { len: 2, disp: disp.slice(i, i + 2), opts: [...combo] };

  const single = SINGLE[c];
  if (single && n) {
    if (SMALL_Y[n] && /i$/.test(single[0] ?? '')) {
      return { len: 2, disp: disp.slice(i, i + 2), opts: yoonOptions(single, n) };
    }
    if (SMALL_VOWELS.includes(n)) {
      const vowel = (SINGLE[n]?.[0] ?? '').slice(1);
      // A small vowel matching the one before it just stretches it, so the doubled vowel is accepted too (めぇ: mee).
      const stretched = single.filter((o) => o.endsWith(vowel)).map((o) => o + vowel);
      return { len: 2, disp: disp.slice(i, i + 2), opts: uniq([...single.map((o) => `${o}x${vowel}`), ...stretched]) };
    }
  }
  if (single) return { len: 1, disp: disp[i] as string, opts: [...single] };
  const raw = disp[i] as string;
  return { len: 1, disp: raw, opts: [raw.toLowerCase()] };
}

/** The long-vowel mark repeats the vowel before it, so that vowel is accepted in place of the dash. */
function lastVowels(prev: Unit | undefined): string[] {
  if (!prev) return [];
  return uniq(prev.opts.map((o) => o.slice(-1)).filter((ch) => 'aiueo'.includes(ch)));
}

export function parseKana(text: string): Unit[] {
  const hira = toHiragana(text);
  const units: Unit[] = [];
  for (let i = 0; i < hira.length;) {
    const { len, ...unit } = parseAt(hira, text, i);
    if (hira[i] === 'ー') unit.opts = uniq([...unit.opts, ...lastVowels(units[units.length - 1])]);
    units.push(unit);
    i += len;
  }
  return units;
}
