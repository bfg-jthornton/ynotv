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

declare global {
  interface Window {
    __ynotvTvBack?: () => boolean;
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
    // One press of OK is one action, however long it is held.
    if (e.repeat) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    setNavSource('remote');
    if (dispatchSpatialNav('select')) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }
}

/** Install the remote handlers. No-op off Android. */
export function installTvRemote(): void {
  if (!isAndroid) return;
  // Capture phase, so spatial nav sees the key before the playback shortcuts.
  window.addEventListener('keydown', onKeyDown, true);
  window.__ynotvTvBack = () => {
    setNavSource('remote');
    return dispatchSpatialNav('back');
  };
}
