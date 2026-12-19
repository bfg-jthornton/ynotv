import { describe, expect, it } from 'vitest';
import { normaliseTitle } from '../useTvHome';

describe('normaliseTitle', () => {
  it('drops playlist prefixes, years and quality tags', () => {
    expect(normaliseTitle('|EN| The Bear (2022) [4K]')).toBe('the bear');
    expect(normaliseTitle('EN - Severance')).toBe('severance');
    expect(normaliseTitle('Dune: Part Two (2024) FHD')).toBe('dune part two');
  });

  it('keeps titles that are only similar apart', () => {
    expect(normaliseTitle('Dexter: Resurrection')).not.toBe(normaliseTitle('Dexter'));
  });
});

describe('normaliseTitle with country tags', () => {
  it('drops a trailing country code', () => {
    expect(normaliseTitle('FR - Wayward Pines (2015) (US)')).toBe('wayward pines');
  });
});
