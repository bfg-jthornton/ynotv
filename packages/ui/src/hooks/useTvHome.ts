/**
 * Rows for the Android TV Home screen: what was watched recently, favourite series,
 * and what is trending that the playlist actually has.
 *
 * Trending comes from Cinemeta's "top" lists (the same feed as the Popular
 * rows on Movies and Series), matched to the playlist's own copy so OK opens
 * the details straight away. Titles the playlist doesn't carry are left out.
 */
import { useEffect, useState } from 'react';
import { db, getAdjacentEpisode, getRecentlyWatched, getSeriesEpisodes } from '../db';
import type { StoredMovie, StoredSeries, StoredEpisode } from '../db';
import { fetchCatalog } from '../services/stremio-addon';
import { useStremioAddonStore } from '../stores/stremioAddonStore';
import { useVodFavoritesStore } from '../stores/vodFavoritesStore';
import type { StremioMetaPreview } from '../types/stremio';

export const TV_HOME_ROW_SIZE = 25;
const RECENT_HISTORY = 60;
const TRENDING_FETCH = 100;

export interface TvEpisodeLabel {
  seasonNum?: number;
  episodeNum?: number;
  episodeTitle?: string;
}

export interface TvHomeRow<T> {
  items: T[];
  episodes: Map<string, TvEpisodeLabel>;
  /** Percent played, for items stopped part way. */
  progress?: Map<string, number>;
  loading: boolean;
}

export type TvHomeItem = StoredMovie | StoredSeries;

export const isSeriesItem = (item: TvHomeItem): item is StoredSeries => 'series_id' in item && !!item.series_id;

const FINISHED_FRACTION = 0.9;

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
export async function nextEpisodeFor(
  seriesId: string,
): Promise<(TvEpisodeLabel & { progress?: number }) | null | undefined> {
  const [last] = await select<EpisodeHistoryRow>(
    `SELECT season_num, episode_num, progress_seconds, total_duration, completed
       FROM episode_history WHERE series_id = ? ORDER BY watched_at DESC LIMIT 1`,
    [seriesId],
  );
  if (!last) {
    const episodes = await getSeriesEpisodes(seriesId);
    return episodes.length ? label(episodes[0]) : undefined;
  }
  const fraction = last.total_duration > 0 ? last.progress_seconds / last.total_duration : 0;
  const finished = !!last.completed || fraction >= FINISHED_FRACTION;
  if (!finished) {
    return { seasonNum: last.season_num, episodeNum: last.episode_num, progress: Math.round(fraction * 100) };
  }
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

async function moviesByIds(ids: string[]): Promise<Map<string, StoredMovie>> {
  if (!ids.length) return new Map();
  const rows = await select<StoredMovie>(
    `SELECT * FROM vodMovies WHERE stream_id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  return new Map(rows.map((m) => [String(m.stream_id), m]));
}

/**
 * Recent: what was watched last, newest first. Movies stopped part way, and
 * each series on its next episode (the one stopped part way, or the one after
 * the last finished). Finished movies and finished series are left out.
 */
async function loadRecent(): Promise<TvHomeRow<TvHomeItem>> {
  const history = await getRecentlyWatched(RECENT_HISTORY);
  const seriesIds = [...new Set(history.filter((h) => h.media_type === 'series').map((h) => h.media_id))];
  const movieIds = [...new Set(history.filter((h) => h.media_type === 'movie').map((h) => h.media_id))];
  const [seriesById, moviesById] = await Promise.all([seriesByIds(seriesIds), moviesByIds(movieIds)]);
  const items: TvHomeItem[] = [];
  const episodes = new Map<string, TvEpisodeLabel>();
  const progress = new Map<string, number>();
  for (const h of history) {
    if (items.length >= TV_HOME_ROW_SIZE) break;
    if (h.media_type === 'movie') {
      const movie = moviesById.get(h.media_id);
      const played = h.progress_seconds ?? 0;
      const total = h.total_duration ?? 0;
      if (!movie || played <= 0 || (total > 0 && played / total >= FINISHED_FRACTION)) continue;
      items.push(movie);
      if (total > 0) progress.set(h.media_id, Math.round((played / total) * 100));
      continue;
    }
    const series = seriesById.get(h.media_id);
    if (!series) continue;
    const next = await nextEpisodeFor(h.media_id);
    if (next === null) continue; // all caught up
    items.push(series);
    if (next) {
      const { progress: percent, ...episode } = next;
      episodes.set(h.media_id, episode);
      if (percent) progress.set(h.media_id, percent);
    } else if (h.season_num && h.episode_num) {
      episodes.set(h.media_id, { seasonNum: h.season_num, episodeNum: h.episode_num });
    }
  }
  return { items, episodes, progress, loading: false };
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

/** Titles looked up per LIKE query on the slow path: each adds about 0.1s on a TV. */
const TRENDING_BATCH = 20;

type NameRow = { id: string; name: string };

const MAX_CHAR = String.fromCharCode(0xffff);

/**
 * Playlist rows whose name starts with one of the titles, after the usual
 * language prefixes ("EN - Dune", "|EN| Dune", "Dune"). Uses the name index:
 * about 0.1s for 50 titles on a TV, where a LIKE '%title%' search reads the
 * whole table (several seconds per batch on 100,000 movies).
 */
async function rowsByPrefix(table: string, idColumn: string, titles: string[], lang: string): Promise<NameRow[]> {
  const prefixes = [`${lang} - `, `|${lang}| `, `${lang}: `, `${lang} | `, ''];
  const conds: string[] = [];
  const values: string[] = [];
  for (const title of titles) {
    for (const prefix of prefixes) {
      conds.push('(name >= ? AND name < ?)');
      // Every name that starts with prefix + title sorts below this bound.
      values.push(prefix + title, `${prefix}${title}${MAX_CHAR}`);
    }
  }
  return select<NameRow>(`SELECT ${idColumn} AS id, name FROM ${table} WHERE ${conds.join(' OR ')}`, values);
}

/** The slow path, for playlists that name titles some other way. */
async function rowsByLike(table: string, idColumn: string, titles: string[]): Promise<NameRow[]> {
  const rows: NameRow[] = [];
  for (let i = 0; i < titles.length; i += TRENDING_BATCH) {
    const batch = titles.slice(i, i + TRENDING_BATCH);
    rows.push(
      ...(await select<NameRow>(
        `SELECT ${idColumn} AS id, name FROM ${table} WHERE ${batch.map(() => 'name LIKE ?').join(' OR ')}`,
        batch.map((t) => `%${t}%`),
      )),
    );
  }
  return rows;
}

function groupByTitle(rows: NameRow[]): Map<string, NameRow[]> {
  const byTitle = new Map<string, NameRow[]>();
  for (const row of rows) {
    const key = normaliseTitle(row.name || '');
    byTitle.set(key, [...(byTitle.get(key) ?? []), row]);
  }
  return byTitle;
}

/**
 * The playlist's copy of each trending title, matched on the normalised name.
 * With several copies the one from the same year, then the one in the TV's
 * language, wins.
 */
async function loadTrending<T extends StoredMovie | StoredSeries>(
  baseUrl: string | undefined,
  type: 'movie' | 'series',
  isFavourite: (id: string) => boolean,
): Promise<TvHomeRow<T>> {
  const done = (items: T[]): TvHomeRow<T> => ({ items, episodes: new Map(), loading: false });
  if (!baseUrl) return done([]);
  const resp = await fetchCatalog(baseUrl, type, 'top', { limit: String(TRENDING_FETCH) });
  const metas: StremioMetaPreview[] = (resp?.metas ?? []).filter((m: StremioMetaPreview) => !!m.name?.trim());
  const titles = metas.map((m) => m.name!.trim());
  const table = type === 'movie' ? 'vodMovies' : 'vodSeries';
  const idColumn = type === 'movie' ? 'stream_id' : 'series_id';
  const lang = (navigator.language || 'en').slice(0, 2).toUpperCase();
  const langPrefix = new RegExp(`^\\W*${lang}\\b`, 'i');

  let rows = await rowsByPrefix(table, idColumn, titles, lang);
  let byTitle = groupByTitle(rows);
  const found = titles.filter((t) => byTitle.has(normaliseTitle(t))).length;
  if (found < Math.min(TV_HOME_ROW_SIZE, titles.length) / 2) {
    rows = [...rows, ...(await rowsByLike(table, idColumn, titles))];
    byTitle = groupByTitle(rows);
  }

  const picks: { id: string; background?: string }[] = [];
  const seen = new Set<string>();
  for (const meta of metas) {
    if (picks.length >= TV_HOME_ROW_SIZE) break;
    const copies = (byTitle.get(normaliseTitle(meta.name!)) ?? []).filter(
      (c) => !seen.has(c.id) && !isFavourite(c.id),
    );
    if (!copies.length) continue;
    const year = String(meta.year ?? meta.releaseInfo ?? '').slice(0, 4);
    const sameYear = year ? copies.filter((c) => c.name.includes(year)) : [];
    const pool = sameYear.length ? sameYear : copies;
    const copy = pool.find((c) => langPrefix.test(c.name)) ?? pool[0];
    seen.add(copy.id);
    picks.push({ id: copy.id, background: meta.background });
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

/** The last rows shown, so going back to Home shows them at once while they refresh. */
const lastRows: {
  recent?: TvHomeRow<TvHomeItem>;
  favouriteSeries?: TvHomeRow<StoredSeries>;
  trendingSeries?: TvHomeRow<StoredSeries>;
  trendingMovies?: TvHomeRow<StoredMovie>;
} = {};

/**
 * Trending rows are also saved on the device, so Home shows them as soon as
 * the app opens (the lookups wait behind the channel and guide loading that
 * follows a launch) and swaps in the fresh ones when they arrive.
 */
const TRENDING_STORE_KEY = 'ynotv.tvHome.trending.v1';

/** A row as saved: its maps as entry lists. */
type SavedRow<T> = { items: T[]; episodes?: [string, TvEpisodeLabel][]; progress?: [string, number][] };

type SavedTrending = {
  series?: StoredSeries[];
  movies?: StoredMovie[];
  /** When each trending row was looked up, and for which feed and favourites. */
  seriesFresh?: TrendingStamp;
  moviesFresh?: TrendingStamp;
  recent?: SavedRow<TvHomeItem>;
  favouriteSeries?: SavedRow<StoredSeries>;
};

function readSavedTrending(): SavedTrending {
  try {
    return JSON.parse(localStorage.getItem(TRENDING_STORE_KEY) || '{}') as SavedTrending;
  } catch {
    return {};
  }
}

function saveTrending(part: SavedTrending) {
  try {
    localStorage.setItem(TRENDING_STORE_KEY, JSON.stringify({ ...readSavedTrending(), ...part }));
  } catch {
    // Storage full or unavailable: the rows just load from scratch next time.
  }
}

/**
 * Trending lists change slowly: a saved row younger than this is shown as is,
 * without asking the feed again or matching it against the playlist (which
 * cost a download and several database lookups on every launch).
 */
export const TRENDING_FRESH_MS = 6 * 60 * 60 * 1000;

type TrendingStamp = { at: number; key: string };

/** Whether a saved trending row can be shown without looking it up again. */
export function isTrendingFresh(stamp: TrendingStamp | undefined, key: string, now = Date.now()): boolean {
  return !!stamp && stamp.key === key && now - stamp.at >= 0 && now - stamp.at < TRENDING_FRESH_MS;
}

function savedRow<T>(items: T[] | undefined): TvHomeRow<T> | undefined {
  return items?.length ? { items, episodes: new Map(), loading: false } : undefined;
}

/**
 * Recent and Favourite Series are saved too. While they load, their
 * placeholder cards push the trending rows below the screen, and the TV
 * doesn't fetch pictures it can't see: the whole page looked empty until the
 * database was free (half a minute after a launch).
 */
function toSaved<T>(row: TvHomeRow<T>): SavedRow<T> {
  return { items: row.items, episodes: [...row.episodes], progress: row.progress ? [...row.progress] : undefined };
}

function fromSaved<T>(saved: SavedRow<T> | undefined): TvHomeRow<T> | undefined {
  if (!saved?.items) return undefined;
  return {
    items: saved.items,
    episodes: new Map(saved.episodes ?? []),
    progress: saved.progress ? new Map(saved.progress) : undefined,
    loading: false,
  };
}

export function useTvHome() {
  const favourites = useVodFavoritesStore((s) => s.favorites);
  const addons = useStremioAddonStore((s) => s.addons);
  const cinemetaUrl = addons.find((a) => a.id === 'com.linvo.cinemeta' || a.baseUrl.includes('cinemeta'))?.baseUrl;

  const [recent, setRecent] = useState<TvHomeRow<TvHomeItem>>(
    () => lastRows.recent ?? fromSaved(readSavedTrending().recent) ?? emptyRow(),
  );
  const [favouriteSeries, setFavouriteSeries] = useState<TvHomeRow<StoredSeries>>(
    () => lastRows.favouriteSeries ?? fromSaved(readSavedTrending().favouriteSeries) ?? emptyRow(),
  );
  const [trendingSeries, setTrendingSeries] = useState<TvHomeRow<StoredSeries>>(
    () => lastRows.trendingSeries ?? savedRow(readSavedTrending().series) ?? emptyRow(),
  );
  const [trendingMovies, setTrendingMovies] = useState<TvHomeRow<StoredMovie>>(
    () => lastRows.trendingMovies ?? savedRow(readSavedTrending().movies) ?? emptyRow(),
  );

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
      await settle((row) => {
        setRecent((lastRows.recent = row));
        saveTrending({ recent: toSaved(row) });
      }, loadRecent());
      await settle(
        (row) => {
          setFavouriteSeries((lastRows.favouriteSeries = row));
          saveTrending({ favouriteSeries: toSaved(row) });
        },
        loadFavouriteSeries(favouriteSeriesIds),
      );
      // A trending row is looked up again only when it is old, or the feed or
      // the favourites it leaves out have changed.
      const trendingKey = `${cinemetaUrl ?? ''}|${favouriteKey}`;
      const saved = readSavedTrending();
      if (!(saved.series?.length && isTrendingFresh(saved.seriesFresh, trendingKey))) {
        await settle(
          (row) => {
            // An empty refresh (feed down, addons still loading) keeps what is shown.
            setTrendingSeries((prev) => (lastRows.trendingSeries = row.items.length || !prev.items.length ? row : prev));
            if (row.items.length) saveTrending({ series: row.items, seriesFresh: { at: Date.now(), key: trendingKey } });
          },
          loadTrending<StoredSeries>(cinemetaUrl, 'series', (id) => favSeries.has(id)),
        );
      }
      if (!(saved.movies?.length && isTrendingFresh(saved.moviesFresh, trendingKey))) {
        await settle(
          (row) => {
            setTrendingMovies((prev) => (lastRows.trendingMovies = row.items.length || !prev.items.length ? row : prev));
            if (row.items.length) saveTrending({ movies: row.items, moviesFresh: { at: Date.now(), key: trendingKey } });
          },
          loadTrending<StoredMovie>(cinemetaUrl, 'movie', (id) => favMovies.has(id)),
        );
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favouriteKey, cinemetaUrl]);

  return { recent, favouriteSeries, trendingSeries, trendingMovies };
}
