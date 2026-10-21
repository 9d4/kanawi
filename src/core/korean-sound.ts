/**
 * How written Korean is spoken. Korean spelling keeps the base form of each word, but speech links, merges and
 * hardens the letters at syllable boundaries: 밥을 is said 바블, 같이 가치, 국물 궁물, 좋다 조타.
 *
 * This covers the regular rules inside a word: linking a final letter to a following vowel (연음), neutralising
 * final letters, aspiration with ㅎ, nasalisation, ㄹ assimilation, palatalisation and the common tensification.
 * It does not know word classes, so it misses tensification that depends on the word (verb stems, Sino-Korean words).
 */
import { compose, decompose, isSyllable } from './hangul';

interface Syl {
  i: string;
  v: string;
  f: string;
}

/** Two-letter finals as [the letter that stays, the letter that moves on]. */
const SPLIT: Record<string, [string, string]> = {
  ㄳ: ['ㄱ', 'ㅆ'],
  ㄵ: ['ㄴ', 'ㅈ'],
  ㄶ: ['ㄴ', 'ㅎ'],
  ㄺ: ['ㄹ', 'ㄱ'],
  ㄻ: ['ㄹ', 'ㅁ'],
  ㄼ: ['ㄹ', 'ㅂ'],
  ㄽ: ['ㄹ', 'ㅆ'],
  ㄾ: ['ㄹ', 'ㅌ'],
  ㄿ: ['ㄹ', 'ㅍ'],
  ㅀ: ['ㄹ', 'ㅎ'],
  ㅄ: ['ㅂ', 'ㅆ'],
};

/** The sound a final letter has before a consonant. */
const NEUTRAL: Record<string, string> = {
  ㄲ: 'ㄱ',
  ㅋ: 'ㄱ',
  ㅅ: 'ㄷ',
  ㅆ: 'ㄷ',
  ㅈ: 'ㄷ',
  ㅊ: 'ㄷ',
  ㅌ: 'ㄷ',
  ㅎ: 'ㄷ',
  ㅍ: 'ㅂ',
};

/** The sound of a two-letter final when nothing follows it or a consonant does. */
const REP: Record<string, string> = {
  ㄳ: 'ㄱ',
  ㄵ: 'ㄴ',
  ㄶ: 'ㄴ',
  ㄺ: 'ㄱ',
  ㄻ: 'ㅁ',
  ㄼ: 'ㄹ',
  ㄽ: 'ㄹ',
  ㄾ: 'ㄹ',
  ㄿ: 'ㅂ',
  ㅀ: 'ㄹ',
  ㅄ: 'ㅂ',
};
const finalSound = (f: string): string => REP[f] ?? NEUTRAL[f] ?? f;

/** What a final letter becomes when ㅎ follows it, and what ㅎ makes of a following ㄱ ㄷ ㅈ. */
const WITH_H: Record<string, string> = {
  ㄱ: 'ㅋ',
  ㄲ: 'ㅋ',
  ㅋ: 'ㅋ',
  ㄷ: 'ㅌ',
  ㅅ: 'ㅌ',
  ㅆ: 'ㅌ',
  ㅌ: 'ㅌ',
  ㅈ: 'ㅊ',
  ㅊ: 'ㅊ',
  ㅂ: 'ㅍ',
  ㅍ: 'ㅍ',
};
const ASPIRATED: Record<string, string> = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅈ: 'ㅊ' };
const NASAL: Record<string, string> = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' };
const TENSE: Record<string, string> = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' };

/** Applies the rules between neighbouring syllables of one word. */
function link(word: Syl[]): Syl[] {
  const s = word.map((x) => ({ ...x }));
  for (let k = 0; k + 1 < s.length; k++) {
    const a = s[k] as Syl;
    const b = s[k + 1] as Syl;
    if (!a.f) continue;
    const split = SPLIT[a.f];
    const stays = split ? split[0] : a.f;
    const moves = split?.[1];
    const hasH = a.f === 'ㅎ' || moves === 'ㅎ';

    if (b.i === 'ㅇ') {
      if (a.f === 'ㅇ') continue;
      if (hasH) {
        // The ㅎ falls silent; what stays of a two-letter final moves on to the vowel: 많이 마니.
        if (a.f !== 'ㅎ') b.i = stays;
        a.f = '';
        continue;
      }
      const moved = moves ?? a.f;
      a.f = moves ? stays : '';
      // ㄷ and ㅌ before 이 are said ㅈ and ㅊ: 굳이 구지, 같이 가치.
      b.i = b.v === 'ㅣ' && moved === 'ㄷ' ? 'ㅈ' : b.v === 'ㅣ' && moved === 'ㅌ' ? 'ㅊ' : moved;
      continue;
    }

    if (hasH && ASPIRATED[b.i]) {
      b.i = ASPIRATED[b.i] as string;
      a.f = a.f === 'ㅎ' ? '' : stays;
      continue;
    }
    const joining = moves ?? a.f;
    if (b.i === 'ㅎ' && WITH_H[joining]) {
      b.i = WITH_H[joining] as string;
      a.f = moves ? stays : '';
      continue;
    }

    let rep = finalSound(a.f);
    if (rep === 'ㄱ' || rep === 'ㄷ' || rep === 'ㅂ') {
      if (b.i === 'ㄴ' || b.i === 'ㅁ') rep = NASAL[rep] as string;
      else if (b.i === 'ㄹ') {
        rep = NASAL[rep] as string;
        b.i = 'ㄴ';
      } else if (TENSE[b.i]) b.i = TENSE[b.i] as string;
    } else if ((rep === 'ㅁ' || rep === 'ㅇ') && b.i === 'ㄹ') b.i = 'ㄴ';
    else if (rep === 'ㄴ' && b.i === 'ㄹ') rep = 'ㄹ';
    else if (rep === 'ㄹ' && b.i === 'ㄴ') b.i = 'ㄹ';
    a.f = rep;
  }
  const last = s[s.length - 1];
  if (last?.f) last.f = finalSound(last.f);
  return s;
}

const FINAL_ROMAN: Record<string, string> = { ㄱ: 'k', ㄴ: 'n', ㄷ: 't', ㄹ: 'l', ㅁ: 'm', ㅂ: 'p', ㅇ: 'ng' };
const INITIAL_ROMAN: Record<string, string> = {
  ㄱ: 'g',
  ㄲ: 'kk',
  ㄴ: 'n',
  ㄷ: 'd',
  ㄸ: 'tt',
  ㄹ: 'r',
  ㅁ: 'm',
  ㅂ: 'b',
  ㅃ: 'pp',
  ㅅ: 's',
  ㅆ: 'ss',
  ㅇ: '',
  ㅈ: 'j',
  ㅉ: 'jj',
  ㅊ: 'ch',
  ㅋ: 'k',
  ㅌ: 't',
  ㅍ: 'p',
  ㅎ: 'h',
};
const VOWEL_ROMAN: Record<string, string> = {
  ㅏ: 'a',
  ㅐ: 'ae',
  ㅑ: 'ya',
  ㅒ: 'yae',
  ㅓ: 'eo',
  ㅔ: 'e',
  ㅕ: 'yeo',
  ㅖ: 'ye',
  ㅗ: 'o',
  ㅘ: 'wa',
  ㅙ: 'wae',
  ㅚ: 'oe',
  ㅛ: 'yo',
  ㅜ: 'u',
  ㅝ: 'wo',
  ㅞ: 'we',
  ㅟ: 'wi',
  ㅠ: 'yu',
  ㅡ: 'eu',
  ㅢ: 'ui',
  ㅣ: 'i',
};

export interface Spoken {
  /** The text as it is said, in Hangul: 밥을 → 바블. */
  spoken: string;
  /** Revised Romanization of how it is said. */
  roman: string;
  /** For each character of the written text, whether it is said differently from how it is written. */
  changed: boolean[];
}

export function pronounceKorean(text: string): Spoken {
  const chars = Array.from(text);
  const spokenChars = chars.slice();
  const romans: string[] = chars.map((c) => c);
  let run: number[] = [];
  const flush = (): void => {
    if (run.length === 0) return;
    const syllables = run.map((at) => {
      const d = decompose(chars[at] as string) as { initial: string; vowel: string; final: string };
      return { i: d.initial, v: d.vowel, f: d.final };
    });
    const linked = link(syllables);
    linked.forEach((syl, n) => {
      const at = run[n] as number;
      spokenChars[at] = compose({ initial: syl.i, vowel: syl.v, final: syl.f });
      const before = linked[n - 1];
      const r = syl.i === 'ㄹ' && before?.f === 'ㄹ' ? 'l' : (INITIAL_ROMAN[syl.i] as string);
      // ㄹ is r before a vowel and l otherwise; as an initial it is always before a vowel.
      romans[at] = r + (VOWEL_ROMAN[syl.v] as string) + (syl.f ? (FINAL_ROMAN[syl.f] ?? '') : '');
    });
    run = [];
  };
  chars.forEach((c, at) => {
    if (isSyllable(c)) run.push(at);
    else flush();
  });
  flush();
  return {
    spoken: spokenChars.join(''),
    roman: romans.join('').replace(/\s+/g, ' ').trim(),
    changed: chars.map((c, at) => spokenChars[at] !== c),
  };
}

const TENSE_OF: Record<string, string> = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' };

/** Why a syllable is said differently, for the tooltip: a rule name and a one-line explanation. */
export type SoundGroup = 'link' | 'harden' | 'nasal' | 'final';

/** Rules that look alike share a colour: batchim moving on, consonants hardening, nasal and ㄹ sounds, other batchim changes. */
const GROUP: Record<string, SoundGroup> = {
  linking: 'link',
  tensification: 'harden',
  aspiration: 'harden',
  nasalisation: 'nasal',
  'ㄹ assimilation': 'nasal',
};

export interface SoundReason {
  rule: string;
  group: SoundGroup;
  /** The written and said forms of this syllable with the one before it, for example 숟가 and 숟까. */
  written: string;
  said: string;
  why: string;
}

/** For each character of the text, the rule behind a changed sound, or null when it is said as written. */
export function soundReasons(text: string): Array<SoundReason | null> {
  const chars = Array.from(text);
  const { spoken, changed } = pronounceKorean(text);
  const said = Array.from(spoken);
  return chars.map((c, i) => {
    if (!changed[i]) return null;
    const w = decompose(c);
    const s = decompose(said[i] as string);
    if (!w || !s) return null;
    const pw = decompose(chars[i - 1] ?? '');
    const ps = decompose(said[i - 1] ?? '');
    const nw = decompose(chars[i + 1] ?? '');
    // A changed final is explained with the syllable after it, a changed start with the one before.
    const [a, b] = s.final !== w.final && s.initial === w.initial ? [i, i + 2] : [Math.max(0, i - 1), i + 1];
    const from = chars.slice(a, b).join('');
    const to = said.slice(a, b).join('');
    const make = (rule: string, why: string): SoundReason => ({ rule, group: GROUP[rule] ?? 'final', written: from, said: to, why });
    if (w.initial === 'ㅇ' && w.vowel === 'ㅣ' && (pw?.final === 'ㄷ' || pw?.final === 'ㅌ') && 'ㅈㅊ'.includes(s.initial)) {
      return make('palatalisation', 'ㄷ or ㅌ before 이 is said ㅈ or ㅊ: 같이 is said 가치.');
    }
    if (w.initial === 'ㅇ' && pw?.final && ps && ps.final !== pw.final) {
      return make(
        'linking',
        'A final consonant moves onto the next syllable when that one starts with ㅇ (no sound), so 밥을 is said 바블.',
      );
    }
    if (s.initial !== w.initial) {
      if (TENSE_OF[w.initial] === s.initial) {
        return make(
          'tensification',
          'After a final ㄱ, ㄷ or ㅂ sound, a plain ㄱ, ㄷ, ㅂ, ㅅ or ㅈ is said tense: 숟가락 is said 숟까락.',
        );
      }
      if ('ㅋㅌㅍㅊ'.includes(s.initial)) {
        return make(
          'aspiration',
          'ㅎ next to ㄱ, ㄷ, ㅂ or ㅈ merges with it into the aspirated sound ㅋ, ㅌ, ㅍ or ㅊ: 좋다 is said 조타.',
        );
      }
      if ('ㄴㅁ'.includes(s.initial)) {
        return make('nasalisation', 'A final ㄱ, ㄷ or ㅂ before ㄴ or ㅁ is said as its nasal ㅇ, ㄴ or ㅁ: 국물 is said 궁물.');
      }
      if (s.initial === 'ㄹ' || s.initial === 'ㄴ') {
        return make('ㄹ assimilation', 'ㄴ and ㄹ next to each other are both said ㄹ: 신라 is said 실라.');
      }
      if ('ㅈㅊ'.includes(s.initial)) {
        return make('palatalisation', 'ㄷ or ㅌ before 이 is said ㅈ or ㅊ: 같이 is said 가치.');
      }
    }
    if (s.final !== w.final) {
      if (
        nw?.initial === 'ㅇ' &&
        nw.vowel === 'ㅣ' &&
        (w.final === 'ㄷ' || w.final === 'ㅌ') &&
        'ㅈㅊ'.includes(said[i + 1] ? (decompose(said[i + 1] as string)?.initial ?? '') : '')
      ) {
        return make('palatalisation', 'ㄷ or ㅌ before 이 is said ㅈ or ㅊ: 같이 is said 가치.');
      }
      if (nw?.initial === 'ㅇ') {
        return make(
          'linking',
          'A final consonant moves onto the next syllable when that one starts with ㅇ (no sound), so 밥을 is said 바블.',
        );
      }
      if ('ㅇㄴㅁㄹ'.includes(s.final)) {
        return make('nasalisation', 'A final ㄱ, ㄷ or ㅂ before ㄴ or ㅁ is said as its nasal ㅇ, ㄴ or ㅁ: 국물 is said 궁물.');
      }
      return make(
        'final sound',
        'Only seven final sounds exist (ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅇ). Other final letters are said as the nearest one: 부엌 is said 부억, 옷 is said 옫.',
      );
    }
    return make('sound change', 'This syllable is said differently from how it is written.');
  });
}
