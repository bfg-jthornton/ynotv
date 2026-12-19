/**
 * Android TV Home: Next up, favourite series, then trending series and movies
 * from the playlist. OK on a card opens its details (on the episode's season
 * for series), where Play is already highlighted.
 */
import i18n from '../i18n';
import type { StoredMovie, StoredSeries } from '../db';
import { useTvHome, type TvHomeRow } from '../hooks/useTvHome';
import { HorizontalCarousel } from './vod/HorizontalCarousel';
import './TvHome.css';

interface TvHomeProps {
  onOpenSeries: (series: StoredSeries, seasonNum?: number) => void;
  onOpenMovie: (movie: StoredMovie) => void;
}

function Row<T extends StoredMovie | StoredSeries>({
  title,
  row,
  type,
  empty,
  onOpen,
}: {
  title: string;
  row: TvHomeRow<T>;
  type: 'movie' | 'series';
  empty?: string;
  onOpen: (item: T) => void;
}) {
  if (!row.loading && row.items.length === 0) {
    if (!empty) return null;
    return (
      <section className="tv-home__empty-row">
        <h2 className="carousel__title">{title}</h2>
        <p>{empty}</p>
      </section>
    );
  }
  return (
    <HorizontalCarousel
      title={title}
      items={row.items}
      type={type}
      loading={row.loading}
      maxItems={row.items.length || 8}
      episodeData={type === 'series' ? row.episodes : undefined}
      onItemClick={(item) => onOpen(item as T)}
    />
  );
}

export function TvHome({ onOpenSeries, onOpenMovie }: TvHomeProps) {
  const { nextUp, favouriteSeries, trendingSeries, trendingMovies } = useTvHome();

  const openSeries = (row: TvHomeRow<StoredSeries>) => (series: StoredSeries) =>
    onOpenSeries(series, row.episodes.get(series.series_id)?.seasonNum);

  return (
    <div className="tv-home">
      <Row
        title={i18n.t('vod:tvHome.nextUp')}
        row={nextUp}
        type="series"
        empty={i18n.t('vod:tvHome.nextUpEmpty')}
        onOpen={openSeries(nextUp)}
      />
      <Row
        title={i18n.t('vod:tvHome.favouriteSeries')}
        row={favouriteSeries}
        type="series"
        empty={i18n.t('vod:tvHome.favouriteSeriesEmpty')}
        onOpen={openSeries(favouriteSeries)}
      />
      <Row
        title={i18n.t('vod:tvHome.trendingSeries')}
        row={trendingSeries}
        type="series"
        onOpen={openSeries(trendingSeries)}
      />
      <Row title={i18n.t('vod:tvHome.trendingMovies')} row={trendingMovies} type="movie" onOpen={onOpenMovie} />
    </div>
  );
}
