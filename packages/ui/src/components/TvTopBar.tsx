/**
 * Android TV top bar, laid out like a TV home screen: the menu, Search, then
 * one icon per section. The highlighted icon becomes a white tile with its
 * name underneath; the open section keeps its name and a blue line. The
 * desktop's text tabs, search box and window buttons are not used on a TV.
 */
import type { ReactNode } from 'react';
import i18n from '../i18n';
import { TvMainMenu, type TvMainMenuItem } from './TvMainMenu';
import './TvTopBar.css';

export type TvTopBarSection = 'home' | 'movies' | 'series' | 'guide' | 'sports' | 'news';

export interface TvTopBarTab {
  id: TvTopBarSection;
  label: string;
  onSelect: () => void;
}

interface TvTopBarProps {
  tabs: TvTopBarTab[];
  current: TvTopBarSection | null;
  onSearch: () => void;
  menuItems: TvMainMenuItem[];
}

const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);

const ICONS: Record<TvTopBarSection | 'search', ReactNode> = {
  search: svg(
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>,
  ),
  home: svg(<path d="M4 11 12 4l8 7M6 9.5V20h4.5v-5h3v5H18V9.5" />),
  movies: svg(
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4" />
    </>,
  ),
  series: svg(
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="m16 3-4 4-4-4" />
    </>,
  ),
  guide: svg(
    <>
      <rect x="3" y="5" width="18" height="12" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </>,
  ),
  sports: svg(
    <>
      <path d="M8 21h8M12 17v4M7 4h10v7a5 5 0 0 1-10 0V4" />
      <path d="M7 7H4.5a2.5 2.5 0 0 0 2.5 4M17 7h2.5a2.5 2.5 0 0 1-2.5 4" />
    </>,
  ),
  news: svg(
    <>
      <path d="M5 5h11v14H6a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1z" />
      <path d="M16 9h3a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2h-2M8 9h5M8 12h5M8 15h3" />
    </>,
  ),
};

export function TvTopBar({ tabs, current, onSearch, menuItems }: TvTopBarProps) {
  const searchLabel = i18n.t('nav:items.search');
  return (
    <div className="tv-top-bar">
      <TvMainMenu items={menuItems} />
      <button className="tv-top-btn" onClick={onSearch} title={searchLabel} aria-label={searchLabel}>
        {ICONS.search}
        <span className="tv-top-label">{searchLabel}</span>
      </button>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={`tv-top-btn ${current === tab.id ? 'active' : ''}`}
          onClick={tab.onSelect}
          title={tab.label}
          aria-label={tab.label}
          aria-current={current === tab.id ? 'page' : undefined}
        >
          {ICONS[tab.id]}
          <span className="tv-top-label">{tab.label}</span>
        </button>
      ))}
      <div className="tv-top-wordmark" aria-hidden="true">
        yno<span>TV</span>
      </div>
    </div>
  );
}
