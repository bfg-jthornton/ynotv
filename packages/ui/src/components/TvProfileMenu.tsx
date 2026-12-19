/**
 * Android TV: the round profile button at the right of the top bar. OK opens a
 * small menu (Settings, Close) in place of the desktop's gear and window
 * buttons. Back or OK on the button again closes the menu.
 */
import { useEffect, useRef, useState } from 'react';
import i18n from '../i18n';
import { applyTvFocus } from '../services/spatialNavigation';
import './TvProfileMenu.css';

interface TvProfileMenuProps {
  onOpenSettings: () => void;
  onExit: () => void;
}

export function TvProfileMenu({ onOpenSettings, onExit }: TvProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const firstItemRef = useRef<HTMLButtonElement>(null);

  // The remote lands on the first item; closing puts it back on the circle.
  useEffect(() => {
    if (!open) return;
    const item = firstItemRef.current;
    if (item) {
      item.focus({ preventScroll: true });
      applyTvFocus(item);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const close = () => {
    setOpen(false);
    const btn = buttonRef.current;
    if (btn) {
      btn.focus({ preventScroll: true });
      applyTvFocus(btn);
    }
  };

  const choose = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <>
      <button
        ref={buttonRef}
        className={`tv-profile-btn ${open ? 'active' : ''}`}
        onClick={() => (open ? close() : setOpen(true))}
        title={i18n.t('common:tvProfileMenu')}
        aria-label={i18n.t('common:tvProfileMenu')}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="9" r="4" />
          <path d="M4.5 20c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5" />
        </svg>
      </button>
      {open && (
        <div className="tv-profile-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          {/* What the remote's Back presses (spatial navigation), so it never
              takes the menu's own "Close", which leaves the app. */}
          <button hidden data-action="close" tabIndex={-1} onClick={close} />
          <div className="tv-profile-menu" role="menu">
            <button ref={firstItemRef} role="menuitem" className="tv-profile-item" onClick={() => choose(onOpenSettings)}>
              {i18n.t('nav:items.settings')}
            </button>
            <button role="menuitem" className="tv-profile-item" onClick={() => choose(onExit)}>
              {i18n.t('common:close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
