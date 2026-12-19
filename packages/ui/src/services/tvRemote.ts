/**
 * Android TV remote input.
 *
 * The Android WebView turns the remote's D-pad into arrow keys and OK into
 * Enter, but the Back button never reaches the page: MainActivity forwards it
 * to `window.__ynotvTvBack` instead. All three are routed through spatial
 * navigation — the same path the gamepad and phone remote use.
 *
 * A direction spatial nav can't use (fullscreen playback with nothing
 * focusable) is left alone, so it falls through to the keyboard shortcuts and
 * the remote still changes channel / seeks.
 */

import { dispatchSpatialNav, isHeldTextField } from './spatialNavigation';
import { setNavSource } from './controllerTextInput';
import { isAndroid } from '../utils/platform';
import { useToastStore } from '../stores/toastStore';
import i18n from '../i18n';

declare global {
  interface Window {
    __ynotvTvBack?: () => boolean;
    __ynotvTvHold?: () => boolean;
    __ynotvTvMedia?: (key: string) => void;
  }
}

const DIRECTIONS: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** Remote media keys, sent as the same events the gamepad uses. */
const MEDIA_KEYS: Record<string, { event: string; detail?: Record<string, number> }> = {
  MediaPlayPause: { event: 'ynotv:gamepad-play-pause' },
  MediaStop: { event: 'ynotv:gamepad-stop' },
  MediaFastForward: { event: 'ynotv:gamepad-seek', detail: { delta: 10 } },
  MediaRewind: { event: 'ynotv:gamepad-seek', detail: { delta: -10 } },
  ChannelUp: { event: 'ynotv:gamepad-channel-step', detail: { step: 1 } },
  ChannelDown: { event: 'ynotv:gamepad-channel-step', detail: { step: -1 } },
};

function isTextEntry(el: Element | null): boolean {
  // Highlighted but not opened: the arrows keep navigating.
  if (!el || isHeldTextField(el)) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset'].includes(el.type);
  }
  return (el as HTMLElement).isContentEditable === true;
}

function onKeyDown(e: KeyboardEvent) {
  if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;

  const media = MEDIA_KEYS[e.key];
  if (media) {
    // Holding a media key must not repeat it.
    if (!e.repeat) window.dispatchEvent(new CustomEvent(media.event, { detail: media.detail }));
    e.preventDefault();
    return;
  }

  const dir = DIRECTIONS[e.key];
  const typing = isTextEntry(document.activeElement);

  if (dir) {
    // Left/right move the caret while typing; up/down leave the field.
    if (typing && (dir === 'left' || dir === 'right')) return;
    setNavSource('remote');
    if (dispatchSpatialNav(dir)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    return;
  }

  if (e.key === 'Enter' && !typing) {
    // One press of OK is one action, however long it is held. A held remote
    // repeats the key after about half a second: that is the hold itself.
    if (e.repeat) {
      if (holdPending && !holdFired) {
        clearTimeout(holdTimer);
        holdFired = true;
        holdActionFor(document.activeElement)?.();
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    setNavSource('remote');
    // Items with a hold action (a channel: star it) act on release instead,
    // so a long press can do the hold action without also opening the item.
    const hold = holdActionFor(document.activeElement);
    if (hold) {
      e.preventDefault();
      e.stopImmediatePropagation();
      clearTimeout(holdTimer);
      holdPending = true;
      holdFired = false;
      holdTimer = window.setTimeout(() => {
        holdFired = true;
        hold();
      }, HOLD_MS);
      return;
    }
    if (dispatchSpatialNav('select')) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }
}

const HOLD_MS = 550;
let holdTimer = 0;
let holdPending = false;
let holdFired = false;

/** What holding OK does on the highlighted item, if anything. */
function holdActionFor(el: Element | null): (() => void) | null {
  // A guide channel's star, or a movie or series card's favourite button.
  const holder =
    el && typeof el.closest === 'function' ? el.closest<HTMLElement>('.guide-channel-row, .media-card') : null;
  const star = holder?.querySelector<HTMLElement>('.favorite-btn, .media-card__fav-btn');
  if (!star) return null;
  return () => {
    const wasFavorite = star.classList.contains('favorited');
    star.click();
    useToastStore
      .getState()
      .addToast(i18n.t(wasFavorite ? 'tvRemovedFromFavorites' : 'tvAddedToFavorites'), 'success');
  };
}

function onKeyUp(e: KeyboardEvent) {
  if (e.key !== 'Enter' || !holdPending) return;
  holdPending = false;
  clearTimeout(holdTimer);
  e.preventDefault();
  e.stopImmediatePropagation();
  // A short press is a normal OK.
  if (!holdFired) dispatchSpatialNav('select');
}

/** Install the remote handlers. No-op off Android. */
export function installTvRemote(): void {
  if (!isAndroid) return;
  // Capture phase, so spatial nav sees the key before the playback shortcuts.
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.__ynotvTvBack = () => {
    setNavSource('remote');
    return dispatchSpatialNav('back');
  };
  // MainActivity times a held OK itself (the TV doesn't always pass a held key
  // on to the page) and calls this; false means "nothing to hold, treat it as a
  // press". It also hands over the keys the page never sees, like Stop.
  window.__ynotvTvHold = () => {
    setNavSource('remote');
    const hold = holdActionFor(document.activeElement);
    if (!hold) return false;
    hold();
    return true;
  };
  window.__ynotvTvMedia = (key: string) => {
    const media = MEDIA_KEYS[key];
    if (media) window.dispatchEvent(new CustomEvent(media.event, { detail: media.detail }));
  };
}
