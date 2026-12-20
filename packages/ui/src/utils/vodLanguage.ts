/**
 * The language a playlist's copy of a movie or series is in, read from the
 * tag in front of its name: "ES - Succession", "|DE| Dark".
 *
 * Playlists carry the same title several times, once per language, and the
 * TV cards strip that tag from the title, so the copies look identical. The
 * label shown instead comes from here.
 */
import i18n from '../i18n';

// Tags are capitals, which keeps titles like "Thor - Love and Thunder" out.
const TAG_RE = /^\s*(?:\|([A-Z][A-Z+]{1,5})\|\s*|([A-Z][A-Z+]{0,4}(?:-[A-Z]{2,4})?)\s+[-–—]\s+)/;

/** "ES - Succession (2018)" -> "ES"; "|DE| Dark" -> "DE". */
export function vodLanguageTag(name: string | null | undefined): string | null {
  const m = name ? TAG_RE.exec(name) : null;
  const tag = m ? (m[1] ?? m[2]).trim().toUpperCase() : '';
  return tag || null;
}

/** Tags that are a language, written as their ISO 639 code. */
const LANGUAGE_CODES: Record<string, string> = {
  AL: 'sq',
  GR: 'el',
  DK: 'da',
  IR: 'fa',
  SOM: 'so',
  TG: 'te',
  TM: 'ta',
  MA: 'ml',
  KD: 'kn',
  PB: 'pa',
  MR: 'mr',
  'DE-TOP': 'de',
};

/** Tags that name a group rather than one language (vod:languageTags.*). */
const GROUP_TAGS: Record<string, 'exYu' | 'latino' | 'indian' | 'indianEnglish' | 'southIndian' | 'pakistani' | 'african' | 'scandinavian' | 'netflix' | 'disneyPlus' | 'appleTvPlus'> = {
  EX: 'exYu',
  EXYU: 'exYu',
  LAT: 'latino',
  IN: 'indian',
  IND: 'indian',
  ENG: 'indianEnglish',
  STH: 'southIndian',
  PK: 'pakistani',
  AF: 'african',
  SC: 'scandinavian',
  NF: 'netflix',
  'D+': 'disneyPlus',
  'A+': 'appleTvPlus',
};

/** Tags that say nothing about the language. */
const NOT_LANGUAGE = new Set(['4K', '8K', 'TOP', 'SPT', 'VIP', 'HD', 'FHD', 'UHD', 'NEW']);

/**
 * English names of the languages playlists tag most. Creating an
 * Intl.DisplayNames took about 0.2 s on a 2015 Android TV, in the middle of
 * Home's first cards, so an English UI names these without it.
 */
const ENGLISH_NAMES: Record<string, string> = {
  en: 'English', es: 'Spanish', de: 'German', fr: 'French', it: 'Italian', pt: 'Portuguese',
  nl: 'Dutch', pl: 'Polish', tr: 'Turkish', ar: 'Arabic', ru: 'Russian', uk: 'Ukrainian',
  el: 'Greek', sq: 'Albanian', sr: 'Serbian', hr: 'Croatian', bs: 'Bosnian', mk: 'Macedonian',
  bg: 'Bulgarian', ro: 'Romanian', hu: 'Hungarian', cs: 'Czech', sk: 'Slovak', sl: 'Slovenian',
  da: 'Danish', sv: 'Swedish', no: 'Norwegian', fi: 'Finnish', is: 'Icelandic', fa: 'Persian',
  he: 'Hebrew', hi: 'Hindi', ur: 'Urdu', bn: 'Bangla', pa: 'Punjabi', ta: 'Tamil', te: 'Telugu',
  ml: 'Malayalam', kn: 'Kannada', mr: 'Marathi', gu: 'Gujarati', so: 'Somali', zh: 'Chinese',
  ja: 'Japanese', ko: 'Korean', vi: 'Vietnamese', th: 'Thai', id: 'Indonesian', ms: 'Malay',
  tl: 'Tagalog', ku: 'Kurdish', az: 'Azerbaijani', ka: 'Georgian', hy: 'Armenian',
};

let displayNames: Intl.DisplayNames | null | undefined;

function languageName(code: string): string | null {
  if ((i18n.language || 'en').startsWith('en') && ENGLISH_NAMES[code]) return ENGLISH_NAMES[code];
  if (displayNames === undefined) {
    try {
      displayNames = new Intl.DisplayNames([i18n.language || navigator.language || 'en'], { type: 'language' });
    } catch {
      displayNames = null;
    }
  }
  try {
    const name = displayNames?.of(code);
    // Unknown codes come back unchanged.
    return name && name.toLowerCase() !== code.toLowerCase() ? name : null;
  } catch {
    return null;
  }
}

/** "Spanish", "Ex-Yu", "Netflix"; null when the name has no language tag. */
export function vodLanguageLabel(name: string | null | undefined): string | null {
  const tag = vodLanguageTag(name);
  if (!tag || NOT_LANGUAGE.has(tag)) return null;
  const group = GROUP_TAGS[tag];
  if (group) return i18n.t(`vod:languageTags.${group}` as const);
  const code = LANGUAGE_CODES[tag] ?? (/^[A-Z]{2}$/.test(tag) ? tag.toLowerCase() : null);
  return code ? languageName(code) ?? tag : null;
}
