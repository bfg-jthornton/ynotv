import { describe, expect, it } from 'vitest';
import { classifyChannel, regionFromTag, summariseRegions, REGION_ALL, REGION_UNKNOWN } from '../channelRegions';

describe('regionFromTag', () => {
  it('reads countries, their other spellings and playlist areas', () => {
    expect(regionFromTag('USA')).toEqual({ id: 'US', label: 'United States' });
    expect(regionFromTag('US')?.id).toBe('US');
    expect(regionFromTag('UK')?.id).toBe('GB');
    expect(regionFromTag('|FR|')?.id).toBe('FR');
    expect(regionFromTag('CAFR')?.id).toBe('CA');
    expect(regionFromTag('EU')).toEqual({ id: 'AREA:EUROPE', label: 'Europe' });
    // Playlists use these for areas, not for Argentina and Afghanistan.
    expect(regionFromTag('AR')?.label).toBe('Arabic');
    expect(regionFromTag('AF')?.label).toBe('Africa');
    expect(regionFromTag('ARG')?.id).toBe('AR');
  });

  it('never reads genres, brands or quality tags as regions', () => {
    for (const tag of ['VIP', '4K', '8K', 'SPORTS', 'KIDS', 'OSN', 'F1', 'UEFA', 'XX', 'NEWS', 'EN', 'ENG']) {
      expect(regionFromTag(tag)).toBeNull();
    }
  });
});

describe('classifyChannel', () => {
  it('prefers the channel prefix, then the category', () => {
    expect(classifyChannel('USA', '|NA| USA NEWS')?.id).toBe('US');
    expect(classifyChannel(null, '|AM| CANADA')?.id).toBe('CA');
    expect(classifyChannel(null, '|EU| FRANCE CINEMA')?.id).toBe('FR');
    expect(classifyChannel(null, '|AS| SOUTH KOREA')?.id).toBe('KR');
    expect(classifyChannel(null, '|ES| GENERAL')?.id).toBe('ES');
    expect(classifyChannel('4K', '|EU| DAZN LA LIGA')?.label).toBe('Europe');
    expect(classifyChannel('MK: RS', null)?.id).toBe('MK');
  });

  it('leaves channels without a known label unclassified', () => {
    expect(classifyChannel(null, '4K UHD')).toBeNull();
    expect(classifyChannel('VIP', 'FOR ADULTS')).toBeNull();
    expect(classifyChannel(null, null)).toBeNull();
  });
});

describe('summariseRegions', () => {
  it('merges equivalent labels and puts All first and Unknown last', () => {
    const result = summariseRegions('a', [
      { prefix: 'USA', category: '|NA| USA NEWS', n: 10 },
      { prefix: 'US', category: null, n: 2 },
      { prefix: null, category: '|AM| CANADA', n: 5 },
      { prefix: 'CA', category: null, n: 1 },
      { prefix: null, category: '4K UHD', n: 3 },
    ]);
    expect(result.total).toBe(21);
    expect(result.regions.map((r) => [r.id, r.count])).toEqual([
      [REGION_ALL, 21],
      ['US', 12],
      ['CA', 6],
      [REGION_UNKNOWN, 3],
    ]);
  });

  it('keeps each playlist to its own labels', () => {
    const first = summariseRegions('first', [{ prefix: 'UK', category: null, n: 4 }]);
    const second = summariseRegions('second', [
      { prefix: null, category: 'GB| Entertainment', n: 2 },
      { prefix: null, category: null, n: 7 },
    ]);
    expect(first.regions.map((r) => r.id)).toEqual([REGION_ALL, 'GB']);
    expect(second.regions.map((r) => r.id)).toEqual([REGION_ALL, 'GB', REGION_UNKNOWN]);
    expect(second.regions[0].count).toBe(9);
  });
});

describe('classifyChannel with brand codes', () => {
  it('reads two-letter brand prefixes by their category instead', () => {
    expect(classifyChannel('SV', '|AR| SHAHID. VIP')?.label).toBe('Arabic');
    expect(classifyChannel('NF', '|AR| NETFLIX')?.label).toBe('Arabic');
    expect(classifyChannel('IS', '|EU| ISRAEL')?.id).toBe('IL');
    expect(classifyChannel('SU', '|SA| SURINAME')?.id).toBe('SR');
    expect(classifyChannel('CR', '|BLN| CROATIA')?.id).toBe('HR');
    expect(classifyChannel('FR', null)?.id).toBe('FR');
  });
});
