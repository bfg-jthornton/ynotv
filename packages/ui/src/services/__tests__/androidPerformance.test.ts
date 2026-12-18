import { describe, expect, it } from 'vitest';
import { androidMajorVersion, isLowEndTv } from '../androidPerformance';

const BRAVIA_2015 = 'Mozilla/5.0 (Linux; Android 7.0; BRAVIA 4K 2015 Build/NRD91N.S34; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.6045.193 Mobile Safari/537.36';
const NEWER_TV = 'Mozilla/5.0 (Linux; Android 11; SmartTV Build/RP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0';

describe('androidPerformance', () => {
  it('reads the Android major version', () => {
    expect(androidMajorVersion(BRAVIA_2015)).toBe(7);
    expect(androidMajorVersion(NEWER_TV)).toBe(11);
    expect(androidMajorVersion(WINDOWS)).toBeNull();
  });

  it('treats old Android or 2 GB or less as low-end', () => {
    expect(isLowEndTv(BRAVIA_2015, 2)).toBe(true);
    expect(isLowEndTv(BRAVIA_2015, undefined)).toBe(true);
    expect(isLowEndTv(NEWER_TV, 2)).toBe(true);
    expect(isLowEndTv(NEWER_TV, 4)).toBe(false);
    expect(isLowEndTv(NEWER_TV, undefined)).toBe(false);
  });

  it('never applies outside Android', () => {
    expect(isLowEndTv(WINDOWS, 1)).toBe(false);
  });
});
