/**
 * Which element OK / A actually clicks when spatial navigation selects the
 * highlighted item. Kept apart from spatialNavigation so it can be tested
 * without a page.
 */

/** Element classes that are the nav target themselves: OK clicks the item. */
const SELF_TARGET_CLASSES = [
  'guide-channel-info',
  'guide-channel-row',
  'channel-item',
  'movie-card',
  'series-card',
  // A poster opens its page; its hover play icon is a mouse shortcut.
  'media-card',
  'sports-card',
  'program-block',
  'playlist-card',
  'local-card__poster-wrap',
  'stremio-detail-stream-card',
  'series-detail__episode-card',
  'lgm-card',
];

/**
 * Cards that are DIVs with buttons inside but are the nav target themselves:
 * Local's Refresh-metadata/Fix-match buttons sit inside the poster wrap, and
 * the TV movie/series card holds its hidden favourite button. OK opens the
 * card; the inner buttons are for the mouse, or for holding OK.
 */
const CARDS_WITH_BUTTONS = [
  'media-card',
  'playlist-card',
  'local-card__poster-wrap',
  'stremio-detail-stream-card',
  'series-detail__episode-card',
  'lgm-card',
];

// Favourite buttons are never what a plain OK means: the TV card's one is
// hidden and has no label, so it needs its own class here.
const NOT_FAVORITE =
  ':not(.favorite-btn):not(.fav-btn):not(.media-card__fav-btn):not([aria-label*="favorite" i])';

export function resolveSelectTarget(active: HTMLElement): HTMLElement {
  const has = (c: string) => active.classList.contains(c);

  // 1. A sortable wrapper, or a DIV holding buttons that is not a card: OK
  // means its main inner button.
  if (
    has('sortable-sidebar-item') ||
    (active.tagName === 'DIV' &&
      !CARDS_WITH_BUTTONS.some(has) &&
      active.querySelector('button.category-item, button.category-folder-header, button'))
  ) {
    return (
      active.querySelector<HTMLElement>(
        `button.category-item, button.category-folder-header, button${NOT_FAVORITE}, a, input`
      ) ?? active
    );
  }

  // 2. Direct interactive elements (buttons, inputs, links) and items.
  if (active.tagName === 'BUTTON' || active.tagName === 'INPUT' || active.tagName === 'A' || SELF_TARGET_CLASSES.some(has)) {
    return active;
  }

  // 3. Any other wrapper: its first actionable child, never a favourite button.
  return (
    active.querySelector<HTMLElement>(
      `button${NOT_FAVORITE}, a, input, [role="button"]:not(.favorite-btn):not(.media-card__fav-btn)`
    ) ?? active
  );
}
