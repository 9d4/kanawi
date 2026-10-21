import { describe, expect, it } from 'vitest';
import script from '../scripts/build-fonts.mjs?raw';
import loader from '../src/ui/fonts.ts?raw';
import { CHOICES, DEFAULTS } from '../src/store/settings';
import { FONT_NOTES } from '../src/ui/fonts';

describe('fonts', () => {
  it('describes every choice and starts on a bundled font', () => {
    expect(Object.keys(FONT_NOTES).sort()).toEqual([...CHOICES.font].sort());
    expect(DEFAULTS.font).not.toBe('system');
  });

  it('only loads families the build script prepares', () => {
    const built = new Set([...script.matchAll(/\['([a-z0-9-]+)', \[/g)].map((m) => m[1]));
    const used = [...loader.matchAll(/styles\/fonts\/([a-z0-9-]+)\.css/g)].map((m) => m[1]);
    expect(used).toHaveLength(10);
    for (const name of used) expect(built.has(name as string)).toBe(true);
  });
});
