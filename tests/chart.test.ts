import { describe, expect, it } from 'vitest';
import { nearestIndex, niceMax, smoothPath } from '../src/ui/chart';

describe('nearestIndex', () => {
  it('maps an x position to the closest point and clamps at the ends', () => {
    expect(nearestIndex(50, 5, 50, 400)).toBe(0);
    expect(nearestIndex(250, 5, 50, 400)).toBe(2);
    expect(nearestIndex(900, 5, 50, 400)).toBe(4);
    expect(nearestIndex(0, 5, 50, 400)).toBe(0);
    expect(nearestIndex(100, 1, 50, 400)).toBe(0);
  });
});

describe('smoothPath', () => {
  it('starts at the first point and passes through every point', () => {
    const d = smoothPath([
      [0, 10],
      [10, 0],
      [20, 10],
    ]);
    expect(d.startsWith('M0,10')).toBe(true);
    expect(d.endsWith('20,10')).toBe(true);
    expect(d).toContain('10,0');
  });

  it('does not overshoot a flat stretch', () => {
    const ys = [
      ...smoothPath(
        [
          [0, 5],
          [10, 5],
          [20, 0],
          [30, 0],
        ].map(([a, b]) => [a, b] as [number, number]),
      ).matchAll(/,(-?[\d.]+)/g),
    ].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(5);
  });

  it('handles empty and single inputs', () => {
    expect(smoothPath([])).toBe('');
    expect(smoothPath([[3, 4]])).toBe('M3,4');
  });
});

describe('niceMax', () => {
  it('gives an axis whose four steps are round numbers', () => {
    expect(niceMax(196)).toBe(200);
    expect(niceMax(0)).toBe(4);
    expect(niceMax(100)).toBe(100);
    expect(niceMax(101)).toBe(120);
    expect(niceMax(205)).toBe(240);
    expect(niceMax(7)).toBe(8);
  });
});
