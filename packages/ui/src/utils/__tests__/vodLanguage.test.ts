import { describe, expect, it } from 'vitest';
import { vodLanguageLabel, vodLanguageTag } from '../vodLanguage';

describe('vodLanguageTag', () => {
  it('reads the tag in front of the name', () => {
    expect(vodLanguageTag('ES - Succession')).toBe('ES');
    expect(vodLanguageTag('|DE| Dark')).toBe('DE');
    expect(vodLanguageTag('D+ - Andor')).toBe('D+');
    expect(vodLanguageTag('DE-TOP - Das Boot')).toBe('DE-TOP');
    expect(vodLanguageTag('Succession (2018)')).toBeNull();
    expect(vodLanguageTag('Spider-Man - No Way Home')).toBeNull();
    expect(vodLanguageTag('Thor - Love and Thunder')).toBeNull();
  });
});

describe('vodLanguageLabel', () => {
  it('names languages, groups and services', () => {
    expect(vodLanguageLabel('ES - Succession')).toBe('Spanish');
    expect(vodLanguageLabel('EN - Succession (2018)')).toBe('English');
    expect(vodLanguageLabel('GR - Succession')).toBe('Greek');
    expect(vodLanguageLabel('TM - Leo')).toBe('Tamil');
    expect(vodLanguageLabel('EX - Succession (2018)')).toBe('Ex-Yu');
    expect(vodLanguageLabel('NF - Wednesday')).toBe('Netflix');
  });

  it('leaves out tags that are not a language', () => {
    expect(vodLanguageLabel('4K - Dune')).toBeNull();
    expect(vodLanguageLabel('TOP - The Godfather')).toBeNull();
    expect(vodLanguageLabel('Dune')).toBeNull();
  });
});
