import { describe, expect, it } from 'vitest';
import { isTrendingFresh, normaliseTitle, TRENDING_FRESH_MS } from '../useTvHome';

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

describe('isTrendingFresh', () => {
  const now = 1_000_000_000;
  it('reuses a recent row for the same feed and favourites', () => {
    expect(isTrendingFresh({ at: now - 60_000, key: 'feed|a' }, 'feed|a', now)).toBe(true);
  });
  it('looks the row up again when it is old, or the feed or favourites changed', () => {
    expect(isTrendingFresh({ at: now - TRENDING_FRESH_MS, key: 'feed|a' }, 'feed|a', now)).toBe(false);
    expect(isTrendingFresh({ at: now - 60_000, key: 'feed|a' }, 'feed|b', now)).toBe(false);
    expect(isTrendingFresh(undefined, 'feed|a', now)).toBe(false);
    expect(isTrendingFresh({ at: now + 60_000, key: 'feed|a' }, 'feed|a', now)).toBe(false);
  });
});
