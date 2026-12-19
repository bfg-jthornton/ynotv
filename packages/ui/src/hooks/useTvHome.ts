/**
 * Rows for the Android TV Home screen: what to watch next, favourite series,
 * and what is trending that the playlist actually has.
 *
 * Trending comes from Cinemeta's "top" lists (the same feed as the Popular
 * rows on Movies and Series), matched to the playlist's own copy so OK opens
 * the details straight away. Titles the playlist doesn't carry are left out.
 */
import { useEffect, useState } from 'react';
import { db, getAdjacentEpisode, getRecentlyWatchedByType, getSeriesEpisodes } from '../db';
import type { StoredMovie, StoredSeries, StoredEpisode } from '../db';
import { fetchCatalog } from '../services/stremio-addon';
import { useStremioAddonStore } from '../stores/stremioAddonStore';
import { useVodFavoritesStore } from '../stores/vodFavoritesStore';
import type { StremioMetaPreview } from '../types/stremio';

export const TV_HOME_ROW_SIZE = 25;
const NEXT_UP_HISTORY = 40;
const TRENDING_FETCH = 100;

export interface TvEpisodeLabel {
  seasonNum?: number;
  episodeNum?: number;
  episodeTitle?: string;
}

export interface TvHomeRow<T> {
  items: T[];
  episodes: Map<string, TvEpisodeLabel>;
  loading: boolean;
}

interface EpisodeHistoryRow {
  season_num: number;
  episode_num: number;
  progress_seconds: number;
  total_duration: number;
  completed: number;
}

const emptyRow = <T,>(): TvHomeRow<T> => ({ items: [], episodes: new Map(), loading: true });

async function select<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const dbInstance = await (db as any).dbPromise;
  return ((await dbInstance.select(sql, params)) as T[]) ?? [];
}

const label = (ep: Pick<StoredEpisode, 'season_num' | 'episode_num' | 'title'>): TvEpisodeLabel => ({
  seasonNum: ep.season_num,
  episodeNum: ep.episode_num,
  episodeTitle: ep.title || undefined,
});

/**
 * The episode to watch next: the last one started if it isn't finished, the
 * one after it if it is, the first episode if nothing has been watched.
 * `null` when the series is finished. `undefined` when it can't be told
 * (the episode list hasn't been loaded from the playlist yet).
 */
export async function nextEpisodeFor(seriesId: string): Promise<TvEpisodeLabel | null | undefined> {
  const [last] = await select<EpisodeHistoryRow>(
    `SELECT season_num, episode_num, progress_seconds, total_duration, completed
       FROM episode_history WHERE series_id = ? ORDER BY watched_at DESC LIMIT 1`,
    [seriesId],
  );
  if (!last) {
    const episodes = await getSeriesEpisodes(seriesId);
    return episodes.length ? label(episodes[0]) : undefined;
  }
  const finished =
    !!last.completed || (last.total_duration > 0 && last.progress_seconds / last.total_duration >= 0.9);
  if (!finished) return { seasonNum: last.season_num, episodeNum: last.episode_num };
  const next = await getAdjacentEpisode(seriesId, last.season_num, last.episode_num, 'next');
  if (next) return label(next);
  // Finished episode with no next one: either the end of the series, or the
  // episode list isn't cached. Only the first counts as "finished".
  const episodes = await getSeriesEpisodes(seriesId);
  return episodes.length ? null : undefined;
}

async function seriesByIds(ids: string[]): Promise<Map<string, StoredSeries>> {
  if (!ids.length) return new Map();
  const rows = await select<StoredSeries>(
    `SELECT * FROM vodSeries WHERE series_id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  return new Map(rows.map((s) => [s.series_id, s]));
}

async function loadNextUp(): Promise<TvHomeRow<StoredSeries>> {
  const history = await getRecentlyWatchedByType('series', NEXT_UP_HISTORY);
  const ids = [...new Set(history.map((h) => h.media_id))];
  const byId = await seriesByIds(ids);
  const items: StoredSeries[] = [];
  const episodes = new Map<string, TvEpisodeLabel>();
  for (const id of ids) {
    if (items.length >= TV_HOME_ROW_SIZE) break;
    const series = byId.get(id);
    if (!series) continue;
    const next = await nextEpisodeFor(id);
    if (next === null) continue; // all caught up
    items.push(series);
    if (next) episodes.set(id, next);
    else {
      const h = history.find((row) => row.media_id === id);
      if (h?.season_num && h.episode_num) episodes.set(id, { seasonNum: h.season_num, episodeNum: h.episode_num });
    }
  }
  return { items, episodes, loading: false };
}

async function loadFavouriteSeries(favouriteIds: string[]): Promise<TvHomeRow<StoredSeries>> {
  const byId = await seriesByIds(favouriteIds);
  const items: StoredSeries[] = [];
  const episodes = new Map<string, TvEpisodeLabel>();
  for (const id of favouriteIds) {
    const series = byId.get(id);
    if (!series) continue;
    items.push(series);
    const next = await nextEpisodeFor(id);
    if (next) episodes.set(id, next);
  }
  return { items, episodes, loading: false };
}

/** "|EN| The Bear (2022) (US) [4K]" -> "the bear" */
export function normaliseTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^\s*(\|[^|]*\||\[[^\]]*\]|[a-z]{2,3}\s*[:|-])\s*/i, '')
    .replace(/\(\d{4}\)|\([a-z]{2,3}\)|\[[^\]]*\]|\b(4k|uhd|fhd|hd|multi[- ]?sub)\b/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Titles looked up per query: each LIKE adds about 0.1s on a TV. */
const TRENDING_BATCH = 20;

/**
 * The playlist's copy of each title, by normalised name. One query per batch
 * of titles (a scan of the whole table), stopping once the row is full.
 * With several copies (languages, 4K) the one in the TV's language wins.
 */
async function loadTrending<T extends StoredMovie | StoredSeries>(
  baseUrl: string | undefined,
  type: 'movie' | 'series',
  isFavourite: (id: string) => boolean,
): Promise<TvHomeRow<T>> {
  const done = (items: T[]): TvHomeRow<T> => ({ items, episodes: new Map(), loading: false });
  if (!baseUrl) return done([]);
  const resp = await fetchCatalog(baseUrl, type, 'top', { limit: String(TRENDING_FETCH) });
  const metas = (resp?.metas ?? []).filter((m: StremioMetaPreview) => !!m.name?.trim());
  const table = type === 'movie' ? 'vodMovies' : 'vodSeries';
  const idColumn = type === 'movie' ? 'stream_id' : 'series_id';
  const lang = (navigator.language || 'en').slice(0, 2).toUpperCase();
  const langPrefix = new RegExp(`^\\W*${lang}\\b`, 'i');
  const prefersLang = (name: string) => langPrefix.test(name);

  const picks: { id: string; background?: string }[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < metas.length && picks.length < TV_HOME_ROW_SIZE; i += TRENDING_BATCH) {
    const batch: StremioMetaPreview[] = metas.slice(i, i + TRENDING_BATCH);
    const rows = await select<{ id: string; name: string }>(
      `SELECT ${idColumn} AS id, name FROM ${table} WHERE ${batch.map(() => 'name LIKE ?').join(' OR ')}`,
      batch.map((m) => `%${m.name!.trim()}%`),
    );
    const byTitle = new Map<string, { id: string; name: string }[]>();
    for (const row of rows) {
      const key = normaliseTitle(row.name || '');
      byTitle.set(key, [...(byTitle.get(key) ?? []), row]);
    }
    for (const meta of batch) {
      if (picks.length >= TV_HOME_ROW_SIZE) break;
      const copies = (byTitle.get(normaliseTitle(meta.name!)) ?? []).filter(
        (c) => !seen.has(c.id) && !isFavourite(c.id),
      );
      if (!copies.length) continue;
      const copy = copies.find((c) => prefersLang(c.name)) ?? copies[0];
      seen.add(copy.id);
      picks.push({ id: copy.id, background: meta.background });
    }
  }
  if (!picks.length) return done([]);

  const full = await select<T>(
    `SELECT * FROM ${table} WHERE ${idColumn} IN (${picks.map(() => '?').join(',')})`,
    picks.map((p) => p.id),
  );
  const byId = new Map(full.map((row) => [String((row as unknown as Record<string, unknown>)[idColumn]), row]));
  return done(
    picks.flatMap(({ id, background }) => {
      const row = byId.get(id);
      if (!row) return [];
      // The feed's wide picture suits the TV's wide cards better than the poster.
      return [background ? ({ ...row, _tvBackdrop: background } as T) : row];
    }),
  );
}

export function useTvHome() {
  const favourites = useVodFavoritesStore((s) => s.favorites);
  const addons = useStremioAddonStore((s) => s.addons);
  const cinemetaUrl = addons.find((a) => a.id === 'com.linvo.cinemeta' || a.baseUrl.includes('cinemeta'))?.baseUrl;

  const [nextUp, setNextUp] = useState<TvHomeRow<StoredSeries>>(emptyRow);
  const [favouriteSeries, setFavouriteSeries] = useState<TvHomeRow<StoredSeries>>(emptyRow);
  const [trendingSeries, setTrendingSeries] = useState<TvHomeRow<StoredSeries>>(emptyRow);
  const [trendingMovies, setTrendingMovies] = useState<TvHomeRow<StoredMovie>>(emptyRow);

  const favouriteSeriesIds = favourites.filter((f) => f.type === 'series').map((f) => f.id);
  const favouriteKey = favourites.map((f) => `${f.type}:${f.id}`).join(',');

  useEffect(() => {
    let active = true;
    const favSeries = new Set(favouriteSeriesIds);
    const favMovies = new Set(favourites.filter((f) => f.type === 'movie').map((f) => f.id));
    const settle = <T,>(set: (row: TvHomeRow<T>) => void, work: Promise<TvHomeRow<T>>) =>
      work
        .catch((err) => {
          console.error('[TvHome] Row failed:', err);
          return { items: [], episodes: new Map(), loading: false } as TvHomeRow<T>;
        })
        .then((row) => {
          if (active) set(row);
        });

    // One after another: the TV's database handles one query at a time well,
    // and the top rows matter most.
    void (async () => {
      await settle(setNextUp, loadNextUp());
      await settle(setFavouriteSeries, loadFavouriteSeries(favouriteSeriesIds));
      await settle(setTrendingSeries, loadTrending<StoredSeries>(cinemetaUrl, 'series', (id) => favSeries.has(id)));
      await settle(setTrendingMovies, loadTrending<StoredMovie>(cinemetaUrl, 'movie', (id) => favMovies.has(id)));
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favouriteKey, cinemetaUrl]);

  return { nextUp, favouriteSeries, trendingSeries, trendingMovies };
}
