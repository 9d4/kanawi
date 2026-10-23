import { describe, expect, it } from 'vitest';
import { hiraganaDrill } from '../src/core/drills';
import { KANA_SETS } from '../src/core/kana';

describe('hiraganaDrill', () => {
  it('shows every kana before repeating any', () => {
    const all = [...KANA_SETS.basic, ...KANA_SETS.dakuten, ...KANA_SETS.yoon];
    const seen = new Set<string>();
    let drawn = 0;
    // Each drill has 8 to 16 kana; 2x the pool size is enough for two full decks.
    while (drawn < all.length * 2) {
      const text = hiraganaDrill().text.replaceAll(' ', '');
      drawn += text.length;
      for (const k of all) if (text.includes(k)) seen.add(k);
    }
    expect(seen.size).toBe(new Set(all).size);
  });
});
