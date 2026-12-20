/**
 * The playlist's other language copies of a movie or series, as a row of
 * buttons on its details page. The one shown is marked; OK on another opens
 * that copy in its place.
 */
import i18n from '../../i18n';
import type { VodVersion } from '../../hooks/useVodVersions';
import './VodVersionsRow.css';

interface VodVersionsRowProps<T> {
  versions: VodVersion<T>[];
  currentId: string;
  idOf: (item: T) => string;
  onOpen: (item: T) => void;
}

export function VodVersionsRow<T>({ versions, currentId, idOf, onOpen }: VodVersionsRowProps<T>) {
  if (versions.length < 2) return null;
  return (
    <div className="vod-versions">
      <span className="vod-versions__label">{i18n.t('vod:otherLanguages')}</span>
      {versions.map(({ item, label }) => {
        const id = idOf(item);
        const current = id === currentId;
        return (
          <button
            key={id}
            className={`vod-versions__btn${current ? ' vod-versions__btn--current' : ''}`}
            aria-pressed={current}
            onClick={() => {
              if (!current) onOpen(item);
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
