/**
 * Android TV poster card, in the style of a TV home screen: a wide tile with
 * the title written over the bottom of the picture. The playlist only has
 * tall posters for most titles, so the tile shows the upper part of the
 * poster; a real wide picture is used when there is one (TMDB backdrop, or
 * the trending feed's background). Takes the same props as MediaCard, which
 * uses this card on Android.
 */
import { memo, useCallback, useMemo, useState } from 'react';
import type { StoredMovie, StoredSeries } from '../../db';
import { useVodMetadataOverridesStore, overrideKey, applyVodMetadataOverride } from '../../stores/vodMetadataOverridesStore';
import { getTmdbImageUrl, TMDB_BACKDROP_SIZES } from '../../services/tmdb';
import { cleanTitleForSearch } from '../../utils/cleanTitle';
import { vodLanguageLabel, vodLanguageTag } from '../../utils/vodLanguage';
import type { MediaCardProps } from './MediaCard';
import './TvMediaCard.css';

/** A wide picture attached by the TV Home rows (trending feed background). */
export type WithTvBackdrop = { _tvBackdrop?: string };

export const TvMediaCard = memo(function TvMediaCard({
  item,
  type,
  onClick,
  progressPercent,
  seasonNum,
  episodeNum,
  episodeTitle,
  isFavorited,
  onToggleFavorite,
  style,
  index,
}: MediaCardProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const mediaId = type === 'movie' ? (item as StoredMovie).stream_id : (item as StoredSeries).series_id;
  const metadataOverride = useVodMetadataOverridesStore((s) => s.overrides[overrideKey(mediaId, type)]);
  const effItem = useMemo(() => applyVodMetadataOverride(item, metadataOverride), [item, metadataOverride]);

  const poster = type === 'movie' ? (effItem as StoredMovie).stream_icon : (effItem as StoredSeries).cover;
  const wide =
    (item as WithTvBackdrop)._tvBackdrop ||
    getTmdbImageUrl(effItem.backdrop_path, TMDB_BACKDROP_SIZES.small) ||
    null;
  // Wide picture first; the poster if that one fails to load.
  const src = wide && failed !== wide ? wide : poster && failed !== poster ? poster : null;
  const isWide = !!src && src === wide;

  const title = effItem.title || effItem.name;
  // "EN - Careless (2026) (GB)" reads as "Careless" on the tile.
  const shownTitle = cleanTitleForSearch(title) || title;
  // Playlists often name episodes after the file ("DE - Succession (2018)
  // S01E01"), which says nothing the S/E numbers don't.
  const namedEpisode =
    episodeTitle && !/S\d{1,2}\s*E\d{1,3}/i.test(episodeTitle) && !vodLanguageTag(episodeTitle)
      ? episodeTitle
      : undefined;
  const episode =
    type === 'series' && seasonNum !== undefined && episodeNum !== undefined
      ? `S${seasonNum} E${episodeNum}${namedEpisode ? ` · ${namedEpisode}` : ''}`
      : null;
  // The playlist's copies of a title differ only by language: say which this is.
  const language = vodLanguageLabel(item.name);
  const subline = [episode, language].filter(Boolean).join(' · ');

  // The raw item goes back to the caller, as MediaCard does: details pages
  // apply metadata overrides themselves.
  const open = useCallback(() => onClick?.(item), [item, onClick]);

  return (
    <div
      className="media-card tv-card"
      data-id={mediaId}
      data-index={index !== undefined ? index : undefined}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={title}
      style={style}
    >
      <div className="tv-card__art">
        {src ? (
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            className={isWide ? 'tv-card__img--wide' : 'tv-card__img--poster'}
            onError={() => setFailed(src)}
          />
        ) : (
          <div className="tv-card__letter">{title.charAt(0).toUpperCase()}</div>
        )}
      </div>
      <div className="tv-card__text">
        <div className="tv-card__title">{shownTitle}</div>
        {subline && <div className="tv-card__episode">{subline}</div>}
      </div>
      {progressPercent !== undefined && progressPercent > 0 && progressPercent < 100 && (
        <div className="tv-card__progress">
          <div style={{ width: `${progressPercent}%` }} />
        </div>
      )}
      {/* Holding OK on the card presses this (services/tvRemote.ts). */}
      {onToggleFavorite && (
        <button
          hidden
          tabIndex={-1}
          className={`media-card__fav-btn ${isFavorited ? 'favorited' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(effItem);
          }}
        />
      )}
    </div>
  );
});
