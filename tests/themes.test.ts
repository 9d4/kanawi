import { describe, expect, it } from 'vitest';
import { contrast, mix } from '../src/core/color';
import { HEAT_MAX, THEMES } from '../src/data/themes';

const AA = 4.5;

describe.each(THEMES)('theme $id meets WCAG AA', (t) => {
  const surfaces = [t.bg, t.bgAlt];

  it('body text', () => {
    for (const s of surfaces) expect(contrast(t.text, s)).toBeGreaterThanOrEqual(AA);
  });
  it('quiet text (labels, untyped sentence)', () => {
    for (const s of surfaces) expect(contrast(t.sub, s)).toBeGreaterThanOrEqual(AA);
  });
  it('accent text, including on its own tint (active option, hover)', () => {
    for (const s of surfaces) {
      expect(contrast(t.main, s)).toBeGreaterThanOrEqual(AA);
      expect(contrast(t.main, mix(s, t.main, 0.18))).toBeGreaterThanOrEqual(AA);
    }
  });
  it('error text', () => {
    for (const s of surfaces) expect(contrast(t.error, s)).toBeGreaterThanOrEqual(AA);
  });
  it('page text on accent and error fills (primary button, active command, danger hover)', () => {
    expect(contrast(t.bg, t.main)).toBeGreaterThanOrEqual(AA);
    expect(contrast(t.bg, t.error)).toBeGreaterThanOrEqual(AA);
  });
  it('heatmap tile text at the strongest tint', () => {
    expect(contrast(t.text, mix(t.bgAlt, t.error, HEAT_MAX))).toBeGreaterThanOrEqual(AA);
  });
});
