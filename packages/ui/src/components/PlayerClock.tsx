import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEpgClockFormat } from '../stores/uiStore';
import { formatTime } from '../utils/dateTime';

export function PlayerClock() {
  useTranslation();
  const clockFormat = useEpgClockFormat();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    // Align updates to the wall clock even when controls appear mid-minute.
    const timer = window.setTimeout(() => setNow(new Date()), 60_000 - Date.now() % 60_000);
    return () => window.clearTimeout(timer);
  }, [now]);

  return (
    <time className="player-clock" dateTime={now.toISOString()}>
      {formatTime(now, { hour: 'numeric', minute: '2-digit', hour12: clockFormat !== '24h' })}
    </time>
  );
}
