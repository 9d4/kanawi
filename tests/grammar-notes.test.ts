import { describe, expect, it } from 'vitest';
import { all } from './sets';
import { findNote, NOTES, notesFor, pieces } from '../src/core/grammar-notes';

describe('grammar notes', () => {
  it('finds the particles and endings of a sentence', () => {
    const text = 'トムはいつもゆうはんののちにさんぽにでかけます。';
    const found = pieces(text, 'NnXNnnNnnnPNnPNnnPNNnVvN').map((p) => p.text);
    expect(found).toContain('は');
    expect(found).toContain('ます');
  });

  it('looks up katakana and prefix matches', () => {
    expect(findNote('ja', { text: 'ハ', kind: 'particle', at: 0, len: 1 })?.title).toBe('は');
    expect(findNote('ja', { text: 'ましょうか', kind: 'ending', at: 0, len: 1 })?.title).toBe('ましょう');
    expect(findNote('ko', { text: '는', kind: 'particle', at: 0, len: 1 })?.title).toBe('은 / 는');
  });

  it('has no duplicate keys and complete entries', () => {
    const seen = new Set<string>();
    for (const n of NOTES) {
      expect(n.examples.length).toBeGreaterThan(0);
      for (const k of n.keys) {
        const id = `${n.language}:${n.kind}:${k}`;
        expect(seen.has(id), id).toBe(false);
        seen.add(id);
      }
    }
  });

  it('never uses an em dash', () => {
    expect(JSON.stringify(NOTES)).not.toContain('—');
  });

  it('covers most marked pieces in the banks', () => {
    let total = 0;
    let hit = 0;
    for (const lang of ['ja', 'ko'] as const) {
      for (const [text, , , marks] of all(lang)) {
        for (const p of pieces(text, marks)) {
          total++;
          if (findNote(lang, p)) hit++;
        }
      }
    }
    console.log(`grammar notes cover ${hit}/${total} pieces`);
    expect(notesFor('ja', 'わたしはいく', 'NnnPNn').length).toBeGreaterThan(0);
    expect(hit / total).toBeGreaterThan(0.5);
  });
});
