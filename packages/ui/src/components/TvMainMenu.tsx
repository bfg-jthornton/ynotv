/**
 * Android TV: the hamburger at the left of the top bar. OK opens a small menu
 * (the less used sections, Settings, Close). Back or OK on the button again
 * closes it.
 */
import { useEffect, useRef, useState } from 'react';
import i18n from '../i18n';
import { applyTvFocus } from '../services/spatialNavigation';
import './TvMainMenu.css';

export interface TvMainMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
}

interface TvMainMenuProps {
  items: TvMainMenuItem[];
}

export function TvMainMenu({ items }: TvMainMenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const firstItemRef = useRef<HTMLButtonElement>(null);

  // The remote lands on the first item; closing puts it back on the button.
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
        className={`tv-top-btn tv-menu-btn ${open ? 'open' : ''}`}
        onClick={() => (open ? close() : setOpen(true))}
        title={i18n.t('common:tvMainMenu')}
        aria-label={i18n.t('common:tvMainMenu')}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {open && (
        <div className="tv-menu-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          {/* What the remote's Back presses (spatial navigation), so it never
              takes the menu's own "Close", which leaves the app. */}
          <button hidden data-action="close" tabIndex={-1} onClick={close} />
          <div className="tv-menu" role="menu">
            {items.map((item, i) => (
              <button
                key={item.id}
                ref={i === 0 ? firstItemRef : undefined}
                role="menuitem"
                className="tv-menu-item"
                onClick={() => choose(item.onSelect)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
