/**
 * Regions available in each synced playlist (#27), for the per-playlist
 * channel lists in Settings > Sources (#25).
 *
 * Playlists label regions two ways: a prefix on the channel name
 * ("USA - CNN", "UK: BBC One", "|FR| TF1") and the category name, often a
 * continent tag plus a country ("|AM| CANADA", "|EU| FRANCE CINEMA"). Only
 * labels found in a known list of countries and areas count, so genre and
 * brand tags ("VIP", "4K", "SPORTS", "OSN", "F1") are never read as
 * regions; anything without a known label is Unknown. The channel's own
 * prefix wins over its category, being the more specific.
 *
 * The grouping runs in SQL (one row per distinct prefix and category, not
 * per channel) after a sync, never at launch, and the result is kept per
 * source on the device.
 */
import { db } from '../db';
import { useUIStore } from '../stores/uiStore';

export interface RegionCount {
  /** ISO 3166 country code ("US"), an area id ("AREA:ARABIC"), "all" or "unknown". */
  id: string;
  label: string;
  count: number;
}

export interface SourceRegions {
  sourceId: string;
  computedAt: number;
  total: number;
  /** All first, then regions by channel count, then Unknown. */
  regions: RegionCount[];
}

export const REGION_ALL = 'all';
export const REGION_UNKNOWN = 'unknown';

/** Every assigned ISO 3166-1 alpha-2 code, plus Kosovo's XK. */
const ISO_CODES = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO ' +
  'JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR ' +
  'MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO ' +
  'RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV ' +
  'TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK'
).split(' ');
const ISO = new Set(ISO_CODES);

/**
 * Areas playlists use instead of a country. Where an area tag is also an
 * ISO code, playlists mean the area: "|AF|" holds African channels, not
 * Afghanistan's, and "AR" holds Arabic channels, not Argentina's.
 */
const AREAS: Record<string, string> = {
  AF: 'Africa',
  AM: 'Americas',
  AR: 'Arabic',
  AS: 'Asia',
  EU: 'Europe',
  NA: 'North America',
  LAT: 'Latin America',
  CAR: 'Caribbean',
  BLN: 'Balkans',
};

/** Other spellings of a country code, as playlists write them. */
const COUNTRY_ALIASES: Record<string, string> = {
  USA: 'US', UK: 'GB', CAN: 'CA', CAFR: 'CA', GER: 'DE', ITA: 'IT', SP: 'ES', ESP: 'ES', POR: 'PT',
  NED: 'NL', SWE: 'SE', NOR: 'NO', DEN: 'DK', FIN: 'FI', RUS: 'RU', ALB: 'AL', PAK: 'PK', IND: 'IN',
  BRA: 'BR', ARG: 'AR', MEX: 'MX', AUS: 'AU', NZL: 'NZ', IRL: 'IE', SUI: 'CH', AUT: 'AT', POL: 'PL',
  ROU: 'RO', ROM: 'RO', AFG: 'AF', ARM: 'AM', IRN: 'IR', IRQ: 'IQ', KSA: 'SA', UAE: 'AE', TUR: 'TR',
  GRE: 'GR', HUN: 'HU', CZE: 'CZ', SVK: 'SK', SRB: 'RS', CRO: 'HR', BIH: 'BA', MKD: 'MK', SLO: 'SI',
  UKR: 'UA', BLR: 'BY', ISR: 'IL', EGY: 'EG', MAR: 'MA', ALG: 'DZ', TUN: 'TN', NIG: 'NG', GHA: 'GH',
  SEN: 'SN', SOM: 'SO', UGA: 'UG', ETH: 'ET', ETHO: 'ET', PHI: 'PH', VNM: 'VN', VIE: 'VN', THA: 'TH',
  MLY: 'MY', SRI: 'LK', JPN: 'JP', KOR: 'KR', CHN: 'CN', CHI: 'CN',
};

/** Country names as playlists write them in category names, beyond the English ones. */
const EXTRA_COUNTRY_NAMES: Record<string, string> = {
  USA: 'US', 'UNITED STATES': 'US', UK: 'GB', ENGLAND: 'GB', SCOTLAND: 'GB', 'GREAT BRITAIN': 'GB',
  ESPAÑA: 'ES', ESPANA: 'ES', DEUTSCHLAND: 'DE', BELGIQUE: 'BE', BELGIUM: 'BE', NEDERLAND: 'NL',
  HOLLAND: 'NL', SWISS: 'CH', SUISSE: 'CH', GEORGIE: 'GE', AZERBAYCAN: 'AZ', SRILANKA: 'LK',
  HONGKONG: 'HK', KOSOVO: 'XK', SAOUDI: 'SA', 'SAUDI ARABIA': 'SA', UAE: 'AE', CZECH: 'CZ',
  'SOUTH KOREA': 'KR', KOREA: 'KR', 'DOMINICANA REP': 'DO', DOMINICANA: 'DO', 'CONGO/GABON': 'CG',
  TURKEY: 'TR', RUSSIA: 'RU', VIETNAM: 'VN', IRAN: 'IR', SYRIA: 'SY', PALESTINE: 'PS', MACEDONIA: 'MK',
  BOSNIA: 'BA', 'IVORY COAST': 'CI', LAOS: 'LA', BOLIVIA: 'BO', VENEZUELA: 'VE', TAIWAN: 'TW',
};

// Made on first use: creating it loads the region names, about 0.3 s of
// start-up on a 2015 Android TV.
let displayNames: Intl.DisplayNames | null | undefined;

function countryLabel(code: string): string {
  if (displayNames === undefined) {
    try {
      displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
    } catch {
      displayNames = null;
    }
  }
  return (code === 'XK' ? 'Kosovo' : displayNames?.of(code)) || code;
}

/**
 * "COSTA RICA" -> "CR", from English names and the extras, longest first.
 * Built on first use: naming ~250 regions through Intl took about 0.2 s of
 * start-up on a 2015 Android TV.
 */
let countryByName: [string, string][] | null = null;
function countriesByName(): [string, string][] {
  if (countryByName) return countryByName;
  const names = new Map<string, string>();
  for (const code of ISO_CODES) {
    const name = countryLabel(code).toUpperCase();
    if (name && name !== code) names.set(name, code);
  }
  for (const [name, code] of Object.entries(EXTRA_COUNTRY_NAMES)) names.set(name, code);
  countryByName = [...names.entries()].sort((a, b) => b[0].length - a[0].length);
  return countryByName;
}

export interface Region {
  id: string;
  label: string;
}

/** A label from a prefix or a category tag ("USA", "|EU|", "CAFR"), or null. */
export function regionFromTag(raw: string): Region | null {
  const tag = raw.replace(/[|[\]()]/g, '').trim().toUpperCase();
  if (!tag) return null;
  if (AREAS[tag]) return { id: `AREA:${AREAS[tag].toUpperCase()}`, label: AREAS[tag] };
  const code = COUNTRY_ALIASES[tag] ?? (tag.length === 2 && ISO.has(tag) ? tag : null);
  return code ? { id: code, label: countryLabel(code) } : null;
}

/** The country a category name begins with after its tag ("|AM| CANADA" -> Canada). */
function countryFromName(text: string): Region | null {
  const name = text.toUpperCase().trim();
  for (const [country, code] of countriesByName()) {
    if (name === country || name.startsWith(`${country} `) || name.startsWith(`${country}/`)) {
      return { id: code, label: countryLabel(code) };
    }
  }
  return null;
}

/** Split "|EU| FRANCE CINEMA" into the tag "EU" and the rest "FRANCE CINEMA". */
function splitCategory(category: string): { tag: string; rest: string } {
  const m = /^\s*\|([^|]+)\|\s*(.*)$/.exec(category) ?? /^\s*([A-Za-z]{2,4})\s*[:|-]\s*(.*)$/.exec(category);
  return m ? { tag: m[1], rest: m[2] } : { tag: '', rest: category };
}

/** The region of a channel from its name prefix, then its category, or null. */
export function classifyChannel(prefix: string | null, category: string | null): Region | null {
  const { tag, rest } = category ? splitCategory(category) : { tag: '', rest: '' };
  // 1. A country the category names ("|EU| ISRAEL", "|SA| SURINAME").
  const namedCountry = rest ? countryFromName(rest) : null;
  if (namedCountry) return namedCountry;
  // "MK: RS" names Macedonia then a second tag: the first one counts.
  const first = (prefix ?? '').split(/[\s:]+/).find(Boolean) ?? '';
  const fromPrefix = first ? regionFromTag(first) : null;
  // 2. A spelled-out prefix ("USA", "CAFR"). Two letters are often a channel
  //    brand instead ("SV" Shahid VIP, "NF" Netflix in an Arabic category),
  //    so they only count when the category says nothing.
  if (fromPrefix && first.length > 2) return fromPrefix;
  // 3. The category's tag ("|AR|", "|DE|").
  const fromTag = tag ? regionFromTag(tag) : null;
  return fromTag ?? fromPrefix ?? (category ? countryFromName(category) : null);
}

/** Group counts (prefix, category, n) into the region list for one source. */
export function summariseRegions(
  sourceId: string,
  groups: { prefix: string | null; category: string | null; n: number }[],
): SourceRegions {
  const counts = new Map<string, RegionCount>();
  let total = 0;
  let unknown = 0;
  for (const g of groups) {
    total += g.n;
    const region = classifyChannel(g.prefix, g.category);
    if (!region) {
      unknown += g.n;
      continue;
    }
    const entry = counts.get(region.id) ?? { id: region.id, label: region.label, count: 0 };
    entry.count += g.n;
    counts.set(region.id, entry);
  }
  const regions = [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return {
    sourceId,
    computedAt: Date.now(),
    total,
    regions: [
      { id: REGION_ALL, label: 'All', count: total },
      ...regions,
      ...(unknown ? [{ id: REGION_UNKNOWN, label: 'Unknown', count: unknown }] : []),
    ],
  };
}

/**
 * Channel name prefix, in SQL: the text before " - " ("USA - CNN"), a
 * leading "|TAG|", or the text before ": " ("UK: BBC One"), if short.
 */
const PREFIX_SQL = `CASE
  WHEN instr(c.name, ' - ') BETWEEN 2 AND 12 THEN substr(c.name, 1, instr(c.name, ' - ') - 1)
  WHEN substr(c.name, 1, 1) = '|' AND instr(substr(c.name, 2), '|') BETWEEN 2 AND 8
    THEN substr(c.name, 2, instr(substr(c.name, 2), '|') - 1)
  WHEN instr(c.name, ': ') BETWEEN 2 AND 10 THEN substr(c.name, 1, instr(c.name, ': ') - 1)
  ELSE NULL END`;

/** Count a source's channels by region now (about 0.6 s for 22,000 channels on a TV). */
export async function computeSourceRegions(sourceId: string): Promise<SourceRegions> {
  const groups = await db.query<{ prefix: string | null; category: string | null; n: number }>(
    `SELECT prefix, category, COUNT(*) AS n FROM (
       SELECT ${PREFIX_SQL} AS prefix,
              (SELECT cat.category_name FROM channel_categories cc
                 JOIN categories cat ON cat.category_id = cc.category_id AND cat.source_id = cc.source_id
                WHERE cc.stream_id = c.stream_id LIMIT 1) AS category
         FROM channels c
        WHERE c.source_id = ?
     ) GROUP BY prefix, category`,
    [sourceId],
  );
  return summariseRegions(sourceId, groups);
}

const STORE_KEY = 'ynotv.sourceRegions.v1';

function readStore(): Record<string, SourceRegions> {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') as Record<string, SourceRegions>;
  } catch {
    return {};
  }
}

/** The last computed regions for a source, if any. */
export function getSourceRegions(sourceId: string): SourceRegions | null {
  return readStore()[sourceId] ?? null;
}

/** Recompute and keep the regions of the given sources; drops sources no longer present. */
export async function refreshSourceRegions(sourceIds: string[]): Promise<void> {
  const next: Record<string, SourceRegions> = {};
  for (const id of sourceIds) {
    try {
      next[id] = await computeSourceRegions(id);
    } catch (err) {
      console.error('[Regions] Failed for source', id, err);
      const previous = readStore()[id];
      if (previous) next[id] = previous;
    }
  }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: regions are recomputed after the next sync.
  }
  window.dispatchEvent(new CustomEvent('ynotv:source-regions-updated'));
}

async function enabledSourceIds(): Promise<string[]> {
  try {
    const result = await window.storage?.getSources();
    return (result?.data ?? []).filter((s) => s.enabled !== false).map((s) => s.id);
  } catch {
    return [];
  }
}

/** Before a first sync is seen, wait this long after launch to fill in missing lists. */
const FIRST_FILL_DELAY_MS = 3 * 60 * 1000;
/** After a channel sync ends, wait for its follow-up writes to settle. */
const AFTER_SYNC_DELAY_MS = 5000;

let refreshStarted = false;

/**
 * Keep the region lists current: recount after every channel sync, and fill
 * in sources that have none a few minutes after launch (never during the
 * launch itself, which already loads channels and the guide).
 */
export function startRegionRefresh(): () => void {
  if (refreshStarted) return () => {};
  refreshStarted = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = (delay: number, onlyMissing: boolean) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const ids = await enabledSourceIds();
      if (onlyMissing && ids.every((id) => getSourceRegions(id))) return;
      await refreshSourceRegions(ids);
    }, delay);
  };
  run(FIRST_FILL_DELAY_MS, true);
  let wasSyncing = useUIStore.getState().channelSyncing;
  const unsubscribe = useUIStore.subscribe((state) => {
    if (wasSyncing && !state.channelSyncing) run(AFTER_SYNC_DELAY_MS, false);
    wasSyncing = state.channelSyncing;
  });
  return () => {
    clearTimeout(timer);
    unsubscribe();
    refreshStarted = false;
  };
}
