import { describe, expect, it } from 'vitest';
import {
  PLAYLIST_REFRESH_HOURS,
  decideSourceRefresh,
  formatSyncSummary,
} from '../sourceRefreshPlan';

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 20, 12, 0, 0);
const ago = (hours: number) => new Date(NOW - hours * HOUR).toISOString();

describe('decideSourceRefresh', () => {
  it('syncs the whole source when it has never been synced', () => {
    expect(decideSourceRefresh(undefined, 6, NOW)).toEqual({ action: 'playlist', trigger: 'playlist-due' });
    expect(decideSourceRefresh({}, 6, NOW)).toEqual({ action: 'playlist', trigger: 'playlist-due' });
  });

  it('does nothing automatically when the guide interval is manual-only', () => {
    expect(decideSourceRefresh(undefined, 0, NOW)).toEqual({ action: 'none' });
    expect(decideSourceRefresh({ last_synced: ago(100) }, 0, NOW)).toEqual({ action: 'none' });
  });

  it('refreshes only the guide when the guide is due and the playlist is not', () => {
    const t = ago(7);
    expect(
      decideSourceRefresh({ last_synced: t, epg_last_synced: t, playlist_last_synced: t }, 6, NOW)
    ).toEqual({ action: 'guide', trigger: 'guide-due' });
  });

  it('re-downloads the playlist once it is older than the playlist interval', () => {
    const playlist = ago(PLAYLIST_REFRESH_HOURS + 1);
    const guide = ago(1);
    expect(
      decideSourceRefresh({ last_synced: guide, epg_last_synced: guide, playlist_last_synced: playlist }, 6, NOW)
    ).toEqual({ action: 'playlist', trigger: 'playlist-due' });
  });

  it('leaves a fresh source alone', () => {
    const t = ago(1);
    expect(
      decideSourceRefresh({ last_synced: t, epg_last_synced: t, playlist_last_synced: ago(3) }, 6, NOW)
    ).toEqual({ action: 'none' });
  });

  it('redoes only the guide when a run stored the playlist and stopped before the guide', () => {
    // Playlist stamped 10 minutes ago; the guide stamp is from the previous run.
    expect(
      decideSourceRefresh(
        { last_synced: ago(2), epg_last_synced: ago(2), playlist_last_synced: ago(1 / 6) },
        6,
        NOW
      )
    ).toEqual({ action: 'guide', trigger: 'retry' });
  });

  it('uses last_synced for databases written before the split stamps', () => {
    expect(decideSourceRefresh({ last_synced: ago(2) }, 6, NOW)).toEqual({ action: 'none' });
    expect(decideSourceRefresh({ last_synced: ago(7) }, 6, NOW)).toEqual({ action: 'guide', trigger: 'guide-due' });
    expect(decideSourceRefresh({ last_synced: ago(25) }, 6, NOW)).toEqual({ action: 'playlist', trigger: 'playlist-due' });
  });

  it('backs off for one guide interval after a failed run', () => {
    // A failure stamps last_synced alone, later than both part stamps.
    const meta = { last_synced: ago(1), epg_last_synced: ago(30), playlist_last_synced: ago(30) };
    expect(decideSourceRefresh(meta, 6, NOW)).toEqual({ action: 'none' });
    const later = { ...meta, last_synced: ago(7) };
    expect(decideSourceRefresh(later, 6, NOW)).toEqual({ action: 'playlist', trigger: 'playlist-due' });
  });

  it('honours a per-source guide interval', () => {
    const t = ago(3);
    const meta = { last_synced: t, epg_last_synced: t, playlist_last_synced: t };
    expect(decideSourceRefresh(meta, 2, NOW)).toEqual({ action: 'guide', trigger: 'guide-due' });
    expect(decideSourceRefresh(meta, 12, NOW)).toEqual({ action: 'none' });
  });
});

describe('formatSyncSummary', () => {
  it('writes ids, counts and timings only', () => {
    const line = formatSyncSummary({
      sourceId: 'src-1',
      kind: 'full',
      trigger: 'playlist-due',
      ok: true,
      channels: 22043,
      categories: 370,
      staleChannels: 12,
      staleCategories: 1,
      playlistBytes: 9_000_000,
      programs: 150000,
      playlistMs: 4321.4,
      epgMs: 30000.6,
      totalMs: 34322,
    });
    expect(line).toBe(
      '[SyncSummary] source=src-1 kind=full trigger=playlist-due result=ok channels=22043 categories=370 ' +
      'stale_channels=12 stale_categories=1 playlist_bytes=9000000 programs=150000 ' +
      'playlist=4321ms guide=30001ms total=34322ms'
    );
  });

  it('leaves out what a failed run does not know', () => {
    expect(
      formatSyncSummary({ sourceId: 's', kind: 'guide', trigger: 'retry', ok: false, totalMs: 10 })
    ).toBe('[SyncSummary] source=s kind=guide trigger=retry result=failed total=10ms');
  });
});
