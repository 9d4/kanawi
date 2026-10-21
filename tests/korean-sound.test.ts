import { describe, expect, it } from 'vitest';
import { pronounceKorean } from '../src/core/korean-sound';

const say = (text: string): string => pronounceKorean(text).spoken;

describe('korean pronunciation', () => {
  it.each([
    ['밥을', '바블'], // linking
    ['음악이', '으마기'],
    ['좋아', '조아'], // ㅎ is silent before a vowel
    ['많이', '마니'],
    ['같이', '가치'], // palatalisation
    ['굳이', '구지'],
    ['국물', '궁물'], // nasalisation
    ['먹는', '멍는'],
    ['입니다', '임니다'],
    ['종로', '종노'],
    ['신라', '실라'], // ㄹ assimilation
    ['설날', '설랄'],
    ['좋다', '조타'], // aspiration
    ['입학', '이팍'],
    ['놓고', '노코'],
    ['학교', '학꾜'], // tensification
    ['먹다', '먹따'],
    ['옷도', '옫또'],
    ['꽃이', '꼬치'],
    ['읽어', '일거'],
    ['값이', '갑씨'],
    ['없어', '업써'],
    ['앞에', '아페'],
    ['부엌', '부억'],
  ])('%s is said %s', (written, said) => {
    expect(say(written)).toBe(said);
  });

  it('keeps spaces and punctuation, and treats each word on its own', () => {
    expect(say('밥을 먹어요.')).toBe('바블 머거요.');
    expect(say('집 안')).toBe('집 안');
  });

  it('romanises what is said', () => {
    expect(pronounceKorean('밥을 먹어요.').roman).toBe('babeul meogeoyo.');
    expect(pronounceKorean('국물').roman).toBe('gungmul');
    expect(pronounceKorean('신라').roman).toBe('silla');
  });

  it('marks the characters that change', () => {
    expect(pronounceKorean('나는 밥을').changed).toEqual([false, false, false, true, true]);
  });
});

describe('soundReasons', () => {
  it('names the rule behind a changed syllable', async () => {
    const { soundReasons } = await import('../src/core/korean-sound');
    expect(soundReasons('숟가락')[1]?.rule).toBe('tensification');
    expect(soundReasons('밥을')[0]?.rule).toBe('linking');
    expect(soundReasons('국물')[0]?.rule).toBe('nasalisation');
    expect(soundReasons('좋다')[1]?.rule).toBe('aspiration');
    expect(soundReasons('같이')[1]?.rule).toBe('palatalisation');
    expect(soundReasons('나무').every((r) => r === null)).toBe(true);
  });
});
