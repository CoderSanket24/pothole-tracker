import { describe, expect, it } from 'vitest';
import { formatCoords, formatPercent, SEVERITY_META, STATUS_META } from './format';

describe('format helpers', () => {
  it('formats coordinates or falls back when missing', () => {
    expect(formatCoords(18.5204123, 73.8567456)).toBe('18.52041, 73.85675');
    expect(formatCoords(null, 73.85)).toBe('No location');
    expect(formatCoords(18.52, null)).toBe('No location');
  });

  it('formats percentages with configurable precision', () => {
    expect(formatPercent(0.92)).toBe('92%');
    expect(formatPercent(0.2344, 2)).toBe('23.44%');
  });

  it('defines labels and colors for every severity and status', () => {
    expect(Object.keys(SEVERITY_META)).toEqual(['LOW', 'MEDIUM', 'HIGH']);
    expect(Object.keys(STATUS_META)).toEqual([
      'OPEN',
      'VERIFIED',
      'IN_PROGRESS',
      'RESOLVED',
      'REJECTED',
    ]);
  });
});
