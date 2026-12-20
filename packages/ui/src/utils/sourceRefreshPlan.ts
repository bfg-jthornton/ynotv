/**
 * What an automatic refresh of a live source should do: nothing, the guide
 * only, or the whole playlist (which then refreshes the guide too).
 *
 * The playlist and the guide age at different rates. A provider's guide moves
 * every few hours, while its channel list barely changes from one day to the
 * next — and on a large playlist (20k+ channels) re-downloading and re-storing
 * it is the expensive part. They used to share one clock (`last_synced`, every
 * `epgRefreshHours`), so the whole playlist came down every six hours. Now each
 * has its own stamp in `sourcesMeta`:
 *
 * - `playlist_last_synced`: channels and categories stored. Refreshed every
 *   `PLAYLIST_REFRESH_HOURS`.
 * - `epg_last_synced`: the guide step finished. Refreshed every guide interval
 *   (`epgRefreshHours`, or the source's own `custom_refresh_interval`).
 * - `last_synced`: unchanged meaning for older readers — the last run that
 *   finished through the guide step, set to the same instant as
 *   `epg_last_synced`. A failed run also writes it (and only it), which is how
 *   a failure is told apart from success: `last_synced` later than both part
 *   stamps.
 *
 * Databases written before the split only have `last_synced`; it stands in for
 * both missing stamps, so an upgrade does not trigger an unplanned download.
 */

/** How often the playlist itself is re-downloaded by automatic refreshes. */
export const PLAYLIST_REFRESH_HOURS = 24;

/** Why a sync ran; logged in the one-line sync summary. */
export type SyncTrigger = 'playlist-due' | 'guide-due' | 'manual' | 'retry';

export interface SourceRefreshStamps {
  last_synced?: Date | string | null;
  epg_last_synced?: Date | string | null;
  playlist_last_synced?: Date | string | null;
}

export type SourceRefreshPlan =
  | { action: 'none' }
  | { action: 'playlist'; trigger: SyncTrigger }
  | { action: 'guide'; trigger: SyncTrigger };

const HOUR_MS = 60 * 60 * 1000;

function toMs(value: Date | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Decide the refresh for one source.
 *
 * `guideRefreshHours` is the resolved guide interval; 0 means manual only, and
 * then nothing is refreshed automatically (the playlist included), as before.
 * A failed run backs off for one guide interval, as it always has.
 */
export function decideSourceRefresh(
  meta: SourceRefreshStamps | null | undefined,
  guideRefreshHours: number,
  now: number = Date.now(),
  playlistRefreshHours: number = PLAYLIST_REFRESH_HOURS
): SourceRefreshPlan {
  if (guideRefreshHours === 0) return { action: 'none' };

  const lastRun = toMs(meta?.last_synced);
  const playlistAt = toMs(meta?.playlist_last_synced) ?? lastRun;
  const guideAt = toMs(meta?.epg_last_synced) ?? lastRun;
  const guideMs = guideRefreshHours * HOUR_MS;

  // Never synced: the whole source.
  if (playlistAt === null) return { action: 'playlist', trigger: 'playlist-due' };

  // The latest run failed (it stamps only last_synced): wait out one guide
  // interval before trying again rather than hammering a provider that is down.
  const lastSuccess = Math.max(playlistAt, guideAt ?? 0);
  if (lastRun !== null && lastRun > lastSuccess && now - lastRun <= guideMs) {
    return { action: 'none' };
  }

  if (now - playlistAt > playlistRefreshHours * HOUR_MS) {
    return { action: 'playlist', trigger: 'playlist-due' };
  }

  // The playlist landed but the guide step after it never finished (the app
  // was closed mid-sync): redo only the guide.
  if (guideAt === null || guideAt < playlistAt) {
    return { action: 'guide', trigger: 'retry' };
  }

  if (now - guideAt > guideMs) return { action: 'guide', trigger: 'guide-due' };

  return { action: 'none' };
}

/** Counts and timings for the one log line each sync writes. */
export interface SyncSummary {
  sourceId: string;
  /** `full`: playlist + guide. `guide`: guide only, from the stored channels. */
  kind: 'full' | 'guide';
  trigger: SyncTrigger;
  ok: boolean;
  channels?: number;
  categories?: number;
  staleChannels?: number;
  staleCategories?: number;
  /** Playlist bytes downloaded (native sync only; 0 when unknown). */
  playlistBytes?: number;
  programs?: number;
  playlistMs?: number;
  epgMs?: number;
  totalMs: number;
}

/**
 * One line per sync. Deliberately only ids, counts and timings: no URLs,
 * credentials, channel names or other provider data.
 */
export function formatSyncSummary(s: SyncSummary): string {
  const parts = [
    `source=${s.sourceId}`,
    `kind=${s.kind}`,
    `trigger=${s.trigger}`,
    `result=${s.ok ? 'ok' : 'failed'}`,
  ];
  const count = (key: string, value: number | undefined) => {
    if (value !== undefined) parts.push(`${key}=${value}`);
  };
  const ms = (key: string, value: number | undefined) => {
    if (value !== undefined) parts.push(`${key}=${Math.round(value)}ms`);
  };
  count('channels', s.channels);
  count('categories', s.categories);
  count('stale_channels', s.staleChannels);
  count('stale_categories', s.staleCategories);
  count('playlist_bytes', s.playlistBytes);
  count('programs', s.programs);
  ms('playlist', s.playlistMs);
  ms('guide', s.epgMs);
  ms('total', s.totalMs);
  return `[SyncSummary] ${parts.join(' ')}`;
}
