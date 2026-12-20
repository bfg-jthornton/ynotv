/**
 * The playlist's other copies of a movie or series: the same title in other
 * languages ("EN - Succession", "ES - Succession", "DE - Succession (2018)").
 *
 * Looked up on the name index, one range per language tag the playlist uses,
 * so it stays quick on a TV with 100,000 movies.
 */
import { useEffect, useState } from 'react';
import { db } from '../db';
import type { StoredMovie, StoredSeries } from '../db';
import { vodLanguageLabel, vodLanguageTag } from '../utils/vodLanguage';
import { normaliseTitle } from './useTvHome';

export interface VodVersion<T> {
  item: T;
  label: string;
}

const MAX_CHAR = String.fromCharCode(0xffff);

async function select<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const dbInstance = await (db as any).dbPromise;
  return ((await dbInstance.select(sql, params)) as T[]) ?? [];
}

/** "EN - " style prefixes each table uses, read once per session. */
const prefixCache = new Map<string, Promise<string[]>>();

function namePrefixes(table: string): Promise<string[]> {
  let cached = prefixCache.get(table);
  if (!cached) {
    cached = select<{ p: string }>(
      `SELECT substr(name, 1, instr(name, ' - ') + 2) AS p FROM ${table}
        WHERE instr(name, ' - ') BETWEEN 2 AND 8 GROUP BY p HAVING COUNT(*) >= 5`,
    )
      .then((rows) => rows.map((r) => r.p).filter((p) => vodLanguageTag(p + 'x')))
      .catch(() => {
        prefixCache.delete(table);
        return [];
      });
    prefixCache.set(table, cached);
  }
  return cached;
}

const yearOf = (name: string) => /\((\d{4})\)/.exec(name)?.[1];

/** "ES - Succession (2018) [4K]" -> "Succession" */
function baseTitle(name: string): string {
  const tag = vodLanguageTag(name);
  const rest = tag ? name.replace(/^\s*(\|[^|]*\||\S+\s+[-–—])\s*/, '') : name;
  return rest.split(/\s+[([]/)[0].trim();
}

export function useVodVersions<T extends StoredMovie | StoredSeries>(
  item: T | null,
  type: 'movie' | 'series',
  enabled = true,
): VodVersion<T>[] {
  const [versions, setVersions] = useState<VodVersion<T>[]>([]);
  const table = type === 'movie' ? 'vodMovies' : 'vodSeries';
  const idColumn = type === 'movie' ? 'stream_id' : 'series_id';
  const id = item ? String((item as unknown as Record<string, unknown>)[idColumn]) : '';
  const name = item?.name ?? '';

  useEffect(() => {
    setVersions([]);
    if (!enabled || !id || !name) return;
    let active = true;
    void (async () => {
      const title = baseTitle(name);
      if (!title) return;
      const prefixes = ['', ...(await namePrefixes(table))];
      const conds = prefixes.map(() => '(name >= ? AND name < ?)').join(' OR ');
      const values = prefixes.flatMap((p) => [p + title, p + title + MAX_CHAR]);
      const rows = await select<T>(`SELECT * FROM ${table} WHERE ${conds}`, values);
      // Compared without the bracketed notes: "Alice (ENG-SUB) (2026)" is "Alice".
      const key = normaliseTitle(title);
      const year = yearOf(name);
      const matches = rows.filter((row) => {
        if (normaliseTitle(baseTitle(row.name)) !== key) return false;
        // Two titles with different years are different shows.
        const rowYear = yearOf(row.name);
        return !year || !rowYear || rowYear === year;
      });
      // Only worth showing when there is more than this one copy.
      if (!active || matches.length < 2) return;
      const labelled = matches.map((row) => ({ item: row, label: vodLanguageLabel(row.name) ?? row.name }));
      labelled.sort((a, b) => a.label.localeCompare(b.label));
      setVersions(labelled);
    })().catch((err) => console.warn('[VodVersions] Lookup failed:', err));
    return () => {
      active = false;
    };
  }, [enabled, id, name, table]);

  return versions;
}
