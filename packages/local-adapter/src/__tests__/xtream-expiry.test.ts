import { describe, expect, it } from 'vitest';
import { formatExpiry } from '../xtream-client';

describe('formatExpiry', () => {
  it('writes the date as toLocaleString en-US did, and parses back', () => {
    const date = new Date(2026, 7, 18, 0, 5);
    expect(formatExpiry(date)).toBe('August 18, 2026, 12:05 AM');
    expect(formatExpiry(new Date(2026, 0, 2, 13, 30))).toBe('January 2, 2026, 1:30 PM');
    expect(new Date(formatExpiry(date)).getTime()).toBe(date.getTime());
  });
});
